"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Check, Columns } from "lucide-react";
import { cn } from "@/lib/utils";

interface ColumnSelectorProps {
  allColumns: string[];
  visibleColumns: string[];
  onToggleColumn: (column: string) => void;
  onReset?: () => void;
}

export function ColumnSelector({
  allColumns,
  visibleColumns,
  onToggleColumn,
  onReset,
}: ColumnSelectorProps) {
  const [open, setOpen] = useState(false);

  // If no columns are provided, don't render anything useful or render disabled state
  if (!allColumns || allColumns.length === 0) {
      return (
        <Button variant="outline" disabled className="w-[180px] justify-start text-left font-normal text-muted-foreground">
             <Columns className="mr-2 h-4 w-4" />
             No columns
        </Button>
      );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className={cn(
            "flex items-center px-4 py-2 rounded-lg text-sm font-medium transition-colors border",
             open ? "bg-slate-200 text-slate-900 border-slate-300" : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200"
          )}
        >
          <Columns className="mr-2 h-4 w-4" />
          View Columns
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[600px] p-6 bg-white" align="end">
        <h4 className="font-semibold text-lg mb-4 text-slate-900">Toggle Visible Columns</h4>
        <div className="grid grid-cols-3 gap-4">
             {allColumns.map((col) => (
                <label 
                    key={col} 
                    className="flex items-center space-x-3 cursor-pointer group"
                >
                    <div 
                        className={cn(
                            "w-5 h-5 rounded border flex items-center justify-center transition-colors",
                            visibleColumns.includes(col) 
                                ? "bg-slate-900 border-slate-900 text-white" 
                                : "border-slate-300 bg-white group-hover:border-slate-400"
                        )}
                        onClick={(e) => {
                            e.preventDefault();
                            onToggleColumn(col);
                        }}
                    >
                        {visibleColumns.includes(col) && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
                    </div>
                    <span className="text-sm text-slate-700 select-none group-hover:text-slate-900">{col}</span>
                </label>
             ))}
        </div>
        {onReset && (
            <div className="mt-6 pt-4 border-t border-slate-100 flex justify-end">
                <Button variant="ghost" size="sm" onClick={onReset} className="text-slate-500 hover:text-slate-900">
                    Reset to Default
                </Button>
            </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
