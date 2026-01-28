'use client';

import { useEffect, useState, useMemo } from 'react';
import { supabase } from '@/utils/supabase/client';
import { 
  AlertTriangle, 
  Download, 
  Plus,
  Loader2
} from 'lucide-react';
import { useFilteredDownload } from "@/hooks/useFilteredDownload";
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import Pagination from '@/components/Pagination';
import { FilterBuilder } from '@/components/FilterBuilder';
import { SqlPreview } from '@/components/SqlPreview';
import { ColumnSelector } from '@/components/ColumnSelector';
import type { FilterGroup, FilterCondition } from '@/components/types';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Types for our consolidated view
interface SourceTable {
  id: string;
  name: string;
  display_name: string | null;
}

interface MasterRecord {
  id: string; 
  original_ids: string[];
  name: string;
  email: string;
  phone: string;
  sources: SourceTable[]; 
  confidence: 'High' | 'Medium' | 'Low';
  lastUpdated: string;
  isMultiSource: boolean;
  conflict: boolean;
}

type RawRecord = {
  id: string;
  table_id: string;
  created_at: string;
  data: {
    name?: string;
    email?: string;
    phone?: string;
    [key: string]: unknown;
  };
};

type FilterType = 'all' | 'multi' | 'conflict' | 'unique_email' | 'unique_phone';


