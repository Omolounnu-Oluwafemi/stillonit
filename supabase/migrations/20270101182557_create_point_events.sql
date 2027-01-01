-- The points each session earned. One row for each reason.
create table public.point_events (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id uuid not null references public.sessions (id) on delete cascade,
  reason text not null check (reason in ('pages', 'goal', 'chapter')),
  points integer not null,
  created_at text not null,
  unique (session_id, reason)
);

-- Lock the table. Nobody gets in without a rule.
alter table public.point_events enable row level security;

-- Signed-in people may use the table.
grant select, insert, update, delete on public.point_events to authenticated;

-- But only for their own points, and only on their own sessions.
create policy "People manage points for their own sessions"
on public.point_events
for all
to authenticated
using ((select auth.uid()) = user_id)
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.sessions
    join public.plans on plans.id = sessions.plan_id
    join public.books on books.id = plans.book_id
    where sessions.id = point_events.session_id
      and books.user_id = (select auth.uid())
  )
);

-- Finds a person's points quickly.
create index point_events_user on public.point_events (user_id);
