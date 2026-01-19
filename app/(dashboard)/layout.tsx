"use client";

// import '../globals.css' // Removed: Global CSS is already imported in Root Layout
import Link from 'next/link'
import { LayoutGrid, UploadCloud, Database, FileText, Settings, Activity } from 'lucide-react'
import { useAuth } from '@/context/AuthContext';
import { useRouter, usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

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
  const [sources, setSources] = useState<Source[]>([]);
  const [isSourcesOpen, setIsSourcesOpen] = useState(() => 
    pathname.startsWith('/sources') || pathname.startsWith('/tables')
  );

  // Track previous pathname to handle changes during render
  const [prevPath, setPrevPath] = useState(pathname);

  // Adjust state during render if pathname changes (avoids double render/effect warning)
  if (pathname !== prevPath) {
    setPrevPath(pathname);
    if (pathname.startsWith('/sources') || pathname.startsWith('/tables')) {
      setIsSourcesOpen(true);
    }
  }

  useEffect(() => {
      if (!isLoading && !user) {
          router.push('/login');
      }
  }, [user, isLoading, router]);

  useEffect(() => {
      if (user) {
          fetch('/api/sources')
              .then(res => res.json())
              .then(data => {
                  if (data.data) setSources(data.data); 
              })
              .catch(err => console.error('Failed to fetch sources:', err));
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
      <aside className="w-64 bg-white border-r border-gray-200 flex-shrink-0 flex flex-col">
        <div className="p-6 flex items-center gap-2">
          <div className="w-8 h-8 bg-orange-500 rounded-lg flex items-center justify-center">
             <LayoutGrid className="text-white w-5 h-5" />
          </div>
          <span className="text-xl font-bold text-gray-900 tracking-tight">DataGrid</span>
          <span className="ml-2 px-2 py-0.5 rounded text-[10px] font-semibold bg-orange-100 text-orange-600 uppercase">Production</span>
        </div>

        <nav className="mt-4 px-4 space-y-1 flex-1 overflow-y-auto">
          <div className="mb-2 px-2 text-xs font-semibold text-gray-400 uppercase tracking-wider">Main</div>
          
          <Link href="/dashboard" className={`flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isExact('/dashboard') ? 'bg-orange-50 text-orange-600' : 'text-gray-600 hover:bg-orange-50 hover:text-orange-600'
          }`}>
            <LayoutGrid className="w-4 h-4 mr-3" />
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
                  setIsSourcesOpen(true);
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
                                className={`block px-2 py-1.5 rounded-md text-sm truncate transition-colors ${
                                    isExact(`/sources/${source.id}`) ? 'text-orange-600 bg-orange-50 font-medium' : 'text-gray-500 hover:text-orange-600 hover:bg-orange-50'
                                }`}
                            >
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
          
          <Link href="/logs" className={`flex items-center px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              isActive('/logs') ? 'bg-orange-50 text-orange-600' : 'text-gray-600 hover:bg-orange-50 hover:text-orange-600'
          }`}>
            <Activity className="w-4 h-4 mr-3" />
            Activity Logs
          </Link>
        </nav>

        <div className="p-4 border-t border-gray-200">
           <button 
            onClick={handleLogout}
            className="w-full flex items-center px-3 py-2 rounded-lg text-sm font-medium text-gray-600 hover:bg-red-50 hover:text-red-600 transition-colors"
           >
            <Settings className="w-4 h-4 mr-3" /> {/* Keeping Settings Icon for consistency or swapping to LogOut if imported? Using Settings icon as requested 'replace settings... make it logout' implying position/function change mainly, but icon swap is better. Let's keep existing imports for now to minimize breakage unless I added LogOut to import. I'll check imports. */}
            Logout
          </button>
        </div>
        
        {/* User Profile Footer */}
         <div className="p-4 border-t border-gray-200 flex items-center gap-3">
           <div className="w-8 h-8 rounded-full bg-orange-100 flex items-center justify-center text-orange-600 font-bold text-xs">
             {user.email?.charAt(0).toUpperCase() || 'U'}
           </div>
           <div className="flex-1 min-w-0">
             <p className="text-sm font-medium text-gray-900 truncate">User</p>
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
