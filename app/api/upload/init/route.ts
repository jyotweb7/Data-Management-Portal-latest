import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const { tableId, fileName, totalRows, actionType, userEmail, userId } = await request.json();

  // Admin Client
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const supabase = createClient(supabaseUrl, serviceRoleKey);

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

  // RBAC: Check for Upload Permission using RPC
  // This securely checks if the email (provided by client) maps to a user with 'can_upload' for this table.
  const { data: hasPermission, error: permError } = await supabase.rpc('check_user_permission', {
    p_email: userEmail,
    p_table_id: tableId,
    p_permission_type: 'can_upload'
  });

  if (permError || !hasPermission) {
      // Check if user is owner (Creator of new table)
      let isOwner = false;
      if (userId) {
          const { data: table } = await supabase.from('tables_registry').select('created_by').eq('id', tableId).single();
          if (table && table.created_by === userId) {
              isOwner = true;
          }
      }

      if (isOwner && userId) {
           // Auto-grant permissions to creator
           const { error: grantError } = await supabase.from('user_permissions').insert({
               user_id: userId,
               table_id: tableId,
               can_view: true, 
               can_upload: true, 
               can_delete: true, 
               can_download: true
           });
           if (grantError) {
               console.error("Failed to grant owner permissions", grantError);
               return NextResponse.json({ error: 'Failed to set owner permissions.' }, { status: 500 });
           }
      } else {
         console.warn(`[RBAC] Upload denied for ${userEmail} on table ${tableId}`);
         return NextResponse.json({ error: 'Permission denied: You do not have upload access to this table.' }, { status: 403 });
      }
  }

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

  // Log Activity
  if (actionType) {
      let logAction = 'APPEND_DATA'; // Default
      if (actionType === 'new') logAction = 'CREATE_TABLE';
      if (actionType === 'overwrite') logAction = 'OVERWRITE_DATA';
      if (actionType === 'append') logAction = 'APPEND_DATA';

      // Get Table Name for Log
      const { data: table } = await supabase.from('tables_registry').select('name, display_name').eq('id', tableId).single();
      const resourceName = table ? (table.display_name || table.name) : fileName;

      await supabase.from('activity_logs').insert({
          action: logAction,
          resource_name: resourceName,
          resource_id: tableId,
          user_email: userEmail || 'System',
          details: { fileName, totalRows },
          status: 'SUCCESS'
      });
  }

  return NextResponse.json({ 
    sessionId: data.id, 
    processedRows: 0,
    isResumed: false 
  });
}
