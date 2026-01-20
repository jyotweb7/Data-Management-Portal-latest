-- Allow authenticated users to insert into tables_registry
-- This is necessary because enabling RLS defaults to deny all for actions without policies.

CREATE POLICY "Allow authenticated users to create tables" 
ON public.tables_registry 
FOR INSERT 
WITH CHECK (auth.role() = 'authenticated');

-- Also need to allow them to view the table they just created in the same transaction
-- (Though the existing SELECT policy might cover it IF permissions are added immediately, 
-- but usually the permission record is added AFTER the table is created).
-- Actually, the user needs to be able to SELECT the table to get its ID returned.
-- The current SELECT policy relies on user_permissions.
-- So we might need a policy like "Users can view tables they created" or 
-- simply ensure the backend adds the permission immediately.
-- However, for the initial INSERT returning *, RLS applies to the return value.

-- Let's add a policy that allows users to see tables they created 
-- This avoids the "Catch-22" where they create it but can't see it (and thus can't get the ID) 
-- because the permission record hasn't been inserted yet.
CREATE POLICY "Creators can view their own tables" 
ON public.tables_registry 
FOR SELECT 
USING (created_by = auth.uid());

-- Ensure created_by is set automatically or passed
-- Assuming the client passes it or we have a default.
-- Let's check the schema. The schema says created_by references auth.users.
-- We should ensure the client or a trigger sets created_by.
