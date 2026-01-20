'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/utils/supabase/client';
import UploadDesign from '@/components/UploadDesign';
import IngestionDashboard from '@/components/IngestionDashboard';
import { useIngestion } from '@/context/IngestionContext';

export default function NewTablePage() {
  const { user } = useAuth();
  const router = useRouter();
  
  // Local state for Upload View only
  const [tableName, setTableName] = useState(''); 
  const [uploadType, setUploadType] = useState<'new' | 'append' | 'overwrite'>('new');
  const [isStarting, setIsStarting] = useState(false);
  const [existingTables, setExistingTables] = useState<{ id: string; name: string; display_name: string | null }[]>([]);

  // Global Ingestion Context
  const { 
    startIngestion, 
    fileName,
    sessionId,
    processedRows,
    totalRows,
    logs,
    status,
    speed,
    isPaused,
    pauseIngestion,
    resumeIngestion,
    cancelIngestion,
    resetIngestion
  } = useIngestion();

  // Fetch tables on mount
  useEffect(() => {
    const fetchTables = async () => {
        const { data } = await supabase.from('tables_registry').select('id, name, display_name');
        if (data) setExistingTables(data);
    };
    fetchTables();
  }, []);
  
  const [file, setFile] = useState<File | null>(null);

  const startUploadProcess = async () => {
    if (!file || !tableName || isStarting) return;
    
    setIsStarting(true);
    
    if (!user?.id) {
        alert('You must be logged in to upload.');
        setIsStarting(false);
        return;
    }

    try {
      let targetTableId = tableName; 

      // Permission Check for Existing Tables (Append/Overwrite)
      if (uploadType !== 'new') {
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
          
          const clearRes = await fetch('/api/upload/clear', {
             method: 'POST',
             body: JSON.stringify({ tableId: targetTableId })
          });
          const clearResult = await clearRes.json();
          if (!clearResult.success) {
             throw new Error(clearResult.error || 'Failed to clear existing data');
          }
      }

      // 3. Delegate to Context
      await startIngestion(file, targetTableId, uploadType);
      setIsStarting(false);

    } catch (err) {
      console.error(err);
      alert('Failed to start upload: ' + (err instanceof Error ? err.message : 'Unknown error'));
      setIsStarting(false);
      // Ensure we don't leave context in weird state? Context handles its own error state.
    }
  };

  const handleCancel = () => {
    if (confirm('Are you sure you want to cancel? Progress will be stopped.')) {
        cancelIngestion(); // This sets status to idle usually
    }
  };
  
  const handleDone = () => {
    resetIngestion(); // Define this action to clear state
    router.push('/tables');
  };

  // If Context says active (or completed), show Dashboard
  // But wait, if 'completed', user can click Done.
  // We should stay on dashboard view if status is processing OR completed OR error (unless user dismissed).
  // The context 'isActive' check: status !== 'idle' && status !== 'completed' && status !== 'error' ?
  // My context definition of isActive was: status !== 'idle' && status !== 'completed' && status !== 'error';
  // But we WANT to show dashboard on 'completed' or 'error' too, until user dismisses.
  // So we should check `status !== 'idle'`.

  if (status !== 'idle') {
    return (
      <IngestionDashboard 
        sessionId={sessionId}
        fileName={fileName}
        totalRows={totalRows}
        processedRows={processedRows}
        logs={logs}
        status={status}
        speed={speed}
        onCancel={status === 'completed' ? handleDone : handleCancel}
        onPause={pauseIngestion}
        onResume={resumeIngestion}
        isPaused={isPaused}
      />
    );
  }

  return (
    <UploadDesign 
      onFileSelect={setFile}
      onNameChange={setTableName}
      onModeChange={setUploadType}
      onTableSelect={setTableName}
      onStart={startUploadProcess}
      tableName={tableName}
      uploadType={uploadType}
      existingTables={existingTables}
      isLoading={isStarting}
    />
  );
}
