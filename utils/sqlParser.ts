import { Parser } from 'node-sql-parser';
import { FilterGroup, FilterCondition, Operator } from '@/components/types';

const parser = new Parser();

export function parseSqlToFilters(sqlWhere: string): FilterGroup[] {
  if (!sqlWhere || !sqlWhere.trim()) return [];

  try {
    // node-sql-parser requires a full statement.
    const dummyQuery = `SELECT * FROM t WHERE ${sqlWhere}`;
    const ast = parser.astify(dummyQuery);
    
    // The AST for SELECT is an array (usually length 1) or object
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const selectStmt = Array.isArray(ast) ? ast[0] : (ast as any);

    if (!selectStmt || !selectStmt.where) {
        return [];
    }

    return mapAstToFilters(selectStmt.where);
  } catch (err: unknown) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const error = err as any;
    console.error("SQL Parsing Error:", error);
    throw new Error("Invalid query syntax. Please check your query and try again.");
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapAstToFilters(whereAst: any): FilterGroup[] {
    // The AST is a tree. We need to flatten it into FilterGroups.
    // Our structure: (Group1) <JOIN> (Group2) ...
    // Each Group: (Cond1 <JOIN> Cond2 ...)
    
    // Strategy:
    // 1. Identify if the top-level logic implies multiple groups.
    //    If TOP is 'OR' and children are 'AND' groups? 
    //    Or TOP is 'AND' and children are 'OR' groups?
    
    // To fit into `FilterGroup[]` which is `Group1 JOIN Group2 ...` (linear chain),
    // we strictly view the top level as a chain of Groups.
    // If the top level is OR, then we have multiple groups joined by OR.
    // If the top level is AND, then we have multiple groups joined by AND.
    
    // We will recursively collect "Groups".
    
    // Case 1: The root is a simple binary expression (e.g. A = B).
    // This is 1 Group with 1 Condition.
    if (whereAst.operator && ['=', '!=', '<', '>', '<=', '>=', 'LIKE', 'ILIKE', 'IN'].includes(whereAst.operator.toUpperCase())) {
        const cond = mapBinaryToCondition(whereAst);
        return [{
            join: 'AND', // Default for first group (doesn't matter)
            filters: [cond]
        }];
    }

    // Case 2: The root is basic logic (AND / OR).
    // We need to flatten this.
    // node-sql-parser AST for `A OR B` is: { operator: 'OR', left: {...}, right: {...} }
    
    // We will attempt to linearize it into a list of Groups.
    

    

    
    // Temporary: Logic to extract conditions inside a "Group" (AND/OR mixed?)
    // Actually, `FilterGroup.filters` supports mixed AND/OR?
    // `FilterCondition` has `join`.
    // So one Group can represent `A OR B AND C`.
    
    // So, if the parser gives us `(A OR B) AND C`.
    // We can map this to:
    // Group1: [A, B (join=OR)]
    // Group2: [C (join=AND?? No, joining groups requires AND)]
    
    // If the top level operator is AND: we can split into multiple groups.
    // Left: (A OR B) -> Group1
    // Right: C -> Group2
    
    // If input is `(A OR B) OR C`.
    // Top op is OR.
    // Can we split?
    // Group1: (A OR B)
    // Group2: C
    // Join: OR.
    // If our backend mapper supports Top Level OR, we are good.
    // If not, we are limited to Top Level AND.
    
    // I will proceed assuming we want to support generic translation, and I might need to update `applyFiltersToQuery` later if needed.
    // But for now, let's just create the parser that tries to match the structure.

    // Recursive helper to build a single "Group" from an AST node if possible.
    // If the logic contains complex nesting incompatible with 1 Group, we split.
    
    // SIMPLIFICATION:
    // We will convert the AST to DNF (Disjunctive Normal Form) or similar? No, too hard.
    
    // Let's just traverse standard nested AND/OR and try to preserve it into 1 Group if possible, or split.
    
    // 1. Convert AST to a simple intermediate object tree.
    const tree = parseAstNode(whereAst);
    
    // 2. Flatten into Groups.
    // If Root is AND:
    //    Children are Groups.
    // If Root is OR:
    //    Ideally 1 Group with internal ORs?
    //    Or multiple Groups joined by OR?
    
    // Let's just interpret the top-level linear chain.
    const linear = flattenToLinear(tree);
    return linear;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapBinaryToCondition(node: any): FilterCondition {
const operator = node.operator.toUpperCase();
    let value = node.right.value;
    
    // Handle IN (value is array via valueList usually?)
    if (operator === 'IN' && node.right.valueList) {
        // node-sql-parser: right.valueList = [ { value: 'a' }, ... ]
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        value = node.right.valueList.map((v: any) => v.value).join(',');
    }
    
    // Unquote column name
    const field = node.left.column || node.left.value; 

    return {
        field: field.replace(/^["']|["']$/g, ''),
        operator: operator as Operator,
        value: typeof value === 'string' ? value.replace(/^['"]|['"]$/g, '') : String(value),
        join: null // set later
    };
}

// Intermediate Tree Node
type TreeNode = 
  | { type: 'condition', cond: FilterCondition }
  | { type: 'op', op: 'AND' | 'OR', left: TreeNode, right: TreeNode }
  | { type: 'parens', child: TreeNode }; // explicit parens

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseAstNode(node: any): TreeNode {
    const op = node.operator ? node.operator.toUpperCase() : '';
    if (['=', '!=', '<', '>', '<=', '>=', 'LIKE', 'ILIKE', 'IN'].includes(op)) {
        return { type: 'condition', cond: mapBinaryToCondition(node) };
    }
    if (op === 'AND' || op === 'OR') {
        return {
            type: 'op',
            op: op,
            left: parseAstNode(node.left),
            right: parseAstNode(node.right)
        };
    }
    // Handle parens? node-sql-parser often structures them as nested nodes directly.
    // But sometimes it puts explicit 'parentheses' property? 
    // Usually the tree structure IS the parens.
    return { type: 'condition', cond: { field: 'unknown', operator: '=', value: '', join: null } };
}

function flattenToLinear(node: TreeNode): FilterGroup[] {
    // This is the hard part: fitting arbitrary tree into List<Group>.
    // Heuristic:
    // If Top is AND, split left and right into generic Groups.
    // If Top is OR, we try to put them in one Group if they are Conditions?
    
    // Let's just recurse and build "current group".
    
    if (node.type === 'condition') {
        return [{
            join: 'AND',
            filters: [{ ...node.cond, join: null }]
        }];
    }
    
    if (node.type === 'op') {
        const leftGroups = flattenToLinear(node.left);
        const rightGroups = flattenToLinear(node.right);
        
        // If Op is AND:
        // We can concatenate the groups.
        // Group1 (Left) AND Group2 (Right)
        if (node.op === 'AND') {
             // Ensure the connection is AND
             // The 'join' property of the *first group of the right side* determines how it connects to the left.
             // We want: Left ... AND Right
             // So Right[0].join = 'AND'
             
             rightGroups[0].join = 'AND';
             return [...leftGroups, ...rightGroups];
        }
        
        // If Op is OR:
        // We can concatenate groups with OR?
        // Group1 (Left) OR Group2 (Right)
        if (node.op === 'OR') {
             // Right[0].join = 'OR'
             rightGroups[0].join = 'OR';
             return [...leftGroups, ...rightGroups];
        }
    }
    
    return [];
}
