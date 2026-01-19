export interface TableMetadata {
  id: string;
  name: string;
  display_name: string;
  created_at: string;
}

export interface UploadSession {
  id: string;
  file_name: string;
  total_rows: number;
  processed_rows: number;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'ROLLED_BACK';
}

export interface SourceRecord {
  id: string;
  table_id: string;
  data: Record<string, any>;
  row_hash: string;
}
