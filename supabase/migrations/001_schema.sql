-- BookWorld tables and access rules. Money, points, tiers and stock change only through the functions in 002.

create schema if not exists private;
revoke all on schema private from public;

create table public.books (
  id text primary key,
  title text not null,
  price integer not null check (price > 0),
  stock integer not null check (stock >= 0),
  sold integer not null default 0 check (sold >= 0),
  constraint books_not_oversold check (sold <= stock)
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 200),
  phone text not null default '' check (char_length(phone) <= 200),
  address text not null default '' check (char_length(address) <= 200),
  tier text not null default 'free' check (tier in ('free', 'silver', 'gold', 'platinum')),
  points integer not null default 0 check (points >= 0),
  started_at timestamptz not null default now(),
  expires_at timestamptz,
  constraint profiles_paid_tier_expires check ((tier = 'free') = (expires_at is null))
);

create table public.membership_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  tier text not null,
  price integer not null,
  expired boolean not null default false,
  changed_at timestamptz not null default now()
);
create index membership_history_user on public.membership_history (user_id, id desc);

create table public.cart_items (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  book_id text not null references public.books (id) on delete cascade,
  quantity integer not null check (quantity between 1 and 99),
  added_at timestamptz not null default now(),
  primary key (user_id, book_id)
);

create table public.orders (
  id text primary key check (id ~ '^BW-[0-9A-F]{8}$'),
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  subtotal integer not null,
  member_discount integer not null,
  code_discount integer not null,
  points_used integer not null,
  points_discount integer not null,
  total integer not null check (total >= 0),
  points_earned integer not null,
  code text not null,
  tier text,
  recipient jsonb not null,
  lines jsonb not null
);
create index orders_user on public.orders (user_id, created_at desc);

create table public.reading_progress (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  ebook_id text not null check (char_length(ebook_id) <= 100),
  chapter integer not null check (chapter >= 0),
  block integer not null check (block >= 0),
  percent integer not null check (percent between 0 and 100),
  marks jsonb not null default '[]' check (jsonb_typeof(marks) = 'array' and pg_column_size(marks) < 200000),
  primary key (user_id, ebook_id)
);

alter table public.books enable row level security;
alter table public.profiles enable row level security;
alter table public.membership_history enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.reading_progress enable row level security;

-- Supabase grants everything on new tables to both roles; start from nothing instead.
revoke all on public.books, public.profiles, public.membership_history, public.cart_items, public.orders,
  public.reading_progress from anon, authenticated;

grant select on public.books to anon, authenticated;
create policy "anyone reads books" on public.books for select to anon, authenticated using (true);

grant select on public.profiles, public.membership_history, public.orders to authenticated;
grant update (name, phone, address) on public.profiles to authenticated;
create policy "own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "own contact details" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "own history" on public.membership_history for select to authenticated using (user_id = (select auth.uid()));
create policy "own orders" on public.orders for select to authenticated using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.cart_items, public.reading_progress to authenticated;
create policy "own cart" on public.cart_items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "own reading" on public.reading_progress for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
