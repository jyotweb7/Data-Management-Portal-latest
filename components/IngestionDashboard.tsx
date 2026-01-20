'use client';

import { CheckCircle2, RotateCw, Database } from 'lucide-react';
import { X } from 'lucide-react';

interface IngestionDashboardProps {
  sessionId: string;
  fileName: string;
  totalRows: number;
  processedRows: number;
  logs: string[];
  status: 'uploading' | 'processing' | 'completed' | 'error';
  speed: number; // rows per second
  onCancel: () => void;
  onPause: () => void;
  onResume: () => void;
  isPaused: boolean;
}

export default function IngestionDashboard({ 
  sessionId, 
  fileName, 
  totalRows,
  processedRows,
  logs,
  status,
  speed,
  onCancel,
  onPause,
  onResume,
  isPaused
}: IngestionDashboardProps) {
  
  const progress = Math.min((processedRows / totalRows) * 100, 100);
  
  return (
    <div className="bg-gray-50 min-h-screen p-8 font-sans">
       
       {/* Header */}
       <div className="flex justify-between items-center mb-8">
         <div>
           <h1 className="text-2xl font-bold text-gray-900">Ingestion in Progress</h1>
           <p className="text-sm text-gray-500 mt-1">
             {fileName} • Job ID: #{sessionId.slice(0, 8)}
           </p>
         </div>
         <div className="flex space-x-3">
           {status !== 'completed' && (
             <button 
               onClick={onCancel}
               className="flex items-center px-4 py-2 bg-white border border-red-200 text-red-600 rounded-lg hover:bg-red-50 text-sm font-medium"
             >
               <X className="w-4 h-4 mr-2" />
               Cancel Ingestion
             </button>
           )}
           {status === 'processing' && (
              <button 
                onClick={isPaused ? onResume : onPause}
                className="flex items-center px-4 py-2 bg-white border border-gray-200 text-gray-700 rounded-lg hover:bg-gray-50 text-sm font-medium"
              >
                {isPaused ? (
                  <>
                    <RotateCw className="w-4 h-4 mr-2" />
                    Resume
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                    Pause
                  </>
                )}
              </button>
           )}
           {status === 'completed' && (
             <button 
                onClick={onCancel} // Or navigate away
                className="flex items-center px-4 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 text-sm font-medium"
             >
               <CheckCircle2 className="w-4 h-4 mr-2" />
               Done
             </button>
           )}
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
                   <p className="text-xs text-gray-400">Completed</p>
                </div>
              </div>

              {/* Step 2: Schema (Done) */}
              <div className="flex gap-4 mb-8">
                <div className="flex flex-col items-center">
                  <div className="w-8 h-8 rounded-full bg-green-50 text-green-600 flex items-center justify-center">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                  <div className="w-0.5 h-full bg-green-200 my-1"></div>
                </div>
                <div>
                   <h4 className="text-sm font-medium text-gray-900">Schema & Parsing</h4>
                   <p className="text-xs text-gray-400">Completed</p>
                </div>
              </div>

              {/* Step 3: Dedupe & Process (Active/Done) */}
              <div className="flex gap-4 mb-8">
                <div className="flex flex-col items-center">
                  {status === 'completed' ? (
                       <div className="w-8 h-8 rounded-full bg-green-50 text-green-600 flex items-center justify-center">
                            <CheckCircle2 className="w-5 h-5" />
                       </div>
                  ) : (
                       <div className="w-8 h-8 rounded-full border-2 border-orange-500 text-orange-600 flex items-center justify-center bg-white z-10">
                            <RotateCw className="w-4 h-4 animate-spin" />
                       </div>
                  )}
                  <div className={`w-0.5 h-full my-1 ${status === 'completed' ? 'bg-green-200' : 'bg-gray-200'}`}></div>
                </div>
                <div>
                   <h4 className={`text-sm font-medium ${status === 'processing' ? 'text-orange-600' : 'text-gray-900'}`}>Processing & Deduplication</h4>
                   <p className="text-xs text-gray-400">
                     {status === 'completed' ? 'Completed' : (isPaused ? 'Paused' : 'Running...')}
                   </p>
                </div>
              </div>

              {/* Step 4: Finalizing (Done) */}
              <div className="flex gap-4">
                <div className="flex flex-col items-center">
                  {status === 'completed' ? (
                       <div className="w-8 h-8 rounded-full bg-green-50 text-green-600 flex items-center justify-center">
                            <CheckCircle2 className="w-5 h-5" />
                       </div>
                  ) : (
                       <div className="w-8 h-8 rounded-full border border-gray-200 text-gray-300 flex items-center justify-center">
                          <Database className="w-4 h-4" />
                       </div>
                  )}
                </div>
                <div>
                   <h4 className={`text-sm font-medium ${status === 'completed' ? 'text-gray-900' : 'text-gray-400'}`}>Finalizing</h4>
                   <p className="text-xs text-gray-400">{status === 'completed' ? 'Ready' : 'Pending'}</p>
                </div>
              </div>
           </div>
         </div>

         {/* Stats & Logs */}
         <div className="lg:col-span-2 space-y-6">
            
            <div className="grid grid-cols-2 gap-4">
               <div className="bg-orange-50 p-4 rounded-xl border border-orange-100">
                  <p className="text-xs text-orange-600 font-medium uppercase">Processing Speed</p>
                  <p className="text-2xl font-bold text-orange-600 mt-1">{Math.round(speed).toLocaleString()}</p>
                  <p className="text-xs text-orange-400 mt-1">rows / sec</p>
               </div>
               
               {/* We could add Duplicates/Ignored count passed as prop if available, for now simplifying */}
               <div className="bg-white p-4 rounded-xl border border-gray-100">
                  <p className="text-xs text-gray-500 font-medium uppercase">Status</p>
                  <p className="text-2xl font-bold text-gray-900 mt-1 capitalize">{isPaused ? 'Paused' : status}</p>
                  <p className="text-xs text-gray-400 mt-1">Current State</p>
               </div>
            </div>

            <div className="bg-gray-900 rounded-xl p-4 font-mono text-sm h-64 overflow-hidden flex flex-col shadow-lg border border-gray-800">
                <div className="flex-1 overflow-y-auto space-y-2 scroller flex flex-col-reverse">
                   {logs.map((log, i) => {
                     let colorClass = "text-gray-300";
                     if (log.includes("[INFO]")) colorClass = "text-blue-400";
                     if (log.includes("[SUCCESS]")) colorClass = "text-green-400";
                     if (log.includes("[WARN]")) colorClass = "text-yellow-400";
                     if (log.includes("[ERROR]")) colorClass = "text-red-400";
                     
                     return (
                       <div key={i} className={`${colorClass} text-xs`}>
                         <span className="opacity-50 mr-2">{new Date().toLocaleTimeString()}</span>
                         {log}
                       </div>
                     )
                   })}
                   {logs.length === 0 && <div className="text-gray-500 italic">Waiting for logs...</div>}
                </div>
            </div>
         </div>
       </div>
    </div>
  );
}
