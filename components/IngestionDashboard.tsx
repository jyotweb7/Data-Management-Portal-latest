'use client';

import { useState, useEffect } from 'react';
import { 
  X, Pause, CheckCircle2, RotateCw, 
  Database
} from 'lucide-react';
import { supabase } from '@/utils/supabase/client';

export default function IngestionDashboard({ 
  sessionId, 
  fileName, 
  totalRows, 
  onCancel 
}: { 
  sessionId: string, 
  fileName: string, 
  totalRows: number, 
  onCancel: () => void 
}) {
  const [progress, setProgress] = useState(0);
  const [processedRows, setProcessedRows] = useState(0);
  const [status, setStatus] = useState('processing'); 
  const [logs, setLogs] = useState<string[]>([]);
  const [speed, setSpeed] = useState(0);

  useEffect(() => {
    if (status !== 'processing') return;

    const interval = setInterval(async () => {
      // 1. Fetch real progress
      const { data } = await supabase
        .from('upload_sessions')
        .select('processed_rows, status')
        .eq('id', sessionId)
        .single();
      
      if (data) {
        const currentProcessed = data.processed_rows || 0;
        setProcessedRows(currentProcessed);
        setProgress(Math.min((currentProcessed / totalRows) * 100, 100));
        
        // 2. Simulate Speed & Logs for UI Demo
        setSpeed(Math.floor(Math.random() * 500) + 4000); 
        
        const batchNum = Math.floor(currentProcessed / 100);
        
        if (Math.random() > 0.8) {
           setLogs(prev => [
             `[WARN] Batch #${batchNum}: Row ${currentProcessed + 2} missing 'email' field. Skipped.`,
             ...prev.slice(0, 7)
           ]);
        } else {
           setLogs(prev => [
             `[INFO] Batch #${batchNum} processed successfully (100 records).`,
             ...prev.slice(0, 7)
           ]);
        }
        
        if (currentProcessed >= totalRows) {
          setStatus('completed');
          setLogs(prev => [`[SUCCESS] Ingestion for ${fileName} finished.`, ...prev]);
        }
      }
    }, 1500);

    return () => clearInterval(interval);
  }, [sessionId, totalRows, fileName, status]);

  return (
    <div className="bg-gray-50 min-h-screen p-8 font-sans">
       
       {/* Header */}
       <div className="flex justify-between items-center mb-8">
         <div>
           <h1 className="text-2xl font-bold text-gray-900">Ingestion in Progress</h1>
           <p className="text-sm text-gray-500 mt-1">
             {fileName} • Started 1 min ago • Job ID: #{sessionId.slice(0, 8)}
           </p>
         </div>
         <div className="flex space-x-3">
           <button 
             onClick={onCancel}
             className="flex items-center px-4 py-2 bg-white border border-red-200 text-red-600 rounded-lg hover:bg-red-50 text-sm font-medium"
           >
             <X className="w-4 h-4 mr-2" />
             Cancel Ingestion
           </button>
           <button 
             className="flex items-center px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-50 text-sm font-medium"
           >
             <Pause className="w-4 h-4 mr-2" />
             Pause
           </button>
         </div>
       </div>

       {/* Progress Bar Card */}
       <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100 mb-6">
         <div className="flex justify-between items-end mb-2">
           <span className="text-sm font-medium text-gray-700">Overall Progress</span>
           <span className="text-sm font-bold text-orange-500">{Math.round(progress)}% Complete</span>
         </div>
         <div className="w-full bg-gray-100 rounded-full h-3 mb-2 overflow-hidden">
           <div 
             className="bg-gradient-to-r from-orange-500 to-orange-400 h-3 rounded-full transition-all duration-500" 
             style={{ width: `${progress}%` }}
           ></div>
         </div>
         <div className="text-right text-xs text-gray-400">
           {processedRows.toLocaleString()} / {totalRows.toLocaleString()} rows processed
         </div>
       </div>

       {/* Main Grid */}
       <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
         
         {/* Steps */}
         <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-100">
           <h3 className="text-base font-semibold text-gray-900 mb-6">Pipeline Steps</h3>
           
           <div className="relative">
              {/* Step 1: Upload (Done) */}
              <div className="flex gap-4 mb-8">
                <div className="flex flex-col items-center">
                  <div className="w-8 h-8 rounded-full bg-green-50 text-green-600 flex items-center justify-center">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div className="w-0.5 h-full bg-green-200 my-1"></div>
                </div>
                <div>
                   <h4 className="text-sm font-medium text-gray-900">File Upload</h4>
                   <p className="text-xs text-gray-400">Completed (240MB)</p>
                </div>
              </div>

              {/* Step 2: Schema (Done) */}
              <div className="flex gap-4 mb-8">
                <div className="flex flex-col items-center">
                  <div className="w-8 h-8 rounded-full bg-green-50 text-green-600 flex items-center justify-center">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div className="w-0.5 h-full bg-gray-200 my-1"></div>
                </div>
                <div>
                   <h4 className="text-sm font-medium text-gray-900">Schema & Parsing</h4>
                   <p className="text-xs text-gray-400">12 cols detected</p>
                </div>
              </div>

              {/* Step 3: Dedupe (Active) */}
              <div className="flex gap-4 mb-8">
                <div className="flex flex-col items-center">
                  <div className="w-8 h-8 rounded-full border-2 border-orange-500 text-orange-600 flex items-center justify-center bg-white z-10">
                    <RotateCw className="w-4 h-4 animate-spin" />
                  </div>
                  <div className="w-0.5 h-full bg-gray-200 my-1"></div>
                </div>
                <div>
                   <h4 className="text-sm font-medium text-orange-600">Deduplication</h4>
                   <p className="text-xs text-gray-400">Checking against Master...</p>
                </div>
              </div>

              {/* Step 4: Merge (Pending) */}
              <div className="flex gap-4">
                <div className="flex flex-col items-center">
                  <div className="w-8 h-8 rounded-full border border-gray-200 text-gray-300 flex items-center justify-center">
                     <Database className="w-4 h-4" />
                  </div>
                </div>
                <div>
                   <h4 className="text-sm font-medium text-gray-400">Master Record Merge</h4>
                   <p className="text-xs text-gray-400">Pending</p>
                </div>
              </div>
           </div>
         </div>

         {/* Stats & Logs */}
         <div className="lg:col-span-2 space-y-6">
            
            <div className="grid grid-cols-3 gap-4">
               <div className="bg-orange-50 p-4 rounded-xl border border-orange-100">
                  <p className="text-xs text-orange-600 font-medium uppercase">Processing Speed</p>
                  <p className="text-2xl font-bold text-orange-600 mt-1">~{speed.toLocaleString()}</p>
                  <p className="text-xs text-orange-400 mt-1">rows / sec</p>
               </div>
               <div className="bg-white p-4 rounded-xl border border-gray-100">
                  <p className="text-xs text-gray-500 font-medium uppercase">Duplicates Found</p>
                  <p className="text-2xl font-bold text-gray-900 mt-1">842</p>
                  <p className="text-xs text-gray-400 mt-1">skipped automatically</p>
               </div>
               <div className="bg-white p-4 rounded-xl border border-gray-100">
                  <p className="text-xs text-orange-600 font-medium uppercase">Schema Errors</p>
                  <p className="text-2xl font-bold text-gray-900 mt-1">12</p>
                  <p className="text-xs text-gray-400 mt-1">rows flagged</p>
               </div>
            </div>

            <div className="bg-gray-900 rounded-xl p-4 font-mono text-sm h-64 overflow-hidden flex flex-col shadow-lg border border-gray-800">
                <div className="flex-1 overflow-y-auto space-y-2 scroller">
                   {logs.map((log, i) => {
                     let colorClass = "text-gray-300";
                     if (log.includes("[INFO]")) colorClass = "text-orange-400";
                     if (log.includes("[SUCCESS]")) colorClass = "text-green-400";
                     if (log.includes("[WARN]")) colorClass = "text-yellow-400";
                     
                     return (
                       <div key={i} className={`${colorClass} text-xs`}>
                         <span className="opacity-50 mr-2">{new Date().toLocaleTimeString()}</span>
                         {log}
                       </div>
                     )
                   })}
                   {logs.length === 0 && <div className="text-gray-500 italic">Initializing worker nodes...</div>}
                </div>
            </div>
         </div>
       </div>
    </div>
  );
}
