-- Takes 015_limits.sql back. Run in the SQL editor only when 015 itself is the problem: no data is lost, and both
-- releases of the site work with and without it.
begin;
drop trigger orders_limit_open on public.orders;
drop trigger order_items_limit_size on public.order_items;
drop function private.limit_open_orders();
drop function private.limit_order_size();
alter table public.reading_progress drop constraint reading_progress_ebook;

create or replace function private.queue_emails() returns trigger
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

create or replace function public.claim_emails(p_token text) returns jsonb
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

create or replace function private.club_turn(p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_used integer;
  v_limit integer := case p_kind when 'posts' then 5 when 'comments' then 30 else 20 end;
begin
  if private.is_guest() then
    raise exception using errcode = 'BW001', message = 'Đăng nhập để tham gia câu lạc bộ.';
  end if;
  perform 1 from public.profiles where id = auth.uid() for update;
  if p_kind <> 'reports' and exists (select 1 from public.club_bans where user_id = auth.uid()) then
    raise exception using errcode = 'BW001', message = 'Tài khoản này đang bị khóa quyền viết trong câu lạc bộ.';
  end if;
  insert into public.club_usage as u (user_id, day, posts, comments, reports)
  values (auth.uid(), private.club_today(), (p_kind = 'posts')::integer, (p_kind = 'comments')::integer, (p_kind = 'reports')::integer)
  on conflict (user_id, day) do update
    set posts = u.posts + excluded.posts, comments = u.comments + excluded.comments, reports = u.reports + excluded.reports
  returning case p_kind when 'posts' then u.posts when 'comments' then u.comments else u.reports end into v_used;
  if v_used > v_limit then
    raise exception using errcode = 'BW001', message = case p_kind
      when 'posts' then 'Mỗi ngày viết được tối đa 5 bài. Mai bạn viết tiếp nhé.'
      when 'comments' then 'Mỗi ngày viết được tối đa 30 bình luận. Mai bạn viết tiếp nhé.'
      else 'Hôm nay bạn đã báo cáo nhiều. Cửa hàng sẽ xem những nội dung đó.' end;
  end if;
end $$;

create or replace function public.change_tier(p_tier text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_profile public.profiles := private.current_profile();
  v_price integer := (select price from private.tier_info(p_tier));
begin
  if private.is_guest() then
    raise exception using errcode = 'BW001', message = 'Đăng nhập để đổi gói thành viên.';
  end if;
  if v_price is null then
    raise exception using errcode = 'BW001', message = 'Không có gói thành viên này.';
  end if;
  update public.profiles set tier = p_tier, started_at = now(),
    expires_at = case when p_tier = 'free' then null else now() + interval '30 days' end
  where id = v_profile.id;
  insert into public.membership_history (user_id, tier, price) values (v_profile.id, p_tier, v_price);
end $$;
commit;
