-- Remove orphan auth account holding fernandoarantes@hotmail.com (no tenant, no data linked)
DELETE FROM public.profiles WHERE id = '1fa21707-7cf1-4367-af70-81cbcc976068';
DELETE FROM auth.users WHERE id = '1fa21707-7cf1-4367-af70-81cbcc976068';