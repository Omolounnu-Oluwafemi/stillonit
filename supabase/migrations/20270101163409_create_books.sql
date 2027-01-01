-- Each person's books. The phone makes the id.
create table public.books (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  author text,
  page_count integer not null,
  first_page integer not null,
  last_page integer not null,
  file_path text,
  text_zoom real not null default 1,
  status text not null check (status in ('new', 'reading', 'finished'))
);

-- Lock the table. Nobody gets in without a rule.
alter table public.books enable row level security;

-- Signed-in people may use the table.
grant select, insert, update, delete on public.books to authenticated;

-- But only for their own rows.
create policy "People manage their own books"
on public.books
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);