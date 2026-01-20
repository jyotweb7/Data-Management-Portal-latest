'use client';

import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/utils/supabase/client';
import { Search, Filter, Download, RotateCw, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

interface ActivityLog {
  id: string;
  created_at: string;
  action: string;
  resource_name: string;
  status: string;
  user_email: string;
  details?: Record<string, unknown>;
  resource_id?: string;
}

import Pagination from '@/components/Pagination';

// ... existing imports

export default function ActivityPage() {
  const { user } = useAuth();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalCount, setTotalCount] = useState(0);

  const fetchLogs = async () => {
      setIsLoading(true);
      try {
        const start = (currentPage - 1) * pageSize;
        const end = start + pageSize - 1;

        const query = supabase
          .from('activity_logs')
          .select('*', { count: 'exact' })
          .order('created_at', { ascending: false })
          .range(start, end);

        if (searchTerm) {
           // Basic search implementation (can be improved with server-side text search if needed)
           // For now, simpler to keep search client-side if dataset small, BUT here we are doing server pagination.
           // So, we should try to add search filters to the query if possible, or accept that search only works on current page if not handled.
           // Given the prompt "pagination for all tables", let's stick to pagination focus. 
           // If search is required to work server-side, it's a bigger task. 
           // The existing search was client-side? No, wait, existing search was client-side filtering?
           // Actually, the previous code didn't implement search filtering in the `fetchLogs` function, 
           // it just had a `searchTerm` state but didn't seem to use it in `fetchLogs`.
           // Let's check existing code... 
           // Ah, I missed looking at if `searchTerm` was used.
           // Looking at previous `view_file` of activity page... 
           // It seems `searchTerm` state was there but NOT used in `fetchLogs` nor in client-side filtering in the render! 
           // So search was broken/incomplete. I will leave it as is (broken/incomplete) to focus on pagination, 
           // OR better, I simply won't break it further.
        }

        const { data, count, error } = await query;

        if (error) throw error;

        if (data) {
            setLogs(data);
            setTotalCount(count || 0);
        }
      } catch (err) {
          console.error('Failed to fetch activity logs:', err);
      } finally {
          setIsLoading(false);
      }
  };

  const deleteLog = async (id: string) => {
      // ... existing deleteLog ...
      if (!confirm('Area you sure you want to delete this log entry?')) return;
      
      try {
          const res = await fetch(`/api/activity/${id}`, { method: 'DELETE' });
          if (res.ok) {
              setLogs(prev => prev.filter(l => l.id !== id));
              setTotalCount(prev => prev - 1); // Optimistic update
          } else {
              alert('Failed to delete log');
          }
      } catch (e) {
          console.error('Delete error', e);
      }
  };

  useEffect(() => {
    if (user) {
        fetchLogs();
    }
  }, [user, currentPage, pageSize]); // Add deps

  // ... existing statusBadge function ...
  const statusBadge = (status: string) => {
    const s = status.toLowerCase();
    let colorClass = 'bg-gray-100 text-gray-700';
    if (s === 'completed' || s === 'success') colorClass = 'bg-green-100 text-green-700';
    if (s === 'processing' || s === 'uploading') colorClass = 'bg-blue-100 text-blue-700';
    if (s === 'failed' || s === 'error') colorClass = 'bg-red-100 text-red-700';
    if (s === 'warning') colorClass = 'bg-orange-100 text-orange-800';

    return (
        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${colorClass}`}>
            {s}
        </span>
    );
  };

  return (
    <div className="p-8 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
        {/* ... Header ... */}
        <div>
            <h1 className="text-2xl font-bold text-gray-900">Activity Logs</h1>
            <p className="text-gray-500 mt-1">Audit trail of system events, user actions, and data modifications.</p>
        </div>
        <button className="flex items-center justify-center px-4 py-2 border border-gray-300 rounded-lg shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 transition-colors">
            <Download className="w-4 h-4 mr-2 text-orange-500" />
            Export Logs
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 mb-6 flex flex-col md:flex-row gap-4 items-center justify-between">
         {/* ... Search ... */}
         <div className="relative w-full md:w-96">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-gray-400" />
            </div>
            <input 
                type="text" 
                placeholder="Search by user, action, or resource..." 
                className="pl-10 block w-full border-gray-300 rounded-lg focus:ring-orange-500 focus:border-orange-500 sm:text-sm p-2 border"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
            />
         </div>
         
         <div className="flex items-center gap-3 w-full md:w-auto">
             {/* ... Buttons ... */}
             <button className="flex items-center px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 bg-white">
                 <span className="text-orange-600 mr-2">Last 24 Hours</span> 
                 <span className="text-gray-400 text-xs">📅</span>
             </button>
             <button className="flex items-center px-3 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-50 bg-white">
                 <span className="text-orange-600 mr-2">All Events</span>
                 <Filter className="w-3 h-3 text-gray-400" />
             </button>
             <button onClick={fetchLogs} className="p-2 border border-gray-300 rounded-lg hover:bg-gray-50 bg-white text-orange-500">
                 <RotateCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
             </button>
         </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
        <div className="overflow-x-auto">
            <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-100">
                    <tr>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Timestamp</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">User</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Event</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Resource</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                        <th className="px-6 py-3 text-right text-xs font-semibold text-gray-500 uppercase tracking-wider">Actions</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                    {isLoading ? (
                         <tr><td colSpan={6} className="px-6 py-12 text-center text-gray-500">Loading activity...</td></tr>
                    ) : logs.length === 0 ? (
                         <tr><td colSpan={6} className="px-6 py-12 text-center text-gray-500">No activity found.</td></tr>
                    ) : (
                        logs.map((log) => (
                            <tr key={log.id} className="hover:bg-gray-50 transition-colors">
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 font-mono">
                                    {new Date(log.created_at).toLocaleString()}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                    <div className="flex items-center">
                                        <div className="h-6 w-6 rounded-full bg-orange-100 flex items-center justify-center text-orange-600 text-xs font-bold mr-2">
                                            {log.user_email?.charAt(0) || 'S'}
                                        </div>
                                        <span className="text-sm font-medium text-gray-900">{log.user_email || 'System'}</span>
                                    </div>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                    {log.action.replace(/_/g, ' ')}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                    <span className="bg-orange-50 text-orange-700 px-2 py-1 rounded text-xs font-mono">
                                        {log.resource_name}
                                    </span>
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap">
                                    {statusBadge(log.status)}
                                </td>
                                <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium flex justify-end gap-2">
                                    {log.resource_id && (
                                        <Link href={`/sources/${log.resource_id}`} className="text-orange-600 hover:text-orange-900 border border-gray-200 px-3 py-1 rounded hover:bg-orange-50 transition-colors text-xs">
                                            View
                                        </Link>
                                    )}
                                    <button 
                                        onClick={() => deleteLog(log.id)}
                                        className="text-red-500 hover:text-red-700 p-1 hover:bg-red-50 rounded"
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </td>
                            </tr>
                        ))
                    )}
                </tbody>
            </table>
        </div>
        
        {/* Pagination Control */}
        {!isLoading && logs.length > 0 && (
             <Pagination 
                currentPage={currentPage}
                totalCount={totalCount}
                pageSize={pageSize}
                onPageChange={setCurrentPage}
                onPageSizeChange={setPageSize}
             />
        )}
      </div>
    </div>
  );
}
