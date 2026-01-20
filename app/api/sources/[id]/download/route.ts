import { createClient } from '@/utils/supabase/server';
import { NextRequest, NextResponse } from 'next/server';
import * as XLSX from 'xlsx';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = createClient();
  
  try {
    // 1. Fetch source name for filename
    const { data: tableData } = await supabase
      .from('tables_registry')
      .select('name, display_name')
      .eq('id', id)
      .single();

    const filename = tableData 
        ? `${(tableData.display_name || tableData.name).replace(/[^a-z0-9]/gi, '_')}.xlsx` 
        : `source_${id}.xlsx`;

    // 2. Fetch all records
    const { data: records, error } = await supabase
      .from('source_records')
      .select('data')
      .eq('table_id', id);

    if (error) throw error;

    if (!records || records.length === 0) {
        return new NextResponse("No records found", { status: 404 });
    }

    // 3. Flatten data for Excel
    const rows = records.map(r => r.data);

    // 4. Generate Excel
    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Data");
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    // 5. Return as download
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`
      }
    });

  } catch (error: unknown) {
      console.error('Download error:', error);
      const message = error instanceof Error ? error.message : 'Unknown error';
      return new NextResponse(`Failed to generate download: ${message}`, { status: 500 });
  }
}
