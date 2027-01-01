-- Each rank someone has reached. A person can reach a rank only once.
create table public.rank_events (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  rank text not null,
  reached_on date not null,
  celebrated boolean not null default false,
  unique (user_id, rank)
);

-- Lock the table. Nobody gets in without a rule.
alter table public.rank_events enable row level security;

-- Signed-in people may use the table.
grant select, insert, update, delete on public.rank_events to authenticated;

-- But only for their own ranks.
create policy "People manage their own ranks"
on public.rank_events
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
