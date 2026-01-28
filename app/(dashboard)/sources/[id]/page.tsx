"use client";

import { useEffect, useState, use, useCallback } from "react";
import { supabase } from "@/utils/supabase/client";
import { Trash2, Download, Loader2 } from "lucide-react";
import { useFilteredDownload } from "@/hooks/useFilteredDownload";
import { useAuth } from "@/context/AuthContext";
import { FilterBuilder } from '@/components/FilterBuilder';
import { SqlPreview } from '@/components/SqlPreview';
import { ColumnSelector } from '@/components/ColumnSelector';
import type { FilterGroup } from '@/components/types';
import { cn } from "@/lib/utils";

type JsonValue = string | number | boolean | null | { [key: string]: JsonValue } | JsonValue[];

interface SourceRecord {
    id: string;
    table_id: string;
    data: Record<string, JsonValue>;
}

import Pagination from "@/components/Pagination";

export default function SourceDetailsPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);
    const { user, session } = useAuth();
    const { isDownloading, downloadFiltered } = useFilteredDownload();
    const [records, setRecords] = useState<SourceRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [tableName, setTableName] = useState<string>("");
    const [isDeleted, setIsDeleted] = useState(false);
    
    // Pagination State
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalCount, setTotalCount] = useState(0);

    // Filter & Column State (restored)
    const [columns, setColumns] = useState<string[]>([]);
    const [visibleColumns, setVisibleColumns] = useState<string[]>([]);
    const [filters, setFilters] = useState<FilterGroup[]>([{ join: 'AND', filters: [{ field: '', operator: '=', value: '', join: null }] }]);
    const [activeTab, setActiveTab] = useState<'filter' | 'preview' | null>(null);
    const [sqlPreview, setSqlPreview] = useState('');
    const [uniqueColumnFilter, setUniqueColumnFilter] = useState<string | null>(null);
    const [fileFormat, setFileFormat] = useState<'csv' | 'xlsx'>('csv');
    const [sqlDraft, setSqlDraft] = useState<string | null>(null);



    // Helper to toggle columns
    const handleToggleColumn = (col: string) => {
        setVisibleColumns(prev => 
            prev.includes(col) 
                ? prev.filter(c => c !== col) 
                : [...prev, col]
        );
    };
    const fetchSourceData = useCallback(async () => {
        setLoading(true);
        
        // Fetch table details
        const { data: tableData } = await supabase
            .from('tables_registry')
            .select('display_name, name')
            .eq('id', id)
            .single();
        
        if (tableData) {
            setTableName(tableData.display_name || tableData.name);
            setIsDeleted(false);
        } else {
            setTableName('Unknown / Deleted Source');
            setIsDeleted(true);
        }

        // Calculate Range
        const start = (currentPage - 1) * pageSize;
        const end = start + pageSize - 1;

        // Build Query
        let query = supabase
            .from('source_records')
            .select('*', { count: 'exact' })
            .eq('table_id', id);

        // Apply dynamic filters
        const transformedFilters = filters.map(group => ({
            ...group,
            filters: group.filters.map(f => ({
                ...f,
                field: f.field ? `data->>${f.field}` : ''
            }))
        }));

        const { applyFiltersToQuery } = await import("@/utils/supabaseFilterMap");
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        query = applyFiltersToQuery(query as any, transformedFilters);

        // Fetch
        const { data, count, error } = await query.range(start, end);

        if (error) {
            console.error("Error fetching data:", error);
        }

        if (data) {
            setRecords(data as SourceRecord[]);
            setTotalCount(count || 0);
            
            // Extract columns from first few records if not set
            if (data.length > 0 && data[0].data) {
                const cols = Object.keys(data[0].data);
                setColumns(cols);
                // Initialize visible columns if empty
                setVisibleColumns(prev => prev.length === 0 ? cols : prev);
            }
        }
        setLoading(false);
    }, [id, currentPage, pageSize, filters]);

    useEffect(() => {
        if (id) {
            fetchSourceData();
        }
    }, [id, fetchSourceData]);

    const handleApplyFilters = () => {
        setCurrentPage(1);
        fetchSourceData();
    };

    const deleteSource = async () => {
        if (!user?.email) {
            alert("User email not found. Please log in again.");
            return;
        }

        if (!confirm(`Are you sure you want to delete "${tableName}"? This action cannot be undone.`)) return;
        
        try {
            const res = await fetch(`/api/sources/${id}`, { 
                method: 'DELETE',
                headers: {
                    'x-user-email': user.email,
                    'Authorization': `Bearer ${session?.access_token || ''}`
                }
            });
            if (!res.ok) {
                const errorData = await res.json();
                throw new Error(errorData.error || 'Failed to delete');
            }
            window.location.href = '/tables';
        } catch (err: unknown) {
             const message = err instanceof Error ? err.message : 'Unknown error';
            alert(`Error deleting source: ${message}`);
        }
    };

    return (
        <div className="p-8 pb-20">
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-2xl font-bold text-gray-900">
                    Source: {tableName || 'Loading...'}
                </h1>
                {isDeleted ? (
                     <div className="bg-red-50 text-red-700 px-4 py-2 rounded-lg text-sm font-medium border border-red-200">
                        This source has been deleted. (Log View)
                     </div>
                ) : (
                    <div className="flex gap-3 items-center">
                         {/* Filter Buttons */}
                        <div className="flex items-center bg-white border border-slate-200 rounded-lg p-1 space-x-1">
                            <button 
                                onClick={() => setActiveTab(activeTab === 'filter' ? null : 'filter')}
                                className={cn(
                                  "flex items-center px-3 py-1.5 rounded-md text-sm font-medium transition-all duration-200",
                                  activeTab === 'filter' 
                                    ? "bg-slate-200 text-slate-900 shadow-sm" 
                                    : "text-slate-600 hover:bg-slate-100 placeholder:text-slate-400"
                                )}
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2 w-4 h-4"><line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/></svg>
                                Filter
                            </button>
                            <button 
                                onClick={() => setActiveTab(activeTab === 'preview' ? null : 'preview')}
                                className={cn(
                                  "flex items-center px-3 py-1.5 rounded-md text-sm font-medium transition-all duration-200",
                                  activeTab === 'preview' 
                                    ? "bg-slate-200 text-slate-900 shadow-sm" 
                                    : "text-slate-600 hover:bg-slate-100"
                                )}
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mr-2 w-4 h-4"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>
                                Preview
                            </button>
                        </div>

                        {/* Column Selector */}
                        <div className="relative z-20">
                             <ColumnSelector 
                                 allColumns={columns}
                                 visibleColumns={visibleColumns}
                                 onToggleColumn={handleToggleColumn}
                                 onReset={() => setVisibleColumns(columns)}
                             />
                        </div>

                        <button 
                             onClick={() => downloadFiltered({
                                 tableName,
                                 filters,
                                 sqlPreview,
                                 manualQuery: sqlDraft,
                                 uniqueColumnFilter,
                                 selectedColumns: visibleColumns,
                                 fileFormat: fileFormat,
                                 tableId: id
                             })}
                             disabled={isDownloading}
                             className="flex items-center px-4 py-2 bg-white text-gray-700 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors font-medium disabled:opacity-50"
                         >
                             {isDownloading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2 text-green-600" />}
                             Download Excel
                         </button>
                         <button 
                             onClick={deleteSource}
                             className="flex items-center px-4 py-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors font-medium"
                         >
                             <Trash2 className="w-4 h-4 mr-2" />
                             Delete Source
                         </button>
                     </div>
                 )}
             </div>
 
             {/* Popup Card for Filter/Preview */}
             {activeTab && (
               <div className="relative z-10 mb-6">
                   <div className="absolute top-0 right-0 w-full max-w-3xl bg-white border border-slate-200 rounded-xl shadow-xl animate-in fade-in slide-in-from-top-2 duration-200 p-4 z-50">
                   {activeTab === 'filter' && (
                       <FilterBuilder 
                         tableName={tableName}
                         columns={columns}
                         filters={filters}
                         setFilters={(val) => {
                             setFilters(val);
                             setSqlDraft(null);
                         }}
                         sqlPreview={sqlPreview}
                         setSqlPreview={setSqlPreview}
                         onClear={(uniqueCol) => {
                             setFilters([{ join: 'AND', filters: [{ field: '', operator: '=', value: '', join: null }] }]);
                             setUniqueColumnFilter(uniqueCol);
                         }}
                         onApply={(updatedFilters, where, unique) => {
                              setFilters(updatedFilters);
                              setSqlDraft(null);
                              setUniqueColumnFilter(unique);
                              handleApplyFilters();
                              setActiveTab(null);
                         }}
                         uniqueColumnFilter={uniqueColumnFilter}
                         setUniqueColumnFilter={setUniqueColumnFilter}
                       />
                   )}
                   {activeTab === 'preview' && (
                       <SqlPreview 
                         tableName={tableName}
                         selectedColumns={visibleColumns}
                         filters={filters}
                         sqlPreview={sqlPreview}
                         manualQuery={sqlDraft}
                         setManualQuery={setSqlDraft}
                         fileFormat={fileFormat}
                         setFileFormat={setFileFormat}
                         onApply={async (finalFilters: FilterGroup[], query: string | null, unique: string | null) => {
                              setFilters(finalFilters);
                              setUniqueColumnFilter(unique);
                              if (query) setSqlPreview(query);
                              
                              // Small delay to ensure state updates before fetch?
                              // Actually fetch uses state 'filters'. SetState is async.
                              // handleApplyFilters() calls fetchSourceData which uses 'filters' from closure or state?
                              // fetchSourceData is useCallback dependent on 'filters'.
                              // If I call it immediately, it might use OLD filters if not careful.
                              // BUT handleApplyFilters just does 'setCurrentPage(1); fetchSourceData();'
                              // fetchSourceData uses 'filters' from its dependency array.
                              // Wait, if I call fetchSourceData(), it uses the closed-over 'filters' from WHEN IT WAS CREATED.
                              // If I update state, I need to wait for re-render for fetchSourceData to update.
                              
                              // Problem: Calling fetch immediately after setFilters uses old state.
                              // Solution: Use useEffect to trigger fetch when filters change?
                              // OR rely on `useEffect` in SourceDetailsPage?
                              // SourceDetailsPage has `useEffect(() => { if(id) fetchSourceData() }, [id, fetchSourceData])`.
                              // `fetchSourceData` depends on `filters`.
                              // So when `filters` changes -> `fetchSourceData` recreates -> `useEffect` fires.
                              // So I DO NOT need to call `handleApplyFilters` manualy here if the effect handles it?
                              // Let's check the effect:
                              // `useEffect(() => { if (id) fetchSourceData(); }, [id, fetchSourceData]);`
                              // Yes.
                              
                              setActiveTab(null);
                         }}
                         uniqueColumnFilter={uniqueColumnFilter}
                       />
                   )}
                   </div>
             </div>
             )}
 
             <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
                 <div className="overflow-x-auto">
                     <table className="min-w-full divide-y divide-gray-200">
                         <thead className="bg-gray-50">
                             <tr>
                                 {visibleColumns.length > 0 ? visibleColumns.map((col) => (
                                     <th key={col} className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                         {col}
                                     </th>
                                 )) : (
                                     <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Data</th>
                                 )}
                             </tr>
                         </thead>
                         <tbody className="bg-white divide-y divide-gray-200">
                             {loading ? (
                                 <tr>
                                     <td colSpan={visibleColumns.length || 1} className="px-6 py-12 text-center text-sm text-gray-500">
                                          <div className="flex justify-center items-center">
                                             <div className="w-6 h-6 border-2 border-orange-500 border-t-transparent rounded-full animate-spin mr-2"></div>
                                             Loading records...
                                          </div>
                                     </td>
                                 </tr>
                             ) : records.length === 0 ? (
                                 <tr>
                                     <td colSpan={visibleColumns.length || 1} className="px-6 py-8 text-center text-sm text-gray-500">
                                         {isDeleted ? 'Source data is no longer available.' : 'No records found for this source.'}
                                     </td>
                                 </tr>
                             ) : (
                                 records.map((record) => (
                                     <tr key={record.id} className="hover:bg-gray-50 transition-colors">
                                         {visibleColumns.map((col) => (
                                             <td key={`${record.id}-${col}`} className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                                 {record.data[col]?.toString() || '-'}
                                             </td>
                                         ))}
                                     </tr>
                                 ))
                             )}
                         </tbody>
                     </table>
                 </div>

                {/* Pagination Control */}
                {!loading && records.length > 0 && (
                     <Pagination 
                        currentPage={currentPage}
                        totalCount={totalCount}
                        pageSize={pageSize}
                        onPageChange={setCurrentPage}
                        onPageSizeChange={setPageSize}
                        pageSizeOptions={[5, 10, 50, 100]}
                     />
                )}
            </div>
        </div>
    );
}
