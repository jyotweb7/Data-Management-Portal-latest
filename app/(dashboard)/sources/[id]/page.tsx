"use client";

import { useEffect, useState, use } from "react";
import { supabase } from "@/utils/supabase/client";
import { Trash2, Download } from "lucide-react";
import { useAuth } from "@/context/AuthContext";



type JsonValue = string | number | boolean | null | { [key: string]: JsonValue } | JsonValue[];

interface SourceRecord {
    id: string;
    table_id: string;
    data: Record<string, JsonValue>;
}

import Pagination from "@/components/Pagination";

// ... existing imports

export default function SourceDetailsPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);
    const { user, session } = useAuth();
    const [records, setRecords] = useState<SourceRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [tableName, setTableName] = useState<string>("");
    const [isDeleted, setIsDeleted] = useState(false);
    
    // Pagination State
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalCount, setTotalCount] = useState(0);

    const [columns, setColumns] = useState<string[]>([]);

    useEffect(() => {
        const fetchSourceData = async () => {
            setLoading(true);
            
            // Fetch table details (only once ideally, but kept here for simplicity/sync)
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

            // Fetch records with pagination
            const { data, count } = await supabase
                .from('source_records')
                .select('*', { count: 'exact' })
                .eq('table_id', id)
                .range(start, end);

            if (data) {
                setRecords(data as SourceRecord[]);
                setTotalCount(count || 0);
                
                // Update columns if we have data, otherwise keep existing or empty
                if (data.length > 0 && data[0].data) {
                    setColumns(Object.keys(data[0].data));
                }
            }
            setLoading(false);
        };

        if (id) {
            fetchSourceData();
        }
    }, [id, currentPage, pageSize]); // Add dependencies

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
                    <div className="flex gap-3">
                         <a 
                            href={`/api/sources/${id}/download`}
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="flex items-center px-4 py-2 bg-white text-gray-700 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors font-medium"
                        >
                            <Download className="w-4 h-4 mr-2 text-green-600" />
                            Download Excel
                        </a>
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

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden flex flex-col">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                {columns.length > 0 ? columns.map((col) => (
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
                                    <td colSpan={columns.length || 1} className="px-6 py-12 text-center text-sm text-gray-500">
                                         <div className="flex justify-center items-center">
                                            <div className="w-6 h-6 border-2 border-orange-500 border-t-transparent rounded-full animate-spin mr-2"></div>
                                            Loading records...
                                        </div>
                                    </td>
                                </tr>
                            ) : records.length === 0 ? (
                                <tr>
                                    <td colSpan={columns.length || 1} className="px-6 py-8 text-center text-sm text-gray-500">
                                        {isDeleted ? 'Source data is no longer available.' : 'No records found for this source.'}
                                    </td>
                                </tr>
                            ) : (
                                records.map((record) => (
                                    <tr key={record.id} className="hover:bg-gray-50 transition-colors">
                                        {columns.map((col) => (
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
