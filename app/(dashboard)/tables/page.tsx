'use client';

import { useEffect, useState } from 'react';
import { Database, Search, Filter, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface Source {
  id: string;
  name: string;
  display_name: string | null;
  created_at: string;
}

import { supabase } from '@/utils/supabase/client';
import Pagination from '@/components/Pagination';

import { useAuth } from '@/context/AuthContext';

export default function SourcesPage() {
  const router = useRouter();
  const { user, session } = useAuth();
  const [sources, setSources] = useState<Source[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const fetchSources = async () => {
    setLoading(true);
    try {
      // Direct Client-Side Fetch (Safe & Respects RLS)
      const { data, error } = await supabase
        .from('tables_registry')
        .select('id, name, display_name, created_at')
        .order('created_at', { ascending: false });

      if (error) {
         console.error('Error fetching sources:', error);
      } else if (data) {
         setSources(data as Source[]);
      }
    } catch (err) {
      console.error('Failed to fetch sources:', err);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchSources();
  }, []);

  const deleteSource = async (id: string, name: string) => {
    if (!user?.email) {
        alert("User email not found. Please log in again.");
        return;
    }

    if (!confirm(`Are you sure you want to delete "${name}"? This action cannot be undone and will remove all associated data.`)) return;

    try {
      const res = await fetch(`/api/sources/${id}`, { 
        method: 'DELETE',
        headers: {
            'x-user-email': user.email,
            'Authorization': `Bearer ${session?.access_token || ''}`
        }
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Deletion failed');
      }
      
      // Optimistic update
      setSources(prev => prev.filter(s => s.id !== id));
      
      // Trigger sidebar update immediately
      window.dispatchEvent(new Event('dmp:refresh-sources'));
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'Unknown error';
      alert(`Failed to delete source: ${message}`);
    }
  };

  const filteredSources = sources.filter(source => {
      const name = source.display_name || source.name;
      return name.toLowerCase().includes(searchTerm.toLowerCase());
  });

  // Client-Side Pagination
  const paginatedSources = filteredSources.slice(
      (currentPage - 1) * pageSize,
      currentPage * pageSize
  );

  // Reset page when search changes
  useEffect(() => {
     setCurrentPage(1);
  }, [searchTerm]);

  return (
    <div className="p-8 pb-24">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Data Sources</h1>
          <p className="text-sm text-gray-500 mt-1">Manage your connected datasets and pipelines.</p>
        </div>
        <button 
            onClick={() => router.push('/tables/new')}
            className="flex items-center px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 font-medium"
        >
          + Add Source
        </button>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
        {/* Filters */}
        <div className="p-4 border-b border-gray-200 flex gap-4">
           {/* ... (existing filters) */}
           <div className="relative flex-1 max-w-md">
             <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
             <input 
                type="text" 
                placeholder="Search sources..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-300 focus:ring-2 focus:ring-orange-500 outline-none" 
             />
           </div>
           <button className="px-3 py-2 border border-gray-300 rounded-lg flex items-center gap-2 text-gray-600 hover:bg-gray-50">
             <Filter className="w-4 h-4" /> Filter
           </button>
        </div>

        {/* List */}
        <div className="divide-y divide-gray-200">
           {loading ? (
             <div className="p-8 text-center text-gray-500">Loading sources...</div>
           ) : filteredSources.length === 0 ? (
             <div className="p-8 text-center text-gray-500">
                 {sources.length === 0 ? "No sources found. Add one to get started." : "No sources match your search."}
             </div>
           ) : (
             paginatedSources.map((source) => (
               <div key={source.id} className="p-4 hover:bg-orange-50/50 transition-colors flex items-center justify-between group">
                 <div className="flex items-center gap-4 cursor-pointer" onClick={() => router.push(`/sources/${source.id}`)}>
                   <div className="w-10 h-10 rounded-lg bg-orange-100 flex items-center justify-center text-orange-600 shrink-0">
                     <Database className="w-5 h-5" />
                   </div>
                   <div>
                     <h4 className="font-medium text-gray-900 group-hover:text-orange-700">{source.display_name || source.name}</h4>
                     <p className="text-sm text-gray-500">Created {new Date(source.created_at).toLocaleDateString()}</p>
                   </div>
                 </div>
                 <div className="flex items-center gap-4">
                    <span className="px-2 py-1 bg-green-100 text-green-700 text-xs rounded-full font-medium">Active</span>
                    <button 
                        onClick={() => router.push(`/sources/${source.id}`)}
                        className="text-gray-400 hover:text-orange-600 font-medium text-sm"
                    >
                        View
                    </button>
                    <button 
                      onClick={(e) => {
                          e.stopPropagation(); // Prevent row click
                          deleteSource(source.id, source.display_name || source.name);
                      }}
                      className="text-gray-400 hover:text-red-600 p-2 rounded-full hover:bg-red-50 transition-colors"
                      title="Delete Source"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                 </div>
               </div>
             ))
           )}
        </div>

        {/* Pagination */}
        {!loading && filteredSources.length > 0 && (
            <Pagination 
                currentPage={currentPage}
                totalCount={filteredSources.length}
                pageSize={pageSize}
                onPageChange={setCurrentPage}
                onPageSizeChange={setPageSize}
                pageSizeOptions={[5, 10, 20]} // Custom options for this page
            />
        )}
      </div>
    </div>
  )
}
