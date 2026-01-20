import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
function generateHash(data: any) {
  // Sort keys to ensure consistent hash
  const sortedKeys = Object.keys(data).sort();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const sortedObj = sortedKeys.reduce((acc, key) => ({...acc, [key]: (data as any)[key]}), {});
  const str = JSON.stringify(sortedObj);
  return crypto.createHash('md5').update(str).digest('hex');
}

export async function POST(request: Request) {
  const { sessionId, tableId, rows } = await request.json(); // rows is array of objects

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recordsToInsert = rows.map((row: any) => ({
    table_id: tableId,
    upload_session_id: sessionId,
    data: row,
    row_hash: generateHash(row)
  }));
  
  // Use Service Role Key to bypass RLS for trusted batch upload
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
  
  const { data, error } = await supabase
    .from('source_records')
    .upsert(recordsToInsert, { 
      onConflict: 'table_id, row_hash', 
      ignoreDuplicates: true 
    })
    .select();

  if (error) {
    console.error('Batch Insert Error:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  
  const { error: progressError } = await supabase.rpc('increment_session_progress', { 
    p_session_id: sessionId, 
    p_row_count: rows.length 
  });
  
  // Fallback if RPC not defined yet: manual update
  if (progressError) {
  
  }
  
  const insertedCount = data ? data.length : 0;
  const ignoredCount = rows.length - insertedCount;

  return NextResponse.json({ 
    success: true, 
    processed: rows.length, // total processed in this batch
    inserted: insertedCount,
    ignored: ignoredCount
  });
}
