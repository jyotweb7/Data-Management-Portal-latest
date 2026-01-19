-- Run this to fix the permissions WITHOUT creating tables again

-- 1. Enable RLS on the tables (if not already enabled)
alter table public.upload_sessions enable row level security;
alter table public.tables_registry enable row level security;
alter table public.source_records enable row level security;

-- 2. Drop existing policies to avoid "policy already exists" errors
drop policy if exists "Enable all access for valid users" on public.tables_registry;
drop policy if exists "Enable all access for valid users" on public.upload_sessions;
drop policy if exists "Enable all access for valid users" on public.source_records;

-- 3. Re-create the policies
create policy "Enable all access for valid users" on public.tables_registry for all using (true);
create policy "Enable all access for valid users" on public.upload_sessions for all using (true);
create policy "Enable all access for valid users" on public.source_records for all using (true);
