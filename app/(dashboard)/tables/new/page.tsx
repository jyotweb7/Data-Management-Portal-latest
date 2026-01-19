'use client';

import { useState } from 'react';
import { supabase } from '@/utils/supabase/client';
import UploadDesign from '@/components/UploadDesign';
import IngestionDashboard from '@/components/IngestionDashboard';
import { read, utils } from 'xlsx';

export default function NewTablePage() {
  const [view, setView] = useState<'upload' | 'ingestion'>('upload');
  
  const [tableName, setTableName] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [importMode, setImportMode] = useState<'append' | 'overwrite'>('append');
  
  const [sessionId, setSessionId] = useState('');
  const [totalRows, setTotalRows] = useState(0);

  const startUpload = async () => {
    if (!file || !tableName) return;
    
    try {
      // Check if table name exists
      const { data: existing } = await supabase
        .from('tables_registry')
        .select('id')
        .eq('name', tableName)
        .single();
      
      if (existing) {
        alert('A source with this name already exists. Please choose a unique name.');
        return;
      }

      const { data: tableData, error: createError } = await supabase
        .from('tables_registry')
        .insert({ name: tableName, display_name: tableName })
        .select()
        .single();
        
      if (createError || !tableData) {
        throw new Error(createError?.message || 'Failed to create source');
      }
        
      const targetTableId = tableData.id;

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
          body: JSON.stringify({ tableId: targetTableId, fileName: file.name, totalRows: count }),
        });
        const { sessionId } = await initRes.json();
        setSessionId(sessionId);

        // Start processing background
        processBatchUpload(sessionId, targetTableId, jsonData);
        
        setView('ingestion');
      };
      reader.readAsArrayBuffer(file);

    } catch (err) {
      console.error(err);
      alert('Failed to start upload');
    }
  };

  const processBatchUpload = async (sid: string, tid: string, allRows: Record<string, unknown>[]) => {
    const batchSize = 100;
    for (let i = 0; i < allRows.length; i += batchSize) {
      const batch = allRows.slice(i, i + batchSize);
      await fetch('/api/upload/batch', {
        method: 'POST',
        body: JSON.stringify({ sessionId: sid, tableId: tid, rows: batch })
      });
      await new Promise(r => setTimeout(r, 50)); 
    }
  };

  if (view === 'ingestion') {
    return (
      <IngestionDashboard 
        sessionId={sessionId}
        fileName={file?.name || 'Dataset'}
        totalRows={totalRows}
        onCancel={() => setView('upload')}
      />
    );
  }

  return (
    <UploadDesign 
      onFileSelect={setFile}
      onNameChange={setTableName}
      onModeChange={setImportMode}
      onStart={startUpload}
      tableName={tableName}
      importMode={importMode}
    />
  );
}
