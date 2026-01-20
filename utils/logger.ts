import { supabase } from './supabase/client';

export type ActionType = 'CREATE_TABLE' | 'APPEND_DATA' | 'OVERWRITE_DATA' | 'DELETE_TABLE' | 'MANUAL_MERGE' | 'EXPORT_DATA';

export interface LogParams {
  action: ActionType;
  resourceName: string;
  resourceId?: string;
  userEmail?: string;
  details?: Record<string, unknown>;
  status?: 'SUCCESS' | 'FAILED' | 'WARNING';
}

export const logActivity = async (params: LogParams) => {
  try {
    const { error } = await supabase
      .from('activity_logs')
      .insert({
        action: params.action,
        resource_name: params.resourceName,
        resource_id: params.resourceId,
        user_email: params.userEmail || 'System',
        details: params.details || {},
        status: params.status || 'SUCCESS'
      });

    if (error) {
      console.error('Failed to write to activity_logs:', error);
    }
  } catch (err) {
    console.error('Logger Exception:', err);
  }
};
