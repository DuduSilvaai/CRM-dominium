-- Create has_permission function
CREATE OR REPLACE FUNCTION public.has_permission(_user_id uuid, _permission text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_permissions
    WHERE user_id = _user_id
      AND permission = _permission
  )
$$;

-- Drop old delete policy
DROP POLICY IF EXISTS "Admins can delete leads" ON leads;

-- Create new delete policy allowing admins or users with delete_leads permission
CREATE POLICY "Users with permission can delete leads"
ON leads FOR DELETE
USING (
  has_role(auth.uid(), 'admin'::app_role) 
  OR (
    has_permission(auth.uid(), 'delete_leads')
    AND (assigned_to = auth.uid() OR is_admin_or_manager(auth.uid()))
  )
);