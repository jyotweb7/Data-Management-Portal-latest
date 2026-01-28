export type FilterJoin = "AND" | "OR" | null;

export interface FilterCondition {
  field: string;
  operator: string;
  value: string;
  join: FilterJoin;
}

export interface FilterGroup {
  join: "AND" | "OR";
  filters: FilterCondition[];
}
