create table if not exists activity_logs (
  id uuid default gen_random_uuid() primary key,
  created_at timestamptz default now(),
  user_email text,
  action text not null, -- 'CREATE_TABLE', 'APPEND_DATA', 'OVERWRITE_DATA', 'DELETE_TABLE'
  resource_name text not null,
  resource_id text,
  details jsonb,
  status text default 'SUCCESS'
);

-- Policy to allow authenticated users to read/insert/delete logs (assuming basic RBAC or open for auth users)
alter table activity_logs enable row level security;

create policy "Users can read all logs"
  on activity_logs for select
  to authenticated
  using (true);

create policy "Users can insert logs"
  on activity_logs for insert
  to authenticated
  with check (true);

create policy "Users can delete logs"
  on activity_logs for delete
  to authenticated
  using (true);
