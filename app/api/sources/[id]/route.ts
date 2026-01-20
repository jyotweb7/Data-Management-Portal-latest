import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  // Get User Email from Header
  // Get User Email from Header or Token
  let userEmail = request.headers.get('x-user-email');

  if (!userEmail) {
      const authHeader = request.headers.get('Authorization');
      if (authHeader) {
          const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
          const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
          
          if (supabaseUrl && anonKey) {
             const scopedClient = createClient(supabaseUrl, anonKey, {
                global: { headers: { Authorization: authHeader } }
             });
             const { data: { user } } = await scopedClient.auth.getUser();
             if (user?.email) {
                 userEmail = user.email;
             }
          }
      }
  }

  if (!userEmail) {
      userEmail = 'System (Admin)';
      console.warn('[RBAC] No user email found in headers. Defaulting to System (Admin).');
  }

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
  
  // RBAC: Check for Delete Permission
  const { data: hasDeletePermission, error: permError } = await supabase.rpc('check_user_permission', {
      p_email: userEmail,
      p_table_id: id,
      p_permission_type: 'can_delete'
  });

  if (permError || !hasDeletePermission) {
      console.warn(`[RBAC] Delete denied for ${userEmail} on table ${id}`);
       // Log Failure Attempt
      await supabase.from('activity_logs').insert({
          action: 'DELETE_TABLE',
          resource_name: 'Unknown (Access Denied)',
          resource_id: id,
          user_email: userEmail,
          status: 'FAILED',
          details: { error: 'Access Denied: Insufficient permissions.' }
      });
      return NextResponse.json({ error: 'Permission denied: You do not have delete access.' }, { status: 403 });
  }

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

  // 2.5 Delete user permissions (fix foreign key constraint)
  const { error: permissionsError } = await supabase
    .from('user_permissions')
    .delete()
    .eq('table_id', id);

  if (permissionsError) {
      return NextResponse.json({ error: 'Failed to delete permissions: ' + permissionsError.message }, { status: 500 });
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

