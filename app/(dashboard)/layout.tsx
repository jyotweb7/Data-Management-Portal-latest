"use client";

// import '../globals.css' // Removed: Global CSS is already imported in Root Layout
import Link from 'next/link'
import { LayoutGrid, UploadCloud, Database, FileText, Activity, LogOut, Table2, LayoutDashboard } from 'lucide-react'
import { supabase } from '@/utils/supabase/client';
import { useAuth } from '@/context/AuthContext';
import { useRouter, usePathname } from 'next/navigation';
import { useIngestion } from '@/context/IngestionContext';
import React, { useEffect, useState } from 'react';
import Image from 'next/image';

interface Source {
  id: string;
  name: string;
  display_name: string | null;
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user, isLoading, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { isActive: isIngesting, progress: ingestionProgress, status: ingestionStatus } = useIngestion();
  const [sources, setSources] = useState<Source[]>([]);
  const [isSourcesOpen, setIsSourcesOpen] = useState(() => 
    pathname.startsWith('/sources') || pathname.startsWith('/tables')
  );


  // Redirect if not logged in
  useEffect(() => {
      if (!isLoading && !user) {
          router.push('/login');
      }
  }, [user, isLoading, router]);

  const [userRole, setUserRole] = useState('User');

  useEffect(() => {
    if (user) {
        const fetchRole = async () => {
             // Fetch all permissions to determine role
             const { data: perms } = await supabase
                .from('user_permissions')
                .select('can_view, can_upload, can_delete')
                .eq('user_id', user.id);
            
             if (perms && perms.length > 0) {
                 // Determine highest privilege
                 const hasDelete = perms.some(p => p.can_delete);
                 const hasUpload = perms.some(p => p.can_upload);
                 
                 if (hasDelete) setUserRole('Admin');
                 else if (hasUpload) setUserRole('Editor');
                 else setUserRole('Viewer');
             } else {
                 // No specific permissions found
                 setUserRole('User');
             }
        };
        fetchRole();
    }
  }, [user]);

  // Initial Fetch & Realtime Subscription
  useEffect(() => {
    if (user) {
        const fetchSources = async () => {
            try {
              const { data, error } = await supabase
                .from('tables_registry')
                .select('id, name, display_name')
                .order('created_at', { ascending: false });

              if (data) setSources(data);
              if (error) console.error('Error fetching sources:', error);
            } catch (err) {
              console.error('Failed to fetch sources:', err);
            }
        };

        fetchSources();

        // Custom Event Listener for immediate local updates
        const handleRefresh = () => fetchSources();
        window.addEventListener('dmp:refresh-sources', handleRefresh);

        // Realtime Subscription for Sidebar Sync
        const channel = supabase
            .channel('sidebar_sources_sync')
            .on(
                'postgres_changes',
                {
                    event: '*', // Listen for INSERT, UPDATE, DELETE
                    schema: 'public',
                    table: 'tables_registry'
                },
                () => {
                    // Re-fetch on any change
                    fetchSources();
                }
            )
            .subscribe();

        return () => {
            window.removeEventListener('dmp:refresh-sources', handleRefresh);
            supabase.removeChannel(channel);
        };
    }
  }, [user]);

  const handleLogout = async () => {
      await signOut();
      router.push('/login');
  };

  const isActive = (path: string) => pathname === path || pathname.startsWith(path + '/');
  const isExact = (path: string) => pathname === path;

  if (isLoading) {
      return (
          <div className="flex h-screen items-center justify-center bg-gray-50">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500"></div>
          </div>
      );
  }

  if (!user) return null;

