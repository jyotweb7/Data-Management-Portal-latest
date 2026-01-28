"use client";

import React, { useState, useCallback, useEffect } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, Trash2 } from "lucide-react";
import { Card } from "@/components/ui/card";
import { FilterCondition, FilterGroup } from "@/components/types";

// Helper for toast since we might not have sonner
const toast = {
    error: (msg: string) => console.error(msg), // Fallback
    success: (msg: string) => console.log(msg)
};

export function FilterBuilder({
  tableName,
  columns,
  filters,
  setFilters,
  sqlPreview,
  setSqlPreview,
  onClear,
  onApply,
  uniqueColumnFilter,
  setUniqueColumnFilter,
}: {
  tableName: string | null;
  columns: string[];
  filters: FilterGroup[];
  setFilters: React.Dispatch<React.SetStateAction<FilterGroup[]>>;
  sqlPreview: string;
  setSqlPreview: (val: string) => void;
  onClear: (uniqueColumn: string | null) => void;
  onApply: (
    filters: FilterGroup[],
    whereClause: string | null,
    uniqueColumn: string | null
  ) => void;
  uniqueColumnFilter: string | null;
  setUniqueColumnFilter: React.Dispatch<React.SetStateAction<string | null>>;
}) {
  const operators = ["=", "!=", "<", ">", "<=", ">=", "LIKE", "ILIKE", "IN"];
  const dropdownFields = [
    "city",
    "source",
    "state",
    "location",
    "country",
    "address",
    "area",
  ];

  const [dynamicOptions, setDynamicOptions] = useState<Record<string, string[]>>({});

  const handleAddGroup = () => {
    if (columns.length === 0) return;
    setFilters([
      ...filters,
      {
        join: "AND",
        filters: [
          {
            field: "",
            operator: "=",
            value: "",
            join: null,
          },
        ],
      },
    ]);
  };

  const handleAddToGroup = (groupIdx: number) => {
    const updated = [...filters];
    updated[groupIdx].filters.push({
      field: "",
      operator: "=",
      value: "",
      join: "AND",
    });
    setFilters(updated);
  };

  const handleRemoveFilter = (groupIdx: number, index: number) => {
    const updated = [...filters];
    updated[groupIdx].filters.splice(index, 1);
    if (updated[groupIdx].filters.length === 0) {
      updated.splice(groupIdx, 1);
    }
    setFilters(updated);
    setDynamicOptions((prev) => {
      const newOptions = { ...prev };
      delete newOptions[`${groupIdx}-${index}`];
      return newOptions;
    });
  };

  const handleFilterChange = (
    groupIdx: number,
    index: number,
    key: keyof FilterCondition,
    value: string
  ) => {
    if (key === "value" && value === "__empty__") {
      value = "";
    }
    const updated = [...filters];
    updated[groupIdx].filters[index] = {
      ...updated[groupIdx].filters[index],
      [key]: value,
    };
    setFilters(updated);

    if (key === "field" && tableName && dropdownFields.includes(value)) {
      const token = typeof window !== "undefined" ? localStorage.getItem("access_token") : null;
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api'; 
      
      fetch(
        `${apiUrl}/dropdown/filters/unique_values/?table_name=${tableName}&column_name=${value}`,
        {
          headers: token
            ? {
                Authorization: `Bearer ${token}`,
              }
            : {},
        }
      )
        .then((res) => res.json())
        .then((data) => {
          if (!Array.isArray(data)) throw new Error("Invalid response format");
          setDynamicOptions((prev) => ({
            ...prev,
            [`${groupIdx}-${index}`]: data || [],
          }));
        })
        .catch((err: unknown) => {
          console.error(err);
          toast.error("Failed to fetch options");
        });
    } else if (key === "field" && !dropdownFields.includes(value)) {
      setDynamicOptions((prev) => {
        const newOptions = { ...prev };
        delete newOptions[`${groupIdx}-${index}`];
        return newOptions;
      });
    }
  };

  const handleToggleFilterJoin = (groupIdx: number, index: number) => {
    const updated = [...filters];
    const current = updated[groupIdx].filters[index].join;
    updated[groupIdx].filters[index].join = current === "OR" ? "AND" : "OR";
    setFilters(updated);
  };

  const handleToggleGroupJoin = (groupIdx: number) => {
    const updated = [...filters];
    updated[groupIdx].join = updated[groupIdx].join === "OR" ? "AND" : "OR";
    setFilters(updated);
  };

  const buildWhereClause = useCallback(() => {
    const clauses = filters.map((group, groupIdx) => {
      const clauseParts = group.filters
        .filter((f) => f.field && f.value)
        .map((f, i) => {
          const part = `"${f.field}" ${f.operator} '${f.value}'`;
          return i === 0 ? part : `${f.join ?? "AND"} ${part}`;
        });
      return groupIdx === 0
        ? clauseParts.length > 1
          ? `(${clauseParts.join(" ")})`
          : clauseParts[0] || ""
        : `${group.join} (${clauseParts.join(" ")})`;
    });
    return clauses.filter(Boolean).join(" ");
  }, [filters]);

  useEffect(() => {
    const whereClause = buildWhereClause();
    setSqlPreview(
      uniqueColumnFilter && !whereClause
        ? `-- DISTINCT ON ("${uniqueColumnFilter}")`
        : `${whereClause}${uniqueColumnFilter && whereClause ? ` -- unique column: ${uniqueColumnFilter}` : ""}`
    );
  }, [filters, buildWhereClause, uniqueColumnFilter, setSqlPreview]);

  return (
    <Card className="w-full max-w-full p-4 space-y-4 bg-white border rounded-md shadow">
      {filters.map((group, groupIdx) => (
        <div
          key={groupIdx}
          className="space-y-2 border rounded p-2 bg-gray-50"
        >
          <div className="flex items-center gap-2">
            {groupIdx !== 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleToggleGroupJoin(groupIdx)}
              >
                {group.join}
              </Button>
            )}
            <span className="font-semibold text-xs">Group {groupIdx + 1}</span>
          </div>

          {group.filters.map((filter, idx) => {
            const dynamicKey = `${groupIdx}-${idx}`;
            const showDropdown =
              dropdownFields.includes(filter.field) ||
              filter.field === "email_valid" ||
              filter.field === "number_valid";
            return (
              <div
                key={idx}
                className="flex flex-wrap sm:flex-nowrap gap-2 items-center bg-white p-2 rounded border"
              >
                {idx !== 0 && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleToggleFilterJoin(groupIdx, idx)}
                  >
                    {filter.join}
                  </Button>
                )}

                <div className="w-40 min-w-0">
                    <Select
                    value={filter.field}
                    onValueChange={(val) =>
                        handleFilterChange(groupIdx, idx, "field", val)
                    }
                    >
                    <SelectTrigger>
                        <SelectValue placeholder="Field" />
                    </SelectTrigger>
                    <SelectContent>
                        {columns.map((col) => (
                        <SelectItem key={col} value={col}>
                            {col}
                        </SelectItem>
                        ))}
                    </SelectContent>
                    </Select>
                </div>

                <div className="w-24 min-w-0">
                    <Select
                    value={filter.operator}
                    onValueChange={(val) =>
                        handleFilterChange(groupIdx, idx, "operator", val)
                    }
                    >
                    <SelectTrigger>
                        <SelectValue placeholder="Operator" />
                    </SelectTrigger>
                    <SelectContent>
                        {operators.map((op) => (
                        <SelectItem key={op} value={op}>
                            {op}
                        </SelectItem>
                        ))}
                    </SelectContent>
                    </Select>
                </div>

                {showDropdown ? (
                  <div className="w-40 min-w-0">
                       <Select
                        value={
                        filter.value === "" ||
                        filter.value === null ||
                        filter.value === undefined
                            ? "__empty__"
                            : filter.value
                        }
                        onValueChange={(val) =>
                        handleFilterChange(groupIdx, idx, "value", val)
                        }
                    >
                        <SelectTrigger>
                        <SelectValue placeholder="Select value" />
                        </SelectTrigger>
                        <SelectContent>
                        {filter.field === "email_valid" && (
                            <>
                            <SelectItem value="1">1. Empty</SelectItem>
                            <SelectItem value="2">2. Invalid</SelectItem>
                            <SelectItem value="3">3. Valid Email</SelectItem>
                            <SelectItem value="4">4. Verified Email</SelectItem>
                            </>
                        )}
                        {filter.field === "number_valid" && (
                            <>
                            <SelectItem value="1">1. Empty</SelectItem>
                            <SelectItem value="2">2. Invalid</SelectItem>
                            <SelectItem value="3">3. Valid Landline</SelectItem>
                            <SelectItem value="4">4. Valid Mobile</SelectItem>
                            <SelectItem value="5">5. Verified Landline</SelectItem>
                            <SelectItem value="6">6. Verified Mobile</SelectItem>
                            <SelectItem value="7">7. Not Interested</SelectItem>
                            <SelectItem value="8">8. Wrong Number</SelectItem>
                            </>
                        )}
                        {dropdownFields.includes(filter.field) &&
                            dynamicOptions[dynamicKey]?.map((opt) =>
                            opt === "" ? (
                                <SelectItem key="__empty__" value="__empty__">
                                (empty)
                                </SelectItem>
                            ) : (
                                <SelectItem key={opt} value={opt}>
                                {opt}
                                </SelectItem>
                            )
                            )}
                        </SelectContent>
                    </Select>
                  </div>
                ) : (
                  <Input
                    className="w-40 min-w-0"
                    value={filter.value}
                    onChange={(e) =>
                      handleFilterChange(groupIdx, idx, "value", e.target.value)
                    }
                  />
                )}

                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => handleRemoveFilter(groupIdx, idx)}
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            );
          })}

          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleAddToGroup(groupIdx)}
            className="ml-2"
          >
            + Add another filter
          </Button>
        </div>
      ))}

      <div className="flex flex-wrap justify-between items-center gap-2 pt-4 border-t mt-4">
        <div className="flex flex-wrap gap-2 items-center">
          <Button variant="outline" onClick={handleAddGroup}>
            <Plus className="h-4 w-4 mr-1" />
            Add Group
          </Button>

            <div className="w-40">
                <Select
                    value={uniqueColumnFilter ?? ""}
                    onValueChange={(val) => setUniqueColumnFilter(val)}
                >
                    <SelectTrigger>
                    <SelectValue placeholder="Unique column (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                    {columns.map((col) => (
                        <SelectItem key={col} value={col}>
                        {col}
                        </SelectItem>
                    ))}
                    </SelectContent>
                </Select>
            </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setFilters([
                {
                  join: "AND",
                  filters: [
                    {
                      field: "",
                      operator: "=",
                      value: "",
                      join: null,
                    },
                  ],
                },
              ]);
              setUniqueColumnFilter(null);
              setSqlPreview("");
              onClear(null);
            }}
          >
            Clear
          </Button>
          <Button
            onClick={() => {
              const whereClause = buildWhereClause();
              const validFilters = filters
                .map((group) => ({
                  ...group,
                  filters: group.filters.filter((f) => f.field && f.value),
                }))
                .filter((group) => group.filters.length > 0);
              setSqlPreview(
                uniqueColumnFilter && !whereClause
                  ? `-- DISTINCT ON ("${uniqueColumnFilter}")`
                  : `${whereClause}${uniqueColumnFilter && whereClause ? ` -- unique column: ${uniqueColumnFilter}` : ""}`
              );
              onApply(validFilters, validFilters.length > 0 ? whereClause : null, uniqueColumnFilter);
            }}
            className="bg-orange-500 hover:bg-orange-600 text-white"
          >
            Apply filter
          </Button>
        </div>
      </div>
    </Card>
  );
}
