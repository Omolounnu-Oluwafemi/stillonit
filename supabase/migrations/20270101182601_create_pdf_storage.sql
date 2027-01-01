-- A private place for the PDFs. 52428800 bytes is 50 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pdfs', 'pdfs', false, 52428800, array['application/pdf']);

-- Files are saved as <user id>/<book id>.pdf. People can only use the folder named after their own id.
-- Supabase has already locked storage.objects, so it only needs the rule.
create policy "People manage their own PDFs"
on storage.objects
for all
to authenticated
using (bucket_id = 'pdfs' and (storage.foldername(name))[1] = (select auth.uid())::text)
with check (bucket_id = 'pdfs' and (storage.foldername(name))[1] = (select auth.uid())::text);
