-- How each book is spread over the reading days.
create table public.plans (
  id uuid primary key,
  book_id uuid not null references public.books (id) on delete cascade,
  start_date date not null,
  finish_date date not null,
  weekdays text not null check (weekdays ~ '^[01]{7}$'),
  reminder_time text,
  original_daily_goal double precision not null,
  accepted_daily_goal double precision,
  status text not null check (status in ('active', 'finished'))
);

-- Lock the table. Nobody gets in without a rule.
alter table public.plans enable row level security;
-- Signed-in people may use the table.
grant select, insert, update, delete on public.plans to authenticated;

create policy "People manage plans of their own books"
on public.plans
for all
to authenticated
using (
  exists (
    select 1 from public.books
    where books.id = plans.book_id
      and books.user_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.books
    where books.id = plans.book_id
      and books.user_id = (select auth.uid())
  )
);

create index plans_book on public.plans (book_id);