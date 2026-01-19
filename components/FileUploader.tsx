import { useState, useCallback } from 'react';
import { read, utils } from 'xlsx';

export default function FileUploader({ tableId, onComplete }: { tableId: string, onComplete: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [status, setStatus] = useState<string>('Idle');

  const processFile = useCallback(async () => {
    if (!file) return;
    setIsUploading(true);
    setStatus('Reading file...');

    const reader = new FileReader();
    reader.onload = async (e) => {
      const data = e.target?.result;
      const workbook = read(data, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const jsonData = utils.sheet_to_json(sheet);
      
      const totalRows = jsonData.length;
      setStatus(`Starting upload for ${totalRows} rows...`);

      // 1. Init Session
      const initRes = await fetch('/api/upload/init', {
        method: 'POST',
        body: JSON.stringify({ tableId, fileName: file.name, totalRows }),
      });
      const { sessionId, processedRows } = await initRes.json();
      
      let currentProgress = processedRows;
      const batchSize = 100;

      // 2. Resume Logic: Skip already processed
      const rowsToProcess = jsonData.slice(currentProgress);
      
      if (currentProgress > 0) {
        setStatus(`Resuming from row ${currentProgress}...`);
      }

      // 3. Batch Upload
      for (let i = 0; i < rowsToProcess.length; i += batchSize) {
        const batch = rowsToProcess.slice(i, i + batchSize);
        
        try {
          await fetch('/api/upload/batch', {
            method: 'POST',
            body: JSON.stringify({ sessionId, tableId, rows: batch })
          });

          currentProgress += batch.length;
          setProgress(Math.min((currentProgress / totalRows) * 100, 100));
          setStatus(`Processed ${currentProgress} / ${totalRows}`);
        } catch (err) {
          console.error("Batch failed", err);
          setStatus("Error uploading batch. Retrying or pausing...");
          setIsUploading(false);
          return; // Stop on error to allow manual resume later
        }
      }

      setStatus('Upload Complete!');
      setIsUploading(false);
      onComplete();
    };
    reader.readAsArrayBuffer(file);
  }, [file, tableId, onComplete]);

  return (
    <div className="p-4 border border-dashed rounded-lg bg-white">
      <input 
        type="file" 
        accept=".xlsx, .xls, .csv"
        onChange={(e) => setFile(e.target.files?.[0] || null)}
        className="block w-full text-sm text-gray-500
          file:mr-4 file:py-2 file:px-4
          file:rounded-full file:border-0
          file:text-sm file:font-semibold
          file:bg-orange-50 file:text-orange-700
          hover:file:bg-orange-100"
      />
      
      {file && (
        <div className="mt-4">
          <div className="flex justify-between mb-1">
            <span className="text-sm font-medium text-orange-700">{status}</span>
            <span className="text-sm font-medium text-orange-700">{Math.round(progress)}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2.5">
            <div className="bg-orange-600 h-2.5 rounded-full" style={{ width: `${progress}%` }}></div>
          </div>
          
          <button
            onClick={processFile}
            disabled={isUploading}
            className="mt-4 px-4 py-2 bg-orange-600 text-white rounded hover:bg-orange-700 disabled:opacity-50"
          >
            {isUploading ? 'Uploading...' : 'Start Upload'}
          </button>
        </div>
      )}
    </div>
  );
}
