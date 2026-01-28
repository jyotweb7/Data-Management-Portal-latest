"use client";

import React, { createContext, useContext, useState, useRef } from 'react';
import { read, utils } from 'xlsx';
import { useAuth } from '@/context/AuthContext';

interface IngestionContextType {
    // State
    isActive: boolean;
    isPaused: boolean;
    status: 'idle' | 'uploading' | 'processing' | 'completed' | 'error';
    progress: number;
    processedRows: number;
    totalRows: number;
    logs: string[];
    speed: number;
    fileName: string;
    sessionId: string;

    // Actions
    startIngestion: (file: File, tableName: string, uploadType: 'new' | 'append' | 'overwrite') => Promise<void>;
    pauseIngestion: () => void;
    resumeIngestion: () => void;
    cancelIngestion: () => void;
    resetIngestion: () => void;
}

const IngestionContext = createContext<IngestionContextType | undefined>(undefined);

export function IngestionProvider({ children }: { children: React.ReactNode }) {
    const { user } = useAuth();

    // State
    const [fileName, setFileName] = useState('');
    const [sessionId, setSessionId] = useState('');
    const [status, setStatus] = useState<'idle' | 'uploading' | 'processing' | 'completed' | 'error'>('idle');
    const [totalRows, setTotalRows] = useState(0);
    const [processedRows, setProcessedRows] = useState(0);
    const [logs, setLogs] = useState<string[]>([]);
    const [speed, setSpeed] = useState(0);
    const [isPaused, setIsPaused] = useState(false);
    
    // Refs for control
    const pausedRef = useRef(false);
    const cancelledRef = useRef(false);

    const isActive = status !== 'idle' && status !== 'completed' && status !== 'error';
    const progress = totalRows > 0 ? Math.min((processedRows / totalRows) * 100, 100) : 0;

    const startIngestion = async (file: File, tableName: string, uploadType: 'new' | 'append' | 'overwrite') => {
        if (!user) return;
        
        // Reset state
        setFileName(file.name);
        setLogs([]);
        setProcessedRows(0);
        setTotalRows(0);
        setSpeed(0);
        setStatus('uploading');
        setIsPaused(false);
        pausedRef.current = false;
        cancelledRef.current = false;

        try {
            const targetTableId = tableName;

            // 1. Setup Table (Same logic as before, but assumed pre-validated or re-validated here if needed)
            // Ideally validation happens before calling startIngestion, but strict checks are good.
            
            // ... (We assume the caller (Page) handles the creation/permissions check for simplicity and UI feedback, 
            // OR we move it all here. Let's move the File Reading and Batching here, but maybe keep the Table Creation in the component? 
            // Actually, for a clean background process, it's better if everything after "Start" is handled here.
            // But to avoid complex UI error handling in Context, let's assume the ID is passed if it exists, or Name if new.
            
            // Wait, if it's NEW coverage we need to create it.
            // Let's refactor: The Page handles "Create Table" or "Check Permissions". 
            // Then it passes the Validated Table ID to this Context to start the data pump.
            
            // Correction: The Page does the pre-checks. `tableName` arg here will be the ID.
            
            // 2. Read File
            const reader = new FileReader();
            reader.onload = async (e) => {
                const data = e.target?.result;
                const workbook = read(data, { type: 'array' });
                const sheet = workbook.Sheets[workbook.SheetNames[0]];
                const jsonData = utils.sheet_to_json(sheet) as Record<string, unknown>[];
                const count = jsonData.length;
                setTotalRows(count);

                // 3. Init Session
                const initRes = await fetch('/api/upload/init', {
                    method: 'POST',
                    body: JSON.stringify({ 
                        tableId: targetTableId, 
                        fileName: file.name, 
                        totalRows: count,
                        actionType: uploadType,
                        userEmail: user.email,
                        userId: user.id
                    }),
                });
                
                if (!initRes.ok) throw new Error('Failed to initialize session');
                
                const { sessionId: newSessionId } = await initRes.json();
                setSessionId(newSessionId);
                
                setStatus('processing');
                setLogs([`[INFO] Starting ingestion for ${count} records (${uploadType} mode)...`]);

                // 4. Start Batching
                processBatchUpload(newSessionId, targetTableId, jsonData);
            };
            reader.readAsArrayBuffer(file);

        } catch (err) {
            console.error(err);
            setLogs(prev => [`[ERROR] Failed to start: ${err}`, ...prev]);
            setStatus('error');
        }
    };

    const processBatchUpload = async (sid: string, tid: string, allRows: Record<string, unknown>[]) => {
        const batchSize = 100;
        let currentProcessed = 0;
        const startTime = Date.now();
        let lastTime = startTime;
        let lastProcessed = 0;
    
        for (let i = 0; i < allRows.length; i += batchSize) {
          // Check Cancellation
          if (cancelledRef.current) {
            setLogs(prev => [`[WARN] Ingestion cancelled by user.`, ...prev]);
            setStatus('error'); 
            return;
          }
    
          // Check Paused
          while (pausedRef.current) {
             await new Promise(r => setTimeout(r, 500));
             if (cancelledRef.current) return;
          }
    
          const batch = allRows.slice(i, i + batchSize);
          
          try {
            const res = await fetch('/api/upload/batch', {
              method: 'POST',
              body: JSON.stringify({ sessionId: sid, tableId: tid, rows: batch })
            });
            
            const result = await res.json();
            
            if (result.success) {
               currentProcessed += batch.length;
               setProcessedRows(currentProcessed);
               
               // Logs
               if (result.ignored > 0) {
                 setLogs(prev => [`[WARN] Batch ${Math.floor(i/batchSize)+1}: ${result.inserted} inserted, ${result.ignored} duplicates ignored.`, ...prev]);
               } else {
                 if (Math.random() > 0.7 || i === 0) {
                    setLogs(prev => [`[INFO] Batch ${Math.floor(i/batchSize)+1}: ${result.inserted} records inserted.`, ...prev]);
                 }
               }
    
               // Speed Calculation
               const now = Date.now();
               if (now - lastTime > 1000) {
                  const rowsSince = currentProcessed - lastProcessed;
                  const timeDiff = (now - lastTime) / 1000;
                  setSpeed(rowsSince / timeDiff);
                  lastTime = now;
                  lastProcessed = currentProcessed;
               }
    
            } else {
               setLogs(prev => [`[ERROR] Batch ${Math.floor(i/batchSize)+1} failed: ${result.error}`, ...prev]);
            }
    
          } catch (e) {
             console.error('Batch error:', e);
             setLogs(prev => [`[ERROR] Network error on batch ${Math.floor(i/batchSize)+1}`, ...prev]);
          }
        }
        
        // Finalize
        try {
            await fetch('/api/upload/complete', {
                method: 'POST',
                body: JSON.stringify({ sessionId: sid })
            });
        } catch (e) {
            console.error('Failed to mark session complete:', e);
        }
        
        setStatus('completed');
        setLogs(prev => [`[SUCCESS] Ingestion completed. Total ${currentProcessed} rows processed.`, ...prev]);
        setSpeed(0);
    };

    const pauseIngestion = () => {
        pausedRef.current = true;
        setIsPaused(true);
        setLogs(prev => [`[INFO] Paused.`, ...prev]);
    };

    const resumeIngestion = () => {
        pausedRef.current = false;
        setIsPaused(false);
        setLogs(prev => [`[INFO] Resuming...`, ...prev]);
    };

    const cancelIngestion = () => {
        cancelledRef.current = true;
        setStatus('idle'); // Or stay in error state? Let's go to idle to clear UI usually, but dashboard might want to show "Cancelled"
        // In the original page, cancel went back to upload view.
        // Here, we can set status to 'error' or 'idle'. 
        // If we set to 'idle', it disappears from the global indicator.
    };

    const resetIngestion = () => {
        setStatus('idle');
        setLogs([]);
        setProcessedRows(0);
        setTotalRows(0);
        setFileName('');
        setSessionId('');
    };

    return (
        <IngestionContext.Provider value={{
            isActive,
            isPaused,
            status,
            progress,
            processedRows,
            totalRows,
            logs,
            speed,
            fileName,
            sessionId,
            startIngestion,
            pauseIngestion,
            resumeIngestion,
            cancelIngestion,
            resetIngestion
        }}>
            {children}
        </IngestionContext.Provider>
    );
}

export const useIngestion = () => {
    const context = useContext(IngestionContext);
    if (context === undefined) {
        throw new Error("useIngestion must be used within an IngestionProvider");
    }
    return context;
};
