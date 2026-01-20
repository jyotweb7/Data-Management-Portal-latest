import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  // Get User Email from Header
  const userEmail = request.headers.get('x-user-email') || 'System (Admin)';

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

  // 0. Get Details for Logging
  let tableDetails = { name: 'Unknown', display_name: 'Unknown' };
  const { data: tableData } = await supabase
    .from('tables_registry')
    .select('name, display_name')
    .eq('id', id)
    .single();
  
  if (tableData) {
      tableDetails = tableData;
  }

  // 1. Delete associated records first (if no cascade on DB level)
  const { error: recordsError } = await supabase
    .from('source_records')
    .delete()
    .eq('table_id', id);

  if (recordsError) {
    // Log Failure
    await supabase.from('activity_logs').insert({
        action: 'DELETE_TABLE',
        resource_name: tableDetails.display_name || tableDetails.name,
        resource_id: id,
        user_email: userEmail,
        status: 'FAILED',
        details: { error: recordsError.message }
    });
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
     await supabase.from('activity_logs').insert({
        action: 'DELETE_TABLE',
        resource_name: tableDetails.display_name || tableDetails.name,
        resource_id: id,
        user_email: userEmail,
        status: 'FAILED',
        details: { error: tableError.message }
    });
    return NextResponse.json({ error: 'Failed to delete table: ' + tableError.message }, { status: 500 });
  }

  // Log Success
  await supabase.from('activity_logs').insert({
       action: 'DELETE_TABLE',
       resource_name: tableDetails.display_name || tableDetails.name,
       resource_id: id,
       user_email: userEmail,
       status: 'SUCCESS'
   });

  return NextResponse.json({ success: true });
}

