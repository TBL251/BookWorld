-- Limits for someone who wants to empty the shop, use up the day's emails or fill the database.

-- Stock ---------------------------------------------------------------------------------------------------------

-- place_order() has locked the profile, so two orders of one person cannot pass together. It answers a repeated
-- order before anything is inserted, so repeating stays safe. SQL run by the shop itself has no auth.uid() and no limit.
-- shortcut: a new guest session starts from zero, so this only slows someone down; ask guests for a CAPTCHA or an
-- account when it happens.
create function private.limit_open_orders() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_guest boolean := private.is_guest();
  v_limit integer := case when v_guest then 3 else 10 end;
begin
  if (select count(*) from public.orders where user_id = new.user_id and status = 'pending') >= v_limit then
    raise exception using errcode = 'BW001', message = case when v_guest
      then 'Khách chưa đăng nhập có tối đa 3 đơn chờ xác nhận. Chờ cửa hàng xác nhận, hủy bớt đơn, hoặc đăng nhập rồi đặt tiếp.'
      else 'Bạn đang có 10 đơn chờ xác nhận. Chờ cửa hàng xác nhận, hoặc hủy bớt đơn rồi đặt tiếp.' end;
  end if;
  return new;
end $$;
create trigger orders_limit_open before insert on public.orders
  for each row when (auth.uid() is not null) execute function private.limit_open_orders();

-- place_order() inserts all lines of one order together.
create function private.limit_order_size() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_guest boolean := private.is_guest();
  v_limit integer := case when v_guest then 10 else 30 end;
begin
  if (select sum(quantity) from added) > v_limit then
    raise exception using errcode = 'BW001', message = case when v_guest
      then 'Khách chưa đăng nhập đặt tối đa 10 cuốn mỗi đơn. Bớt sách trong giỏ, hoặc đăng nhập để đặt tới 30 cuốn.'
      else 'Mỗi đơn có tối đa 30 cuốn. Bớt sách trong giỏ, phần còn lại đặt thành đơn khác.' end;
  end if;
  return null;
end $$;
create trigger order_items_limit_size after insert on public.order_items
  referencing new table as added
  for each statement when (auth.uid() is not null) execute function private.limit_order_size();

revoke execute on function private.limit_open_orders(), private.limit_order_size() from public, anon, authenticated;

-- Emails --------------------------------------------------------------------------------------------------------

-- The same mailbox sends the sign-in codes, and it may send only so much a day. Past 50 emails about new orders for
-- an admin, or 20 for a customer, in 24 hours the order goes on without one.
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
    and (select count(*) from public.email_outbox e
      where e.user_id = p.id and e.kind <> 'admin_new' and e.created_at > now() - interval '24 hours') < 20
  on conflict do nothing;
  if v_kind = 'placed' then
    insert into public.email_outbox (order_id, user_id, kind)
    select new.order_id, a.user_id, 'admin_new' from public.admin_users a
    where (select count(*) from public.email_outbox e
      where e.user_id = a.user_id and e.kind = 'admin_new' and e.created_at > now() - interval '24 hours') < 50
    on conflict do nothing;
  end if;
  return null;
end $$;

-- The emails say nothing about the receiver, so the mailer does not get to know them.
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
  select jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'to', u.email, 'order', private.order_json(o) - 'recipient') order by c.id)
  into v_result
  from claimed c join public.orders o on o.id = c.order_id
    join public.profiles p on p.id = c.user_id join auth.users u on u.id = c.user_id
  where c.kind = 'admin_new' or p.order_emails;
  return coalesce(v_result, '[]');
end $$;

-- Clubs ---------------------------------------------------------------------------------------------------------

-- Three reports hide a post, so someone who may not write may not report either.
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
  if exists (select 1 from public.club_bans where user_id = auth.uid()) then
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

-- Size ----------------------------------------------------------------------------------------------------------

-- At most one row for each ebook. Before, any made-up id could hold 200 KB.
alter table public.reading_progress add constraint reading_progress_ebook
  foreign key (ebook_id) references public.ebook_texts (ebook_id);

-- Every change adds a line to the history.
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
  if p_tier = v_profile.tier then return; end if;
  -- The first line is the sign-up.
  if (select count(*) from public.membership_history
      where user_id = v_profile.id and not expired and changed_at > now() - interval '24 hours'
        and id > (select min(id) from public.membership_history where user_id = v_profile.id)) >= 10 then
    raise exception using errcode = 'BW001', message = 'Bạn đã đổi gói 10 lần trong 24 giờ qua. Mai bạn thử lại nhé.';
  end if;
  update public.profiles set tier = p_tier, started_at = now(),
    expires_at = case when p_tier = 'free' then null else now() + interval '30 days' end
  where id = v_profile.id;
  insert into public.membership_history (user_id, tier, price) values (v_profile.id, p_tier, v_price);
end $$;