  return (
    <div className="flex h-screen bg-gray-50">
      
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200 shrink-0 flex flex-col">
        <div className="p-6 flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg overflow-hidden flex items-center justify-center relative">
             <Image src="/jyot-logo.png" alt="Jyot Logo" fill className="object-cover" />
          </div>
          <span className="text-xl font-bold text-gray-900 tracking-tight">Jyot Portal</span>
          {/* <span className="ml-2 px-2 py-0.5 rounded text-[10px] font-semibold bg-orange-100 text-orange-600 uppercase">Production</span> */}
        </div>

        <nav className="mt-4 px-4 space-y-1 flex-1 overflow-y-auto">
          <div className="mb-2 px-2 text-xs font-semibold text-gray-400 uppercase tracking-wider">Main</div>
          
          <Link href="/dashboard" className={`flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isExact('/dashboard') ? 'bg-orange-50 text-orange-600' : 'text-gray-600 hover:bg-orange-50 hover:text-orange-600'
          }`}>
            <LayoutDashboard className="w-4 h-4 mr-3" />
            Dashboard
          </Link>
          
          <Link href="/tables/new" className={`flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isExact('/tables/new') ? 'bg-orange-50 text-orange-600' : 'text-gray-600 hover:bg-orange-50 hover:text-orange-600'
          }`}>
            <UploadCloud className="w-4 h-4 mr-3" />
            Upload Data
          </Link>
          
          {/* Sources Dropdown */}
          <div>
            <button 
                onClick={() => {
                  setIsSourcesOpen(!isSourcesOpen);
                  router.push('/tables');
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors focus:outline-none ${
                    isActive('/tables') && !isExact('/tables/new') ? 'bg-orange-50 text-orange-600' : 'text-gray-600 hover:bg-orange-50 hover:text-orange-600'
                }`}
            >
                <div className="flex items-center">
                    <Database className="w-4 h-4 mr-3" />
                    Sources
                </div>
                <svg className={`w-4 h-4 transition-transform ${isSourcesOpen ? '' : '-rotate-90'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
            </button>
            
            {isSourcesOpen && (
                <div className="ml-9 mt-1 space-y-1">
                    {sources.length === 0 ? (
                        <span className="block px-2 py-1 text-xs text-gray-400 italic">No sources found</span>
                    ) : (
                        sources.map((source) => (
                            <Link 
                                key={source.id} 
                                href={`/sources/${source.id}`}
                                className={`px-2 flex items-center py-1.5 rounded-md text-sm truncate transition-colors ${
                                    isExact(`/sources/${source.id}`) ? 'text-orange-600 bg-orange-50 font-medium' : 'text-gray-400 hover:text-orange-600 hover:bg-orange-50'
                                }`}
                            >
                                <Table2 className="w-4 h-4 mr-3" />
                                {source.display_name || source.name}
                            </Link>
                        ))
                    )}
                </div>
            )}
          </div>

          <div className="mt-8 mb-2 px-2 text-xs font-semibold text-gray-400 uppercase tracking-wider">Management</div>
          
          <Link href="/master" className={`flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive('/master') ? 'bg-orange-50 text-orange-600' : 'text-gray-600 hover:bg-orange-50 hover:text-orange-600'
          }`}>
            <FileText className="w-4 h-4 mr-3" />
            Master Records
          </Link>
          
          <Link href="/activity" className={`flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive('/activity') ? 'bg-orange-50 text-orange-600' : 'text-gray-600 hover:bg-orange-50 hover:text-orange-600'
          }`}>
            <Activity className="w-4 h-4 mr-3" />
            Activity Logs
          </Link>
        </nav>

        {isIngesting && (
            <div className="mx-4 mb-4 p-3 bg-white rounded-lg border border-orange-200 shadow-sm">
                <div className="flex justify-between items-center mb-2">
                    <span className="text-xs font-semibold text-orange-600 animate-pulse">
                        {ingestionStatus === 'uploading' ? 'Uploading...' : 'Processing...'}
                    </span>
                    <span className="text-xs font-bold text-gray-700">{Math.round(ingestionProgress)}%</span>
                </div>
                <div className="w-full bg-orange-100 rounded-full h-1.5 mb-2 overflow-hidden">
                    <div 
                        className="bg-orange-500 h-1.5 rounded-full transition-all duration-300" 
                        style={{ width: `${ingestionProgress}%` }}
                    ></div>
                </div>
                <Link 
                    href="/tables/new" 
                    className="block text-center text-xs text-gray-500 hover:text-orange-600 hover:underline"
                >
                    View Progress &rarr;
                </Link>
            </div>
        )}

        <div className="p-4 border-t border-gray-200">
           <button 
            onClick={handleLogout}
            className="w-full flex items-center px-3 py-2 rounded-lg text-sm font-medium text-orange-600 hover:bg-red-50 hover:text-red-600 transition-colors"
           >
            <LogOut className="w-4 h-4 mr-3" /> 
            Logout
          </button>
        </div>
        
        {/* User Profile Footer */}
         <div className="p-4 border-t border-gray-200 flex items-center gap-3">
           <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center text-orange-600 font-bold text-xs">
             {user.email?.charAt(0).toUpperCase() || 'U'}
           </div>
           <div className="flex-1 min-w-0">
             <p className="text-sm font-medium text-gray-900 truncate">{userRole}</p>
             <p className="text-xs text-gray-400 truncate">{user.email}</p>
           </div>
         </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto bg-gray-50">
         {children}
      </main>
    </div>
  )
}
