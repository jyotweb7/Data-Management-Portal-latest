-- 1. FIX: Allow INSERT into source_records based on permissions
-- Previously we only had a SELECT policy. RLS blocks INSERT by default.
CREATE POLICY "RBAC Insert Records"
ON public.source_records
FOR INSERT
WITH CHECK (
  exists (
    select 1 from public.user_permissions up
    where up.user_id = auth.uid()
    and up.table_id = public.source_records.table_id
    and up.can_upload = true
  )
);

-- 2. FIX: Auto-grant permissions to the creator of a table
-- When a user creates a table, they need immediate access to it.
CREATE OR REPLACE FUNCTION public.grant_creator_permissions()
RETURNS TRIGGER AS $$
BEGIN
  -- Insert full permissions for the creator
  INSERT INTO public.user_permissions (user_id, table_id, can_view, can_upload, can_delete, can_download)
  VALUES (auth.uid(), NEW.id, true, true, true, true);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to run AFTER INSERT on tables_registry
DROP TRIGGER IF EXISTS on_table_created ON public.tables_registry;
CREATE TRIGGER on_table_created
AFTER INSERT ON public.tables_registry
FOR EACH ROW
EXECUTE FUNCTION public.grant_creator_permissions();
