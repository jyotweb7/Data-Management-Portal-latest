'use client';

import { useState, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/utils/supabase/client';
import UploadDesign from '@/components/UploadDesign';
import IngestionDashboard from '@/components/IngestionDashboard';
import { read, utils } from 'xlsx';

export default function NewTablePage() {
  const { user } = useAuth();
  const router = useRouter();
  const [view, setView] = useState<'upload' | 'ingestion'>('upload');
  const [isStarting, setIsStarting] = useState(false);
  
  const [tableName, setTableName] = useState(''); // Holds Name for NEW, ID for Append/Overwrite
  const [file, setFile] = useState<File | null>(null);
  // Upload Type: 'new' | 'append' | 'overwrite'
  const [uploadType, setUploadType] = useState<'new' | 'append' | 'overwrite'>('new');
  
  const [sessionId, setSessionId] = useState('');
  const [totalRows, setTotalRows] = useState(0);

  // Existing Tables for Dropdown
  const [existingTables, setExistingTables] = useState<{ id: string; name: string; display_name: string | null }[]>([]);

  // Ingestion State
  const [processedRows, setProcessedRows] = useState(0);
  const [logs, setLogs] = useState<string[]>([]);
  const [ingestionStatus, setIngestionStatus] = useState<'uploading' | 'processing' | 'completed' | 'error'>('uploading');
  const [speed, setSpeed] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  // Refs for process control
  const pausedRef = useRef(false);
  const cancelledRef = useRef(false);

  // Fetch tables on mount
  useEffect(() => {
    const fetchTables = async () => {
        const { data } = await supabase.from('tables_registry').select('id, name, display_name');
        if (data) setExistingTables(data);
    };
    fetchTables();
  }, []);

  const startUpload = async () => {
    if (!file || !tableName || isStarting) return; // Prevent double click
    
    setIsStarting(true);

    // Reset control refs
    pausedRef.current = false;
    cancelledRef.current = false;
    setIsPaused(false);
    
    
    if (!user?.id) {
        alert('You must be logged in to upload.');
        setIsStarting(false);
        return;
    }

    try {
      let targetTableId = tableName; 

      // Permission Check for Existing Tables (Append/Overwrite)
      if (uploadType !== 'new') {
          // You need 'can_upload' on the specific table
          const { data: perms } = await supabase
            .from('user_permissions')
            .select('can_upload')
            .eq('user_id', user.id)
            .eq('table_id', targetTableId)
            .single();
          
          if (!perms?.can_upload) {
             alert('You do not have permission to upload to this source.');
             setIsStarting(false);
             return;
          }
      }

      // 1. Handle NEW Table
      if (uploadType === 'new') {
         // ...
          // Check collision
          const { data: existing } = await supabase
            .from('tables_registry')
            .select('id')
            .eq('name', tableName)
            .single();
          
          if (existing) {
            alert('A source with this name already exists. Please choose a unique name or select Append/Overwrite.');
            setIsStarting(false);
            return;
          }

          const { data: tableData, error: createError } = await supabase
            .from('tables_registry')
            .insert({ name: tableName, display_name: tableName, created_by: user.id })
            .select()
            .single();
            
          if (createError || !tableData) {
            throw new Error(createError?.message || 'Failed to create source');
          }
          targetTableId = tableData.id;
          
          // Trigger sidebar update immediately
          window.dispatchEvent(new Event('dmp:refresh-sources'));
      }

      // 2. Handle OVERWRITE
      if (uploadType === 'overwrite') {
          if (!confirm('WARNING: You are about to overwrite this table. All existing data will be lost. Continue?')) {
              setIsStarting(false);
              return;
          }
          
          // Call clear API
          const clearRes = await fetch('/api/upload/clear', {
             method: 'POST',
             body: JSON.stringify({ tableId: targetTableId })
          });
          const clearResult = await clearRes.json();
          if (!clearResult.success) {
             throw new Error(clearResult.error || 'Failed to clear existing data');
          }
      }

      setIngestionStatus('uploading');
        
      const reader = new FileReader();
      reader.onload = async (e) => {
        const data = e.target?.result;
        const workbook = read(data, { type: 'array' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const jsonData = utils.sheet_to_json(sheet) as Record<string, unknown>[];
        const count = jsonData.length;
        setTotalRows(count);

        const initRes = await fetch('/api/upload/init', {
          method: 'POST',
          body: JSON.stringify({ 
              tableId: targetTableId, 
              fileName: file.name, 
              totalRows: count,
              actionType: uploadType,
              userEmail: user?.email
          }),
        });
        const { sessionId } = await initRes.json();
        setSessionId(sessionId);
        
        setIsStarting(false); // Done starting, moving to ingestion view
        setView('ingestion');
        setIngestionStatus('processing');
        setProcessedRows(0);
        setLogs([`[INFO] Starting ingestion for ${count} records (${uploadType.toUpperCase()} mode)...`]);

        // Start processing background
        processBatchUpload(sessionId, targetTableId, jsonData);
      };
      reader.readAsArrayBuffer(file);

    } catch (err) {
      console.error(err);
      alert('Failed to start upload: ' + (err instanceof Error ? err.message : 'Unknown error'));
      setIngestionStatus('error');
      setIsStarting(false);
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
        setIngestionStatus('error'); // Or 'cancelled' if we add that state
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
             // Only log occasional successes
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
    
    // Finalize Session Status
    try {
        await fetch('/api/upload/complete', {
            method: 'POST',
            body: JSON.stringify({ sessionId: sid })
        });
    } catch (e) {
        console.error('Failed to mark session complete:', e);
    }
    
    setIngestionStatus('completed');
    setLogs(prev => [`[SUCCESS] Ingestion completed. Total ${currentProcessed} rows processed.`, ...prev]);
    setSpeed(0);
  };

  const handlePause = () => {
    pausedRef.current = true;
    setIsPaused(true);
    setLogs(prev => [`[INFO] Paused.`, ...prev]);
  };

  const handleResume = () => {
    pausedRef.current = false;
    setIsPaused(false);
    setLogs(prev => [`[INFO] Resuming...`, ...prev]);
  };

  const handleCancel = () => {
    if (confirm('Are you sure you want to cancel? Progress will be stopped.')) {
      cancelledRef.current = true;
      setView('upload');
    }
  };
  
  const handleDone = () => {
    router.push('/tables');
  };

  if (view === 'ingestion') {
    return (
      <IngestionDashboard 
        sessionId={sessionId}
        fileName={file?.name || 'Dataset'}
        totalRows={totalRows}
        processedRows={processedRows}
        logs={logs}
        status={ingestionStatus}
        speed={speed}
        onCancel={ingestionStatus === 'completed' ? handleDone : handleCancel}
        onPause={handlePause}
        onResume={handleResume}
        isPaused={isPaused}
      />
    );
  }

  return (
    <UploadDesign 
      onFileSelect={setFile}
      onNameChange={setTableName}
      onModeChange={setUploadType}
      onTableSelect={setTableName} // Reuse tableName to store ID for append/overwrite
      onStart={startUpload}
      tableName={tableName}
      uploadType={uploadType}
      existingTables={existingTables}
      isLoading={isStarting}
    />
  );
}
