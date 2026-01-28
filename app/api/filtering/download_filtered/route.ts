import { createClient } from '@/utils/supabase/server';
import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';
import { applyFiltersToQuery } from '@/utils/supabaseFilterMap';


export async function POST(request: NextRequest) {
  const body = await request.json();
  const { 
    table_id, 
    table_name, 
    filters,
    selected_columns 
  } = body;

  const supabase = createClient();
  
  try {
    let targetTableId = table_id;

    // Resolve Table ID if missing
    if (!targetTableId && table_name) {
       const { data: tData } = await supabase
         .from('tables_registry')
         .select('id')
         .or(`name.eq.${table_name},display_name.eq.${table_name}`)
         .single();
       if (tData) targetTableId = tData.id;
    }

    if (!targetTableId) {
        return new NextResponse("Table ID not found", { status: 400 });
    }

    // Determine filename and format
    const fileFormat = request.nextUrl.searchParams.get('file_format') || 'xlsx';
    const filename = `filtered_${(table_name || 'export').replace(/[^a-z0-9]/gi, '_')}.${fileFormat}`;
    
    // Query Data
    // We query 'source_records' for this table_id
    let query = supabase
      .from('source_records')
      .select('data')
      .eq('table_id', targetTableId);

    // Apply Filters
    if (filters && Array.isArray(filters)) {
        // Cast query to any because internal Supabase types are complex vs our helper
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        query = applyFiltersToQuery(query as any, filters) as any;
    }

    const { data: records, error } = await query;

    if (error) throw error;
    
    // Flatten logic
    const rows = records ? records.map((r: { data: any }) => r.data) : [];
    
    // Filter Columns if selected
    let finalRows = rows;
    if (selected_columns && Array.isArray(selected_columns) && selected_columns.length > 0) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        finalRows = rows.map((r: any) => {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const newR: any = {};
            selected_columns.forEach((col: string) => {
                if (r[col] !== undefined) newR[col] = r[col];
            });
            return newR;
        });
    }

    // Generate Excel/CSV
    const worksheet = XLSX.utils.json_to_sheet(finalRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Data");
    
    const bookType = fileFormat === 'csv' ? 'csv' : 'xlsx';
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: bookType as any });
    
    const contentType = fileFormat === 'csv' 
        ? 'text/csv' 
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${filename}"`
      }
    });

  } catch (error: unknown) {
      console.error('Download error:', error);
      const message = error instanceof Error ? error.message : 'Unknown error';
      return new NextResponse(`Failed to generate download: ${message}`, { status: 500 });
  }
}
