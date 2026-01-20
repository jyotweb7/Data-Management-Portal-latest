-- "God Mode" Policy for Admin
-- This ensures that specific admin emails have unrestricted access to restricted tables
-- effectively bypassing the standard RBAC checks for them.
-- This is useful as a failsafe if user_permissions rows are missing.

-- 1. Source Records
CREATE POLICY "God Mode Admin Select Records"
ON public.source_records
FOR SELECT
USING (auth.jwt() ->> 'email' = 'varun@gitarthganga.com');

CREATE POLICY "God Mode Admin Insert Records"
ON public.source_records
FOR INSERT
WITH CHECK (auth.jwt() ->> 'email' = 'varun@gitarthganga.com');

CREATE POLICY "God Mode Admin Update Records"
ON public.source_records
FOR UPDATE
USING (auth.jwt() ->> 'email' = 'varun@gitarthganga.com');

CREATE POLICY "God Mode Admin Delete Records"
ON public.source_records
FOR DELETE
USING (auth.jwt() ->> 'email' = 'varun@gitarthganga.com');

-- 2. Tables Registry
CREATE POLICY "God Mode Admin Select Tables"
ON public.tables_registry
FOR SELECT
USING (auth.jwt() ->> 'email' = 'varun@gitarthganga.com');

CREATE POLICY "God Mode Admin Insert Tables"
ON public.tables_registry
FOR INSERT
WITH CHECK (auth.jwt() ->> 'email' = 'varun@gitarthganga.com');

CREATE POLICY "God Mode Admin Update Tables"
ON public.tables_registry
FOR UPDATE
USING (auth.jwt() ->> 'email' = 'varun@gitarthganga.com');

CREATE POLICY "God Mode Admin Delete Tables"
ON public.tables_registry
FOR DELETE
USING (auth.jwt() ->> 'email' = 'varun@gitarthganga.com');
