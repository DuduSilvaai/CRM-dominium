-- Fix: Prevent users from impersonating others in conversations
DROP POLICY IF EXISTS "Users can create conversations" ON public.conversations;

CREATE POLICY "Users can create own messages"
ON public.conversations
FOR INSERT
TO authenticated
WITH CHECK (
  sent_by = auth.uid() OR sent_by IS NULL
);