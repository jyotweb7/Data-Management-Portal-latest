import { FilterCondition, FilterGroup } from "@/components/types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type SupabaseQuery = any;

export function applyFiltersToQuery(
  baseQuery: SupabaseQuery,
  filterGroups: FilterGroup[]
): SupabaseQuery {
  if (filterGroups.length === 0) return baseQuery;

  // Build a single complex string respecting Group JOINs and Precedence
  // This supports (A OR B) AND C logic using PostgREST syntax and() / or()
  const filterString = buildComplexFilterString(filterGroups);
  
  if (filterString) {
      return baseQuery.or(filterString);
  }

  return baseQuery;
}

function buildComplexFilterString(groups: FilterGroup[]): string {
    if (groups.length === 0) return '';
    
    // 1. Chunk by OR (Top level ORs)
    // Splits groups into sequences connected by AND, separated by OR
    const orChunks: FilterGroup[][] = [];
    let currentChunk: FilterGroup[] = [];
    
    groups.forEach((g, i) => {
        if (i === 0) {
            currentChunk.push(g);
        } else {
            if (g.join === 'OR') {
                orChunks.push(currentChunk);
                currentChunk = [g];
            } else {
                currentChunk.push(g);
            }
        }
    });
    if (currentChunk.length > 0) orChunks.push(currentChunk);
    
    // 2. Process each chunk (AND sequence of Groups)
    // Chunk -> "and(Group1String, Group2String)"
    const chunkStrings = orChunks.map(chunk => {
        const groupStrings = chunk.map(g => buildGroupString(g)).filter(Boolean);
        if (groupStrings.length === 0) return '';
        if (groupStrings.length === 1) return groupStrings[0];
        return `and(${groupStrings.join(',')})`;
    }).filter(Boolean);
    
    // 3. Join chunks with ',' (OR logic in Supabase .or())
    return chunkStrings.join(',');
}

function buildGroupString(group: FilterGroup): string {
    const validFilters = group.filters.filter(f => f.field && f.value);
    if (validFilters.length === 0) return '';
    
    // Chunk conditions by OR within the group
    const orChunks: FilterCondition[][] = [];
    let currentChunk: FilterCondition[] = [];
    
    validFilters.forEach((f, i) => {
        if (i === 0) {
            currentChunk.push(f);
        } else {
            if (f.join === 'OR') {
                orChunks.push(currentChunk);
                currentChunk = [f];
            } else {
                currentChunk.push(f);
            }
        }
    });
    if (currentChunk.length > 0) orChunks.push(currentChunk);
    
    const chunkStrings = orChunks.map(chunk => {
         const condStrings = chunk.map(c => mapConditionToSupabaseString(c));
         if (condStrings.length === 1) return condStrings[0];
         return `and(${condStrings.join(',')})`;
    });
    
    if (chunkStrings.length === 1) return chunkStrings[0];
    return `or(${chunkStrings.join(',')})`;
}

function mapConditionToSupabaseString(c: FilterCondition): string {
    // Returns string format "column.operator.value"
    // Handle operators: =, !=, <, >, <=, >=, LIKE, ILIKE, IN
    const opMap: Record<string, string> = {
        '=': 'eq',
        '!=': 'neq',
        '<': 'lt',
        '>': 'gt',
        '<=': 'lte',
        '>=': 'gte',
        'LIKE': 'like',
        'ILIKE': 'ilike',
        'IN': 'in' // special handling needed usually
    };
    
    const sbOp = opMap[c.operator] || 'eq';
    
    if (c.operator === 'IN') {
        // value should be (a,b,c)
        return `${c.field}.${sbOp}.(${c.value})`;
    }
    
    // For wildcard searches
    let val = c.value;
    if (c.operator === 'LIKE' || c.operator === 'ILIKE') {
        if (!val.includes('%')) val = `%${val}%`;
    }

    return `${c.field}.${sbOp}.${val}`;
}
