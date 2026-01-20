-- 1. Enable RLS on user_permissions itself (BOOTSTRAP)
alter table public.user_permissions enable row level security;

create policy "Users can read own permissions" 
on public.user_permissions 
for select 
using (auth.uid() = user_id);

-- 2. Update Policies on tables_registry
drop policy if exists "Enable all access for valid users" on public.tables_registry;

create policy "RBAC View Tables"
on public.tables_registry
for select
using (
  exists (
    select 1 from public.user_permissions up
    where up.user_id = auth.uid()
    and up.table_id = public.tables_registry.id
    and up.can_view = true
  )
);

-- 3. Update Policies on source_records
drop policy if exists "Enable all access for valid users" on public.source_records;

create policy "RBAC View Records"
on public.source_records
for select
using (
  exists (
    select 1 from public.user_permissions up
    where up.user_id = auth.uid()
    and up.table_id = public.source_records.table_id
    and up.can_view = true
  )
);

-- 4. RPC Function to Check Permissions (Security Definer)
--    This allows the API (Service Role) to check permissions by email without exposing auth.users
create or replace function check_user_permission(
  p_email text, 
  p_table_id uuid, 
  p_permission_type text
)
returns boolean
language plpgsql
security definer
as $$
declare
  v_user_id uuid;
  v_has_permission boolean;
begin
  -- Lookup User ID from Email (requires access to auth.users, which Security Definer provides)
  select id into v_user_id from auth.users where email = p_email;
  
  if v_user_id is null then
    return false;
  end if;

  -- Check specific permission
  select 
    case p_permission_type
      when 'can_view' then can_view
      when 'can_upload' then can_upload
      when 'can_delete' then can_delete
      when 'can_download' then can_download
      else false
    end
  into v_has_permission
  from public.user_permissions
  where user_id = v_user_id and table_id = p_table_id;
  
  return coalesce(v_has_permission, false);
end;
$$;

-- 5. Helper to Create Restricted User
do $$
declare
  v_user_email text := 'restricted_user@example.com';
  v_table_name text := 'Test1';
  v_table_id uuid;
  v_user_id uuid;
begin
  select id into v_table_id from public.tables_registry where name = v_table_name limit 1;
  select id into v_user_id from auth.users where email = v_user_email;
  
  if v_table_id is not null and v_user_id is not null then
    insert into public.user_permissions (user_id, table_id, can_view, can_upload, can_delete, can_download)
    values (v_user_id, v_table_id, true, false, false, false)
    on conflict (user_id, table_id) do update
    set can_view = true, can_upload = false, can_delete = false, can_download = false;
  end if;
end $$;
