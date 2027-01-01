create table public.chapters (
  id uuid primary key,
  book_id uuid not null references public.books (id) on delete cascade,
  title text not null,
  start_page integer not null,
  end_page integer not null
);

-- Lock the table. Nobody gets in without a rule.
alter table public.chapters enable row level security;
-- Signed-in people may use the table.
grant select, insert, update, delete on public.chapters to authenticated;

create policy "People manage chapters of their own books"
on public.chapters
for all
to authenticated
using (
  exists (
    select 1 from public.books
    where books.id = chapters.book_id
      and books.user_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.books
    where books.id = chapters.book_id
      and books.user_id = (select auth.uid())
  )
);

create index chapters_book on public.chapters (book_id, start_page);