export default function MasterPage() {
  const { isDownloading, downloadFiltered } = useFilteredDownload();
  const [data, setData] = useState<MasterRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>('all');
  
  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Advanced Filtering State
  const [filters, setFilters] = useState<FilterGroup[]>([{ join: 'AND', filters: [{ field: '', operator: '=', value: '', join: null }] }]);
  const [sqlPreview, setSqlPreview] = useState('');
  const [uniqueColumnFilter, setUniqueColumnFilter] = useState<string | null>(null);
  const [fileFormat, setFileFormat] = useState<'csv' | 'xlsx'>('csv');
  const [activeTab, setActiveTab] = useState<'filter' | 'preview' | null>(null);
  const [sqlDraft, setSqlDraft] = useState<string | null>(null);


  
  // Available columns for the filter builder
  const filterColumns = ['name', 'email', 'phone', 'confidence', 'isMultiSource', 'lastUpdated', 'sources'];
  const [visibleColumns, setVisibleColumns] = useState<string[]>(filterColumns);

  const handleApplyAdvancedFilters = (
    appliedFilters: FilterGroup[], 
    whereClause: string | null,
    uniqueColumn: string | null
  ) => {
      setFilters(appliedFilters);
      setUniqueColumnFilter(uniqueColumn);
      setActiveTab(null);
  };

  useEffect(() => {
    async function init() {
      setLoading(true);

      // 1. Fetch Table Registry (to map IDs to Names)
      const { data: tablesData } = await supabase
        .from('tables_registry')
        .select('id, name, display_name');
      
      const tablesMap: Record<string, SourceTable> = {};
      tablesData?.forEach(t => {
        tablesMap[t.id] = t;
      });

      // 2. Fetch Raw Records from Source Records (so we see duplicates across tables)
      const { data: rawRecords } = await supabase
        .from('source_records')
        .select('*');

      if (rawRecords) {
        processRecords(rawRecords as unknown as RawRecord[], tablesMap);
      }
      setLoading(false);
    }

    // Helper to find a value case-insensitively
    const findValue = (obj: Record<string, unknown> | null, keys: string[]) => {
      if (!obj) return null;
      for (const k of Object.keys(obj)) {
        if (keys.includes(k.toLowerCase())) return obj[k];
      }
      return null;
    };

    const processRecords = (raw: RawRecord[], tableMap: Record<string, SourceTable>) => {
      const grouped: Record<string, RawRecord[]> = {};
  
      raw.forEach(row => {
        //Robust key extraction
        const emailVal = findValue(row.data, ['email', 'e-mail', 'email address', 'mail']);
        const phoneVal = findValue(row.data, ['phone', 'mobile', 'cell', 'telephone', 'phone number']);
        
        const email = typeof emailVal === 'string' ? emailVal.toLowerCase().trim() : '';
        const phone = typeof phoneVal === 'string' ? phoneVal.replace(/\D/g, '') : '';

        // Grouping Key Priority: Email > Phone > ID
        const key = email || phone || `unknown_${row.id}`;
        
        if (!grouped[key]) grouped[key] = [];
        grouped[key].push(row);
      });
  
      const masterRecords: MasterRecord[] = Object.values(grouped).map((group) => {
        const sourcesUsed = new Set<string>();
        const sourceObjects: SourceTable[] = [];
        
        // Accumulators
        let bestName = '';
        let bestEmail = '';
        let bestPhone = '';
        let latestDate = new Date(0);
  
        group.forEach(item => {
          // Track Sources
          if (item.table_id && !sourcesUsed.has(item.table_id)) {
            sourcesUsed.add(item.table_id);
            const tbl = tableMap[item.table_id];
            if (tbl) {
                sourceObjects.push(tbl);
            } else {
                sourceObjects.push({ id: item.table_id, name: 'Unknown', display_name: '?' });
            }
          }
  
          // Extract Data safely
          let nameVal = findValue(item.data, ['name', 'full name', 'fullname']);
          
          // If no direct full name, try to construct from parts
          if (!nameVal || typeof nameVal !== 'string' || nameVal.trim() === '') {
              const fName = findValue(item.data, ['first name', 'firstname', 'fname', 'given name']);
              const lName = findValue(item.data, ['last name', 'lastname', 'lname', 'surname', 'family name']);
              
              if (typeof fName === 'string' || typeof lName === 'string') {
                  const f = typeof fName === 'string' ? fName.trim() : '';
                  const l = typeof lName === 'string' ? lName.trim() : '';
                  if (f || l) {
                      nameVal = `${f} ${l}`.trim();
                  }
              }
          }

          const emailVal = findValue(item.data, ['email', 'e-mail', 'email address', 'mail']);
          const phoneVal = findValue(item.data, ['phone', 'mobile', 'cell', 'telephone']);

          const n = typeof nameVal === 'string' ? nameVal.trim() : '';
          const e = typeof emailVal === 'string' ? emailVal.trim() : '';
          const p = typeof phoneVal === 'string' ? phoneVal.trim() : '';

          // Merge Strategy: Longest non-empty string wins
          if (n.length > bestName.length) bestName = n;
          if (e.length > bestEmail.length) bestEmail = e;
          if (p.length > bestPhone.length) bestPhone = p;
  
          // Timestamp
          const itemDate = new Date(item.created_at);
          if (itemDate > latestDate) latestDate = itemDate;
        });
  
        // Aggregation Stats
        const isMultiSource = sourcesUsed.size > 1;
        
        // Confidence Logic
        let confidence: 'High' | 'Medium' | 'Low' = 'Low';
        if (isMultiSource && bestName && bestEmail) confidence = 'High';
        else if ((bestName && bestEmail) || isMultiSource) confidence = 'Medium';
        
        // ID Generation
        const masterId = `mst_${Math.abs(hashCode(bestEmail || bestName || 'unknown')).toString().substring(0, 5)}`;
  
        return {
          id: masterId,
          original_ids: group.map(g => g.id),
          name: bestName || 'Unknown Name',
          email: bestEmail || '--',
          phone: bestPhone || '--',
          sources: sourceObjects,
          confidence,
          lastUpdated: timeAgo(latestDate),
          isMultiSource,
          conflict: false
        };
      });
  
      // Sort by latest updated
      masterRecords.sort((a, b) => (a.lastUpdated < b.lastUpdated ? -1 : 1)); 
      
      setData(masterRecords);
    };

    init();
  }, []);
  const filteredRecords = useMemo(() => {
    // Helper: Evaluate a single condition
    const evaluateCondition = (record: MasterRecord, filter: FilterCondition): boolean => {
      if (!filter.field || !filter.value) return true;
      
      const val = record[filter.field as keyof MasterRecord];
      const fieldStr = val !== undefined && val !== null ? String(val).toLowerCase() : '';
      const filterVal = filter.value.toLowerCase();

      switch (filter.operator) {
          case '=': return fieldStr === filterVal;
          case '!=': return fieldStr !== filterVal;
          case '>': return fieldStr > filterVal;
          case '<': return fieldStr < filterVal;
          case '>=': return fieldStr >= filterVal;
          case '<=': return fieldStr <= filterVal;
          case 'LIKE': // Fallthrough to contains
          case 'ILIKE': return fieldStr.includes(filterVal);
          default: return true;
      }
    };

    // Helper: Check if record matches all filter groups
    const matchesFilters = (record: MasterRecord) => {
        const evaluateGroup = (group: FilterGroup) => {
             if (group.filters.length === 0) return true;
             
             let finalRes = false;
             let chunkRes = true;
             
             group.filters.forEach((filter, idx) => {
                 const res = evaluateCondition(record, filter);
                 if (idx === 0) {
                     chunkRes = res;
                 } else {
                     if (filter.join === 'OR') {
                         finalRes = finalRes || chunkRes;
                         chunkRes = res;
                     } else {
                         chunkRes = chunkRes && res;
                     }
                 }
             });
             return finalRes || chunkRes;
        };

        if (filters.length === 0) return true;

        let finalRes = false;
        let chunkRes = true;

        filters.forEach((group, idx) => {
             const res = evaluateGroup(group);
             if (idx === 0) {
                 chunkRes = res;
             } else {
                 if (group.join === 'OR') {
                     finalRes = finalRes || chunkRes;
                     chunkRes = res;
                 } else {
                     chunkRes = chunkRes && res;
                 }
             }
        });
        return finalRes || chunkRes;
    };

    let res = data;

    // 1. Basic Quick Filters
    switch (filter) {
      case 'multi': res = res.filter(r => r.isMultiSource); break;
      case 'unique_email': res = res.filter(r => r.email !== '--'); break;
    }

    // 2. Advanced Filters
    res = res.filter(r => matchesFilters(r));

    // 3. Unique Column Distinct Filter
    if (uniqueColumnFilter) {
        const seen = new Set();
        res = res.filter(r => {
            const val = r[uniqueColumnFilter as keyof MasterRecord];
            if (seen.has(val)) return false;
            seen.add(val);
            return true;
        });
    }

    return res;
  }, [data, filter, filters, uniqueColumnFilter]);

  // Client-Side Pagination Logic
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRecords.slice(start, start + pageSize);
  }, [filteredRecords, currentPage, pageSize]);

  // Handler for filter changes
  const handleFilterChange = (newFilter: FilterType) => {
    setFilter(newFilter);
    setCurrentPage(1); // Reset page on filter change
  };

  return (
    <div className="p-8 space-y-8 pb-24">
      {/* Header */}
      <div>
        <div className="flex items-center text-sm text-gray-500 mb-1">
          Dashboard <span className="mx-2">›</span> Master Records
        </div>
        <h1 className="text-3xl font-bold text-slate-900">Master Records</h1>
        <p className="text-gray-500 mt-1">Consolidated records derived from multiple data sources.</p>
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
        <div className="flex items-center space-x-2 overflow-x-auto pb-2 sm:pb-0 w-full sm:w-auto no-scrollbar">
          <FilterButton label="All Records" active={filter === 'all'} onClick={() => handleFilterChange('all')} />
          <FilterButton label="Multi-Source Only" active={filter === 'multi'} onClick={() => handleFilterChange('multi')} />
          <FilterButton label="Unique Email" active={filter === 'unique_email'} onClick={() => handleFilterChange('unique_email')} />
          {/* Add more filters as needed */}
        </div>

        <div className="flex items-center space-x-2 w-full sm:w-auto relative">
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

           <div className="relative">
             <ColumnSelector 
                allColumns={filterColumns}
                visibleColumns={visibleColumns}
                onToggleColumn={(col) => {
                    setVisibleColumns(prev => 
                        prev.includes(col) ? prev.filter(c => c !== col) : [...prev, col]
                    );
                }}
                onReset={() => setVisibleColumns(filterColumns)}
             />
           </div>

           {/* Popup Card */}
           {activeTab && (
             <div className="absolute top-full left-0 mt-2 z-50 w-[600px] bg-white border border-slate-200 rounded-xl shadow-lg animate-in fade-in zoom-in-95 duration-200 p-4">
               {activeTab === 'filter' && (
                  <FilterBuilder 
                    tableName="master_records"
                    columns={filterColumns}
                    filters={filters}
                    setFilters={(val) => {
                        setFilters(val);
                        setSqlDraft(null);
                    }}
                    sqlPreview={sqlPreview}
                    setSqlPreview={setSqlPreview}
                    onClear={(uniqueCol) => setUniqueColumnFilter(uniqueCol)}
                    onApply={(f, w, u) => {
                        setSqlDraft(null);
                        handleApplyAdvancedFilters(f, w, u);
                    }}
                    uniqueColumnFilter={uniqueColumnFilter}
                    setUniqueColumnFilter={setUniqueColumnFilter}
                  />
               )}
               {activeTab === 'preview' && (
                  <SqlPreview 
                    tableName="master_records"
                    selectedColumns={filterColumns}
                    filters={filters}
                    sqlPreview={sqlPreview}
                    manualQuery={sqlDraft}
                    setManualQuery={setSqlDraft}
                    fileFormat={fileFormat}
                    setFileFormat={setFileFormat}
                    onApply={async (newGroups: FilterGroup[], w: string | null, u: string | null) => {
                        handleApplyAdvancedFilters(newGroups, w, u);
                    }}
                    uniqueColumnFilter={uniqueColumnFilter}
                    data={filteredRecords}
                  />
               )}
             </div>
           )}
        </div>
        
        <div className="flex items-center space-x-3 w-full sm:w-auto">
           {/* <button className="flex items-center justify-center px-4 py-2 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 text-sm font-medium transition-colors w-full sm:w-auto">
            <Plus className="w-4 h-4 mr-2" />
            Add Filter
          </button> */}
          <button 
            onClick={() => downloadFiltered({
                 tableName: 'master_records',
                 filters,
                 sqlPreview,
                 manualQuery: sqlDraft,
                 uniqueColumnFilter,
                 selectedColumns: visibleColumns,
                 fileFormat: fileFormat,
                 data: filteredRecords
             })}
            disabled={isDownloading}
            className="flex items-center justify-center px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 text-sm font-medium transition-colors shadow-sm w-full sm:w-auto disabled:opacity-50"
          >
            {isDownloading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Download className="w-4 h-4 mr-2" />}
            Export
          </button>
        </div>
      </div>

      {/* Advanced Filter Section */}


      {/* Table Card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-100">
            <thead>
              <tr className="bg-slate-50/50">
                <th className="px-6 py-4 text-left text-xs font-semibold text-orange-600 uppercase tracking-wider">Master ID</th>
                {visibleColumns.includes('name') && <th className="px-6 py-4 text-left text-xs font-semibold text-orange-600 uppercase tracking-wider">Name (Inferred)</th>}
                {visibleColumns.includes('email') && <th className="px-6 py-4 text-left text-xs font-semibold text-orange-600 uppercase tracking-wider">Email Address</th>}
                {visibleColumns.includes('phone') && <th className="px-6 py-4 text-left text-xs font-semibold text-orange-600 uppercase tracking-wider">Phone</th>}
                {visibleColumns.includes('sources') && <th className="px-6 py-4 text-left text-xs font-semibold text-orange-600 uppercase tracking-wider">Sources</th>}
                {visibleColumns.includes('confidence') && <th className="px-6 py-4 text-left text-xs font-semibold text-orange-600 uppercase tracking-wider">Confidence</th>}
                {visibleColumns.includes('lastUpdated') && <th className="px-6 py-4 text-left text-xs font-semibold text-orange-600 uppercase tracking-wider">Last Updated</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                    <div className="flex justify-center items-center">
                       <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-600 mr-2"></div>
                       Loading Records...
                    </div>
                  </td>
                </tr>
              ) : filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                    No records found matching your filters.
                  </td>
                </tr>
              ) : (
                paginatedRecords.map((record) => (
                  <tr 
                    key={record.id} 
                    className={cn(
                      "hover:bg-slate-50 transition-colors group",
                      record.isMultiSource && "bg-orange-50/30"
                    )}
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                       <span className="inline-flex items-center px-2.5 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-600 font-mono">
                         {record.id}
                       </span>
                    </td>
                    {visibleColumns.includes('name') && (
                        <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                            <div className="h-8 w-8 rounded bg-linear-to-br from-orange-100 to-orange-200 flex items-center justify-center text-orange-700 font-bold text-xs mr-3">
                                {record.name.charAt(0)}
                            </div>
                            <span className="text-sm font-medium text-slate-900 group-hover:text-orange-700 transition-colors">
                            {record.name}
                            </span>
                        </div>
                        </td>
                    )}
                    {visibleColumns.includes('email') && (
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">
                        {record.email}
                        {record.conflict && (
                            <div className="mt-1 flex items-center text-xs text-red-500">
                            <AlertTriangle className="w-3 h-3 mr-1" /> Conflict
                            </div>
                        )}
                        </td>
                    )}
                    {visibleColumns.includes('phone') && (
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">
                        {record.phone}
                        </td>
                    )}
                    {visibleColumns.includes('sources') && (
                        <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex -space-x-2 overflow-hidden">
                            {record.sources.map((src) => (
                            <div 
                                key={`${record.id}-${src.id}`}
                                className="inline-flex items-center justify-center w-6 h-6 rounded-full ring-2 ring-white bg-slate-200 text-[10px] font-bold text-slate-600"
                                title={src.display_name || src.name}
                            >
                                {(src.display_name || src.name).charAt(0).toUpperCase()}
                            </div>
                            ))}
                            {record.sources.length === 0 && (
                                <span className="text-xs text-gray-400">N/A</span>
                            )}
                        </div>
                        </td>
                    )}
                    {visibleColumns.includes('confidence') && (
                        <td className="px-6 py-4 whitespace-nowrap">
                        <ConfidenceBadge level={record.confidence} />
                        </td>
                    )}
                    {visibleColumns.includes('lastUpdated') && (
                        <td className="px-6 py-4 whitespace-nowrap text-xs text-slate-400">
                        {record.lastUpdated}
                        </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        
        {/* Pagination Footer */}
        {!loading && filteredRecords.length > 0 && (
            <Pagination 
                currentPage={currentPage}
                totalCount={filteredRecords.length}
                pageSize={pageSize}
                onPageChange={setCurrentPage}
                onPageSizeChange={setPageSize}
            />
        )}
      </div>
    </div>
  );
}

// -- Components & Helpers --

function FilterButton({ label, active, onClick }: { label: string, active: boolean, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 border",
        active 
          ? "bg-orange-50 border-orange-200 text-orange-700 shadow-sm" 
          : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300"
      )}
    >
      {label}
    </button>
  );
}

function ConfidenceBadge({ level }: { level: 'High' | 'Medium' | 'Low' }) {
  const styles = {
    High: "bg-green-50 text-green-700 border-green-200",
    Medium: "bg-yellow-50 text-yellow-700 border-yellow-200",
    Low: "bg-red-50 text-red-700 border-red-200",
  };

  return (
    <span className={cn("inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border", styles[level])}>
      <span className={cn("w-1.5 h-1.5 rounded-full mr-1.5", 
        level === 'High' ? 'bg-green-500' : level === 'Medium' ? 'bg-yellow-500' : 'bg-red-500'
      )}></span>
      {level}
    </span>
  );
}

// Utilities

function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return hash;
}

function timeAgo(date: Date): string {
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
