export type Operator = "=" | "!=" | "<" | ">" | "<=" | ">=" | "LIKE" | "ILIKE" | "IN";

export interface FilterCondition {
  field: string;
  operator: Operator;
  value: string;
  join: "AND" | "OR" | null;
}

export interface FilterGroup {
  join: "AND" | "OR";
  filters: FilterCondition[];
}
