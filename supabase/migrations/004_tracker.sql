-- Reading notebook: shelves, sessions and goals of one account, checked again by the site when read.
create table public.trackers (
  user_id uuid primary key default auth.uid() references public.profiles (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 500000)
);
alter table public.trackers enable row level security;
revoke all on public.trackers from anon, authenticated;
grant select, insert, update, delete on public.trackers to authenticated;
create policy "own tracker" on public.trackers for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
