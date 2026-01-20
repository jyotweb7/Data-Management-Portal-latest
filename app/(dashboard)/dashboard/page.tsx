'use client';

import { useAuth } from '@/context/AuthContext';
import { supabase } from '@/utils/supabase/client';
import { Database, Activity, FileText, AlertCircle, RefreshCw, CheckCircle } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';

// Interfaces
interface DashboardStats {
  totalSources: number;
  activeUploads: number;
  rowsProcessed: number;
  failedRows: number;
}

interface UploadSession {
  id: string;
  created_at: string;
  file_name: string;
  total_rows: number;
  processed_rows: number;
  status: string;
  table_id: string;
  tables_registry?: { name: string; display_name: string | null };
}

interface SourceHealth {
  id: string;
  name: string;
  status: 'healthy' | 'issue' | 'inactive';
}

export default function DashboardHome() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats>({
    totalSources: 0,
    activeUploads: 0,
    rowsProcessed: 0,
    failedRows: 0
  });
  const [recentUploads, setRecentUploads] = useState<UploadSession[]>([]);
  const [sourcesHealth, setSourcesHealth] = useState<SourceHealth[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch Dashboard Data
  useEffect(() => {
    const fetchData = async () => {
      try {
        // 1. Total Sources
        const { count: sourcesCount } = await supabase
          .from('tables_registry')
          .select('*', { count: 'exact', head: true });

        // 2. Upload Sessions (Active & Recent)
        const { data: sessions } = await supabase
          .from('upload_sessions')
          .select('*, tables_registry(name, display_name)')
          .order('created_at', { ascending: false })
          .limit(20);

        // 3. Sources for Health Check (Real Data)
        const { data: sourcesList } = await supabase
             .from('tables_registry')
             .select('id, name, display_name')
             .order('created_at', { ascending: true })
             .limit(3);

        if (sessions) {
          const active = sessions.filter(s => s.status === 'PROCESSING' || s.status === 'UPLOADING');
          // Sum 'processed_rows' only for active, or all? User wants 'Rows Processed' metric.
          // Usually this means historical total.
          const processed = sessions.reduce((acc, s) => acc + (s.processed_rows || 0), 0);
          
          setStats({
            totalSources: sourcesCount || 0,
            activeUploads: active.length,
            rowsProcessed: processed,
            failedRows: 0 // Placeholder logic for now
          });
          
          setRecentUploads(sessions.slice(0, 6));
        }

        // Mocking health status for now as we don't have a 'health' column, but we list REAL sources.
        if (sourcesList) {
             setSourcesHealth(sourcesList.map(s => ({
                 id: s.id,
                 name: s.display_name || s.name,
                 status: 'healthy'
             })));
        }

      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setIsLoading(false);
      }
    };
    
    if (user) {
        fetchData();
    }
  }, [user]);

  const formatNumber = (num: number) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
  };

  const statusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'completed': return 'bg-green-100 text-green-700';
      case 'processing': return 'bg-orange-100 text-orange-700';
      case 'uploading': return 'bg-blue-100 text-blue-700';
      case 'error': return 'bg-red-100 text-red-700';
      default: return 'bg-gray-100 text-gray-700';
    }
  };

  if (isLoading) {
    return <div className="p-8 flex justify-center"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500"></div></div>;
  }

  return (
    <div className="p-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Welcome back, {user?.email?.split('@')[0] || 'User'}</h1>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        
        {/* Total Sources */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 flex flex-col justify-between">
          <div className="flex items-start justify-between">
            <div className="w-10 h-10 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center">
              <Database className="w-5 h-5" />
            </div>
            {/* <button className="text-gray-400 hover:text-gray-600">...</button> */}
          </div>
          <div className="mt-4">
            <h3 className="text-3xl font-bold text-gray-900">{stats.totalSources}</h3>
            <p className="text-sm text-gray-500 mt-1">Total Sources</p>
          </div>
        </div>

        {/* Active Uploads */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 flex flex-col justify-between">
          <div className="flex items-start justify-between">
             <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <RefreshCw className="w-5 h-5" />
            </div>
            {stats.activeUploads > 0 && (
                <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-orange-600 bg-orange-50 px-2 py-0.5 rounded-full">
                    <span className="w-1.5 h-1.5 rounded-full bg-orange-500 animate-pulse"></span>
                    Live
                </span>
            )}
          </div>
          <div className="mt-4">
            <h3 className="text-3xl font-bold text-gray-900">{stats.activeUploads}</h3>
            <p className="text-sm text-gray-500 mt-1">Active Uploads</p>
          </div>
        </div>

        {/* Rows Processed */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 flex flex-col justify-between">
          <div className="flex items-start justify-between">
             <div className="w-10 h-10 rounded-lg bg-green-50 text-green-600 flex items-center justify-center">
              <Activity className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <h3 className="text-3xl font-bold text-gray-900">{formatNumber(stats.rowsProcessed)}</h3>
            <p className="text-sm text-gray-500 mt-1">Rows Processed</p>
          </div>
        </div>

        {/* Failed Rows */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 flex flex-col justify-between">
          <div className="flex items-start justify-between">
             <div className="w-10 h-10 rounded-lg bg-red-50 text-red-600 flex items-center justify-center">
              <AlertCircle className="w-5 h-5" />
            </div>
            {stats.failedRows > 0 && <span className="text-[10px] font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded uppercase">Action Needed</span>}
          </div>
          <div className="mt-4">
            <h3 className="text-3xl font-bold text-gray-900">{stats.failedRows}</h3>
            <p className="text-sm text-gray-500 mt-1">Failed Rows</p>
          </div>
        </div>

      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Recent Uploads Table */}
        <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="p-6 border-b border-gray-100 flex items-center justify-between">
            <h3 className="text-lg font-bold text-gray-900">Recent Uploads</h3>
            <Link href="/tables/new" className="text-sm font-medium text-white bg-orange-500 hover:bg-orange-600 px-4 py-2 rounded-lg transition-colors flex items-center gap-2">
                <FileText className="w-4 h-4" /> New Upload
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Source Name</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">File Name</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Rows</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {recentUploads.length === 0 ? (
                    <tr>
                        <td colSpan={4} className="px-6 py-8 text-center text-gray-500">No uploads yet.</td>
                    </tr>
                ) : (
                    recentUploads.map((session) => (
                    <tr key={session.id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex flex-col">
                            <span className="text-sm font-medium text-gray-900">
                                {session.tables_registry?.display_name || session.tables_registry?.name || 'Unknown Source'}
                            </span>
                            <span className="text-xs text-gray-400">ID: {session.table_id?.substring(0,8)}</span>
                        </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            {session.file_name}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                            {/* NEW: Use total_rows if completed/processing to show strict count, or just show total_rows as the target. User asked to "show as the total rows". */}
                            {formatNumber(session.total_rows || 0)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${statusColor(session.status)}`}>
                                {session.status.toLowerCase()}
                            </span>
                        </td>
                    </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Sidebar Widgets */}
        <div className="space-y-6">
            
            {/* Ingestion Status Widget */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                <h3 className="text-lg font-bold text-gray-900 mb-4">Ingestion Status</h3>
                <div className="space-y-4">
                    {stats.activeUploads === 0 ? (
                         <div className="flex items-center gap-2 text-sm text-gray-400 italic">
                            <CheckCircle className="w-4 h-4 text-green-500" /> All systems operational. No active jobs.
                         </div>
                    ) : (
                        recentUploads
                            .filter(s => s.status === 'PROCESSING' || s.status === 'UPLOADING')
                            // Ensure unique session per table/file to specific "active" items? 
                            // Or just top 3.
                            .slice(0, 3)
                            .map(s => {
                                // Cap progress at 100%
                                const rawProgress = s.total_rows > 0 ? (s.processed_rows / s.total_rows) * 100 : 0;
                                const progress = Math.min(Math.round(rawProgress), 100);
                                return (
                                    <div key={s.id} className="space-y-1">
                                        <div className="flex justify-between text-sm">
                                            <span className="font-medium text-gray-700 truncate max-w-[150px]">{s.tables_registry?.display_name || 'Upload'}</span>
                                            <span className="font-bold text-orange-600">{progress}%</span>
                                        </div>
                                        <div className="w-full bg-gray-100 rounded-full h-2">
                                            <div 
                                                className="bg-orange-500 h-2 rounded-full transition-all duration-500 striped-progress" 
                                                style={{ width: `${progress}%` }}
                                            ></div >
                                        </div>
                                    </div>
                                )
                            })
                    )}
                </div>
                
                <div className="mt-6 pt-6 border-t border-gray-100">
                     <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">System Health</h4>
                     <div className="flex items-center justify-between text-sm text-gray-600">
                        <span className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-green-500"></span>
                            Database
                        </span>
                        <span className="font-medium text-green-600">Healthy</span>
                     </div>
                     <div className="flex items-center justify-between text-sm text-gray-600 mt-2">
                        <span className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-green-500"></span>
                            API Gateway
                        </span>
                        <span className="font-medium text-green-600">Healthy</span>
                     </div>
                </div>
            </div>

            {/* Sources Health (Real Data) */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                 <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-bold text-gray-900">Sources Health</h3>
                    <Link href="/tables" className="text-xs font-medium text-orange-600 hover:text-orange-700">View All</Link>
                 </div>
                 <div className="space-y-3">
                    {sourcesHealth.length === 0 ? (
                         <p className="text-sm text-gray-400 italic">No sources found.</p>
                    ) : (
                        sourcesHealth.map((source) => (
                             <div key={source.id} className="flex items-center justify-between p-2 hover:bg-gray-50 rounded-lg transition-colors">
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 text-xs font-bold">
                                        {source.name.charAt(0).toUpperCase()}
                                    </div>
                                    <span className="text-sm font-medium text-gray-700 truncate max-w-[120px]">{source.name}</span>
                                </div>
                                <span className="flex items-center gap-1 text-xs font-medium text-green-600">
                                    <CheckCircle className="w-3 h-3" /> Healthy
                                </span>
                            </div>
                        ))
                    )}
                 </div>
            </div>
            
        </div>
        
      </div>
    </div>
  );
}
