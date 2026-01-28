import { useState } from 'react';
import { FilterGroup } from '@/components/types';
import * as XLSX from 'xlsx';

interface UseFilteredDownloadProps {
  tableName: string | null;
  filters: FilterGroup[];
  sqlPreview: string | null;
  manualQuery: string | null;
  uniqueColumnFilter: string | null;
  selectedColumns?: string[];
  fileFormat?: 'csv' | 'xlsx';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data?: any[];
  tableId?: string;
}

export function useFilteredDownload() {
  const [isDownloading, setIsDownloading] = useState(false);

  const downloadFiltered = async ({
    tableName,
    filters,
    sqlPreview,
    manualQuery,
    uniqueColumnFilter,
    selectedColumns = [],
    fileFormat = 'csv',
    data,
    tableId
  }: UseFilteredDownloadProps) => {
    if (!tableName && !data) {
      console.error("No table selected");
      return;
    }
    setIsDownloading(true);
    try {
      if (data) {
          // Client-side Export
          const worksheet = XLSX.utils.json_to_sheet(data);
          const workbook = XLSX.utils.book_new();
          XLSX.utils.book_append_sheet(workbook, worksheet, "Data");
          XLSX.writeFile(workbook, `filtered_${tableName || 'export'}.${fileFormat}`);
      } else {
          // Server-side API Call
          const token = typeof window !== 'undefined' ? localStorage.getItem("access_token") : null;
          
          const validFilters = filters.flatMap(g => g.filters).filter((f) => f.field && f.value);
          const payload = {
            table_name: tableName,
            table_id: tableId,
            selected_columns: selectedColumns,
            filters: validFilters,
            where_clause_override: validFilters.length > 0 ? (manualQuery || sqlPreview) : null,
            unique_column: uniqueColumnFilter,
          };
          
          const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api'; 
          // Fallback ensures apiUrl is likely present
          
          const response = await fetch(
            `${apiUrl}/filtering/download_filtered/?file_format=${fileFormat}`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token || ''}`,
              },
              body: JSON.stringify(payload),
            }
          );
          if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.detail || "Download failed");
          }
          const blob = await response.blob();
          const url = window.URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `filtered_${tableName}.${fileFormat}`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
      }
    } catch (err) {
        console.error("Download error:", err);
    } finally {
      setIsDownloading(false);
    }
  };

  return { isDownloading, downloadFiltered };
}
