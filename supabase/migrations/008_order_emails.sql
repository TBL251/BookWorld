-- Emails about orders. The database only writes down what to send; the mailer on the shop's own machine sends it.

alter table public.profiles add column order_emails boolean not null default true;
grant update (order_emails) on public.profiles to authenticated;

create table public.email_outbox (
  id bigint generated always as identity primary key,
  order_id text not null references public.orders (id) on delete cascade,
  -- The address is looked up when the email is sent, and an account that is gone gets none.
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('placed', 'shipping', 'delivered', 'cancelled', 'admin_new')),
  created_at timestamptz not null default now(),
  attempts integer not null default 0,
  -- A mailer that stops halfway loses its claim after this moment.
  locked_until timestamptz,
  sent_at timestamptz,
  last_error text,
  unique (order_id, user_id, kind)
);
create index email_outbox_waiting on public.email_outbox (id) where sent_at is null;
alter table public.email_outbox enable row level security;
revoke all on public.email_outbox from anon, authenticated;

-- One secret, stored as a hash. It opens the two functions below and nothing else.
create table private.mailer_token (only_row boolean primary key default true check (only_row), hash bytea not null);
alter table private.mailer_token enable row level security;

create function private.queue_emails() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_kind text := case new.status when 'pending' then 'placed' when 'confirmed' then null else new.status end;
begin
  -- A later "pending" event is the pretend payment, which needs no email.
  if v_kind is null
    or (v_kind = 'placed' and exists (select 1 from public.order_events where order_id = new.order_id and id < new.id)) then
    return null;
  end if;
  insert into public.email_outbox (order_id, user_id, kind)
  select o.id, p.id, v_kind
  from public.orders o join public.profiles p on p.id = o.user_id join auth.users u on u.id = p.id
  where o.id = new.order_id and p.order_emails and not u.is_anonymous and u.email_confirmed_at is not null
  on conflict do nothing;
  if v_kind = 'placed' then
    insert into public.email_outbox (order_id, user_id, kind)
    select new.order_id, user_id, 'admin_new' from public.admin_users on conflict do nothing;
  end if;
  return null;
end $$;
create trigger bookworld_queue_emails after insert on public.order_events
  for each row when (new.step is null and new.actor <> 'system') execute function private.queue_emails();

-- Run in the SQL editor. Shows a new token once and makes the old one useless.
create function private.new_mailer_token() returns text
language plpgsql set search_path = '' as $$
declare
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  insert into private.mailer_token (hash) values (sha256(convert_to(v_token, 'UTF8')))
  on conflict (only_row) do update set hash = excluded.hash;
  return v_token;
end $$;

create function private.check_mailer(p_token text) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.mailer_token where hash = sha256(convert_to(coalesce(p_token, ''), 'UTF8'))) then
    raise exception using errcode = 'BW001', message = 'Wrong mailer token.';
  end if;
end $$;

-- Hands out up to ten emails, each to one mailer at a time. Older than a day is no longer news.
create function public.claim_emails(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_result jsonb;
begin
  perform private.check_mailer(p_token);
  delete from public.email_outbox where created_at < now() - interval '30 days';
  with picked as (
    select e.id from public.email_outbox e
    where e.sent_at is null and e.attempts < 5 and e.created_at > now() - interval '1 day'
      and (e.locked_until is null or e.locked_until < now())
    order by e.id limit 10 for update skip locked
  ), claimed as (
    update public.email_outbox e set attempts = e.attempts + 1, locked_until = now() + interval '5 minutes'
    from picked where e.id = picked.id returning e.*
  )
  select jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'to', u.email, 'order', private.order_json(o)) order by c.id)
  into v_result
  from claimed c join public.orders o on o.id = c.order_id
    join public.profiles p on p.id = c.user_id join auth.users u on u.id = c.user_id
  where c.kind = 'admin_new' or p.order_emails;
  return coalesce(v_result, '[]');
end $$;

-- An empty error means the mail server took it. Otherwise it is tried again, later each time.
create function public.finish_email(p_token text, p_id bigint, p_error text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.check_mailer(p_token);
  if p_error is null then
    update public.email_outbox set sent_at = now(), locked_until = null, last_error = null where id = p_id;
  else
    update public.email_outbox set locked_until = now() + attempts * interval '1 minute', last_error = left(p_error, 300)
    where id = p_id and sent_at is null;
  end if;
end $$;

create or replace function public.get_my_shop() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_profile public.profiles := private.current_profile();
begin
  return jsonb_build_object(
    'cart', coalesce((
      select jsonb_agg(jsonb_build_object('bookId', book_id, 'quantity', quantity) order by added_at, book_id)
      from public.cart_items where user_id = v_profile.id), '[]'),
    'orders', coalesce((
      select jsonb_agg(private.order_json(o) order by o.created_at desc)
      from public.orders o where o.user_id = v_profile.id), '[]'),
    'reading', coalesce((
      select jsonb_object_agg(ebook_id, jsonb_build_object(
        'chapter', chapter, 'block', block, 'percent', percent, 'marks', marks))
      from public.reading_progress where user_id = v_profile.id), '{}'),
    'isAdmin', private.is_admin(),
    'account', case when private.is_guest() then null else jsonb_build_object(
      'points', v_profile.points, 'tier', v_profile.tier,
      'startedAt', v_profile.started_at, 'expiresAt', v_profile.expires_at, 'orderEmails', v_profile.order_emails,
      'profile', jsonb_build_object('name', v_profile.name, 'phone', v_profile.phone, 'address', v_profile.address,
        'ward', v_profile.ward, 'provinceId', v_profile.province_id),
      'history', coalesce((
        select jsonb_agg(jsonb_build_object(
          'tier', h.tier, 'price', h.price, 'at', h.changed_at, 'expired', h.expired) order by h.id desc)
        from public.membership_history h where h.user_id = v_profile.id), '[]')) end);
end $$;

revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function public.claim_emails(text), public.finish_email(text, bigint, text) from public, authenticated;
-- The mailer has no account; its token is checked inside.
grant execute on function public.claim_emails(text), public.finish_email(text, bigint, text) to anon;
