"use client";

import React, { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Download } from "lucide-react";
import { FilterCondition } from "./types";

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
  setSqlPreview,
  isManualEdit,
  fileFormat,
  setFileFormat,
  onApply,
  uniqueColumnFilter,
}: {
  tableName: string | null;
  selectedColumns: string[];
  filters: FilterCondition[];
  sqlPreview: string;
  setSqlPreview: (val: string) => void;
  isManualEdit: boolean;
  fileFormat: "csv" | "xlsx";
  setFileFormat: (val: "csv" | "xlsx") => void;
  onApply: (
    filters: FilterCondition[],
    whereClause: string | null,
    uniqueColumn: string | null
  ) => Promise<void>;
  uniqueColumnFilter: string | null;
}) {
  const [manualQuery, setManualQuery] = useState(sqlPreview);

  useEffect(() => {
    setManualQuery(sqlPreview);
  }, [sqlPreview]);

  const handleDownload = async () => {
    if (!tableName) {
      toast.error("No table selected");
      return;
    }
    try {
      const token = localStorage.getItem("access_token");
      // Need backend support for this, keeping code structure
      /*
      if (!token) {
        toast.error("Not authenticated");
        return;
      }
      */
      const validFilters = filters.filter((f) => f.field && f.value);
      const payload = {
        table_name: tableName,
        selected_columns: selectedColumns,
        filters: validFilters,
        where_clause_override: validFilters.length > 0 ? sqlPreview : null,
        unique_column: uniqueColumnFilter,
      };
      console.log("Download Payload (unique_column: " + uniqueColumnFilter + "):", payload);
      
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || ''; 
      if (!apiUrl) {
         toast.error("API URL not configured for download");
         return;
      }

      const response = await fetch(
        `${apiUrl}/filtering/download_filtered/?file_format=${fileFormat}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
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
      window.URL.revokeObjectURL(url);
      toast.success("Download successful");
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : "Unknown error";
      console.error("Download error:", err);
      toast.error("Download failed: " + errorMessage);
    }
  };

  return (
    <div className="space-y-4">
      <Textarea
        value={manualQuery}
        onChange={(e) => {
          setManualQuery(e.target.value);
          setSqlPreview(e.target.value);
        }}
        className="min-h-[100px] font-mono text-sm"
        placeholder="Enter SQL WHERE clause or view generated query"
      />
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
            const validFilters = filters.filter((f) => f.field && f.value);
            try {
              await onApply(
                validFilters,
                validFilters.length > 0 ? sqlPreview : null,
                uniqueColumnFilter
              );
              console.log("SQL Query for Apply:", sqlPreview);
            } catch (err: unknown) {
              const errorMessage = err instanceof Error ? err.message : "Unknown error";
              console.error("Apply error:", err);
              toast.error("Apply failed: " + errorMessage);
            }
          }}
        >
          Apply Filter
        </Button>
        <Button onClick={handleDownload}>
          <Download className="mr-2 h-4 w-4" />
          Download
        </Button>
      </div>
    </div>
  );
}
