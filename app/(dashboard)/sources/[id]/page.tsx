"use client";

import { useEffect, useState, use } from "react";
import { supabase } from "@/utils/supabase/client";
import { Trash2 } from "lucide-react";



type JsonValue = string | number | boolean | null | { [key: string]: JsonValue } | JsonValue[];

interface SourceRecord {
    id: string;
    table_id: string;
    data: Record<string, JsonValue>;
}

export default function SourceDetailsPage({ params }: { params: Promise<{ id: string }> }) {
    const { id } = use(params);
    const [records, setRecords] = useState<SourceRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [tableName, setTableName] = useState<string>("");

    useEffect(() => {
        const fetchSourceData = async () => {
            setLoading(true);
            
            // Fetch table details
            const { data: tableData } = await supabase
                .from('tables_registry')
                .select('display_name, name')
                .eq('id', id)
                .single();
            
            if (tableData) {
                setTableName(tableData.display_name || tableData.name);
            }

            // Fetch records
            const { data, error } = await supabase
                .from('source_records')
                .select('*')
                .eq('table_id', id)
                .limit(100); // Limit for performance

            if (data) {
                setRecords(data as SourceRecord[]);
            }
            setLoading(false);
        };

        if (id) {
            fetchSourceData();
        }
    }, [id]);

    const columns = records.length > 0 && records[0].data ? Object.keys(records[0].data) : [];

    const deleteSource = async () => {
        if (!confirm(`Are you sure you want to delete "${tableName}"? This action cannot be undone.`)) return;
        
        try {
            const res = await fetch(`/api/sources/${id}`, { method: 'DELETE' });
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
        <div className="p-8">
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-2xl font-bold text-gray-900">
                    Source: {tableName || 'Loading...'}
                </h1>
                <button 
                    onClick={deleteSource}
                    className="flex items-center px-4 py-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors font-medium"
                >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Delete Source
                </button>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                            <tr>
                                {columns.map((col) => (
                                    <th key={col} className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        {col}
                                    </th>
                                ))}
                                {columns.length === 0 && !loading && (
                                     <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                        Data
                                    </th>
                                )}
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                            {loading ? (
                                <tr>
                                    <td colSpan={columns.length || 1} className="px-6 py-4 text-center text-sm text-gray-500">
                                        Loading records...
                                    </td>
                                </tr>
                            ) : records.length === 0 ? (
                                <tr>
                                    <td colSpan={columns.length || 1} className="px-6 py-4 text-center text-sm text-gray-500">
                                        No records found for this source.
                                    </td>
                                </tr>
                            ) : (
                                records.map((record) => (
                                    <tr key={record.id}>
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
            </div>
        </div>
    );
}
