import { NextResponse } from 'next/server';
import { supabase } from '@/utils/supabase/client'; // Note: In API routes, use Service Role if RLS bypass needed, but using Client for now.

export async function POST(request: Request) {
  const { tableId, fileName, totalRows } = await request.json();

  // Check for existing pending session
  const { data: existingSession } = await supabase
    .from('upload_sessions')
    .select('*')
    .eq('table_id', tableId)
    .eq('file_name', fileName)
    .eq('status', 'PROCESSING')
    .single();

  if (existingSession) {
    return NextResponse.json({ 
      sessionId: existingSession.id, 
      processedRows: existingSession.processed_rows,
      isResumed: true 
    });
  }

  // Create new session
  const { data, error } = await supabase
    .from('upload_sessions')
    .insert({
      table_id: tableId,
      file_name: fileName,
      total_rows: totalRows,
      status: 'PROCESSING',
      processed_rows: 0
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ 
    sessionId: data.id, 
    processedRows: 0,
    isResumed: false 
  });
}
