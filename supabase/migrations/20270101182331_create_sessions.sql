-- Each time someone reads. The times are text, so the reader's own local date is never lost.
create table public.sessions (
  id uuid primary key,
  plan_id uuid not null references public.plans (id) on delete cascade,
  started_at text,
  ended_at text not null,
  from_page integer not null,
  to_page integer not null,
  note text
);

-- Lock the table. Nobody gets in without a rule.
alter table public.sessions enable row level security;

-- Signed-in people may use the table.
grant select, insert, update, delete on public.sessions to authenticated;

-- But only for sessions in a plan for their own book: session -> plan -> book -> person.
create policy "People manage sessions of their own plans"
on public.sessions
for all
to authenticated
using (
  exists (
    select 1 from public.plans
    join public.books on books.id = plans.book_id
    where plans.id = sessions.plan_id
      and books.user_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.plans
    join public.books on books.id = plans.book_id
    where plans.id = sessions.plan_id
      and books.user_id = (select auth.uid())
  )
);

-- Finds a plan's sessions quickly.
create index sessions_plan on public.sessions (plan_id);
