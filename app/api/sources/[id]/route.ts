import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  // Use Service Role Key to bypass RLS for deletion
  // The standard client (anon key) usually does not have DELETE permissions.
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return NextResponse.json({ 
      error: 'Server configuration error: Missing SUPABASE_SERVICE_ROLE_KEY or URL. Cannot perform admin deletion.' 
    }, { status: 500 });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);

  // 1. Delete associated records first (if no cascade on DB level)
  const { error: recordsError } = await supabase
    .from('source_records')
    .delete()
    .eq('table_id', id);

  if (recordsError) {
    return NextResponse.json({ error: 'Failed to delete records: ' + recordsError.message }, { status: 500 });
  }

  // 2. Delete upload sessions (fix foreign key constraint)
  const { error: sessionsError } = await supabase
    .from('upload_sessions')
    .delete()
    .eq('table_id', id);

  if (sessionsError) {
    return NextResponse.json({ error: 'Failed to delete sessions: ' + sessionsError.message }, { status: 500 });
  }

  // 3. Delete from registry
  const { error: tableError } = await supabase
    .from('tables_registry')
    .delete()
    .eq('id', id);

  if (tableError) {
    return NextResponse.json({ error: 'Failed to delete table: ' + tableError.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
