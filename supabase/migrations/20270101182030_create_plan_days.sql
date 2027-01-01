-- The pages planned for each reading day, and how that day went.
create table public.plan_days (
  id uuid primary key,
  plan_id uuid not null references public.plans (id) on delete cascade,
  date date not null,
  from_page integer not null,
  to_page integer not null,
  status text not null check (status in ('coming', 'done', 'missed', 'frozen')),
  unique (plan_id, date)
);

-- Lock the table. Nobody gets in without a rule.
alter table public.plan_days enable row level security;

-- Signed-in people may use the table.
grant select, insert, update, delete on public.plan_days to authenticated;

-- But only for days in a plan for their own book: day -> plan -> book -> person.
create policy "People manage days of their own plans"
on public.plan_days
for all
to authenticated
using (
  exists (
    select 1 from public.plans
    join public.books on books.id = plans.book_id
    where plans.id = plan_days.plan_id
      and books.user_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1 from public.plans
    join public.books on books.id = plans.book_id
    where plans.id = plan_days.plan_id
      and books.user_id = (select auth.uid())
  )
);
