"use client";

import React, { useState } from "react";
import { useFilteredDownload } from "@/hooks/useFilteredDownload";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Download, Loader2, AlertTriangle } from "lucide-react";
import { FilterGroup } from "./types";
import { parseSqlToFilters } from "@/utils/sqlParser";

// Helper
const toast = {
    error: (msg: string) => console.error(msg),
    success: (msg: string) => console.log(msg)
};

export function SqlPreview({
  tableName,
  selectedColumns,
  filters,
  sqlPreview,
  manualQuery,
  setManualQuery,
  fileFormat,
  setFileFormat,
  onApply,
  uniqueColumnFilter,
  data, // Add this
}: {
  tableName: string | null;
  selectedColumns: string[];
  filters: FilterGroup[];
  sqlPreview: string;
  manualQuery: string | null;
  setManualQuery: (val: string | null) => void;
  fileFormat: "csv" | "xlsx";
  setFileFormat: (val: "csv" | "xlsx") => void;
  onApply: (
    filters: FilterGroup[],
    whereClause: string | null,
    uniqueColumn: string | null
  ) => Promise<void>;
  uniqueColumnFilter: string | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data?: any[];
}) {
  const { isDownloading, downloadFiltered } = useFilteredDownload();
  const [error, setError] = useState<string | null>(null);

  const handleDownload = async () => {
      await downloadFiltered({
          tableName,
          filters,
          sqlPreview,
          manualQuery,
          uniqueColumnFilter,
          selectedColumns: selectedColumns || [],
          fileFormat,
          data
      });
  };

  return (
    <div className="space-y-4">
      <Textarea
        value={manualQuery ?? sqlPreview}
        onChange={(e) => {
          setManualQuery(e.target.value);
          if (error) setError(null);
        }}
        className={`min-h-[100px] font-mono text-sm ${error ? "border-red-500 focus-visible:ring-red-500" : ""}`}
        placeholder="Enter SQL WHERE clause (e.g. name = 'John' AND age > 20)"
      />
      {error && (
        <div className="flex items-center text-sm text-red-600 bg-red-50 px-3 py-2 rounded-md border border-red-200 animate-in fade-in slide-in-from-top-1">
           <AlertTriangle className="h-4 w-4 mr-2 shrink-0" />
           {error}
        </div>
      )}
      <div className="flex flex-wrap gap-2 items-center">
        <div className="w-24">
            <Select
            value={fileFormat}
            onValueChange={(val) => setFileFormat(val as "csv" | "xlsx")}
            >
            <SelectTrigger>
                <SelectValue placeholder="Format" />
            </SelectTrigger>
            <SelectContent>
                <SelectItem value="csv">CSV</SelectItem>
                <SelectItem value="xlsx">Excel</SelectItem>
            </SelectContent>
            </Select>
        </div>
        <Button
          variant="outline"
          onClick={async () => {
             let finalFilters = filters;
             let queryToApply = sqlPreview;
             
             if (manualQuery !== null) {
                 queryToApply = manualQuery;
                 try {
                     finalFilters = parseSqlToFilters(manualQuery);
                     setError(null);
                     toast.success("Query parsed successfully");
                 } catch (err: unknown) {
                    const errorMessage = (err as Error).message || "Invalid SQL syntax";
                    setError(errorMessage);
                    return; 
                 }
             }
             
             await onApply(finalFilters, queryToApply, uniqueColumnFilter);
          }}
        >
          Apply Filter
        </Button>
        <Button onClick={handleDownload} disabled={isDownloading}>
          {isDownloading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
          Download
        </Button>
      </div>
    </div>
  );
}
