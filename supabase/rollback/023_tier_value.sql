-- Takes 023_tier_value.sql back. Tiers keep the days that were paid for; how many questions were asked today is lost.
begin;
create or replace function private.tier_info(p_tier text)
returns table (price integer, percent integer, point_rate integer, free_ship_share integer)
language sql immutable set search_path = '' as $$
  select t.price, t.percent, t.point_rate, t.free_ship_share
  from (values ('free', 0, 0, 10, 100), ('silver', 29000, 5, 12, 70), ('gold', 59000, 10, 15, 40), ('platinum', 99000, 15, 20, 0))
    as t (id, price, percent, point_rate, free_ship_share)
  where t.id = p_tier
$$;

create or replace function public.buy_tier(p_tier text, p_payment_id text, p_expected_price integer) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_profile public.profiles := private.current_profile();
  v_price integer := (select price from private.tier_info(p_tier));
  v_payer uuid;
  v_renewed boolean := p_tier = v_profile.tier;
  v_ends timestamptz := case when v_renewed then v_profile.expires_at else now() end + interval '30 days';
begin
  if private.is_guest() then
    raise exception using errcode = 'BW001', message = 'Đăng nhập để mua gói thành viên.';
  end if;
  if coalesce(v_price, 0) = 0 then
    raise exception using errcode = 'BW001', message = 'Không có gói thành viên này.';
  end if;
  if coalesce(p_payment_id, '') !~ '^GT-[0-9A-F]{8}$' then
    raise exception using errcode = 'BW001', message = 'Mã giao dịch chưa đúng. Tải lại trang rồi thử lại.';
  end if;
  select user_id into v_payer from public.membership_history where payment_id = p_payment_id;
  if v_payer = v_profile.id then return; end if;
  if v_payer is not null then
    raise exception using errcode = 'BW001', message = 'Mã giao dịch bị trùng. Tải lại trang rồi thử lại.';
  end if;
  if p_expected_price is distinct from v_price then
    raise exception using errcode = 'BW001', message = 'Giá gói vừa thay đổi. Tải lại trang rồi thử lại.';
  end if;
  if v_ends > now() + interval '365 days' then
    raise exception using errcode = 'BW001', message = 'Gói đã được gia hạn tối đa.';
  end if;
  perform private.tier_turn(v_profile.id);

  update public.profiles set tier = p_tier, started_at = case when v_renewed then started_at else now() end, expires_at = v_ends
  where id = v_profile.id;
  insert into public.membership_history (user_id, tier, price, payment_id) values (v_profile.id, p_tier, v_price, p_payment_id);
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
    'favorites', coalesce((
      select jsonb_agg(book_id order by created_at desc, book_id)
      from public.favorites where user_id = v_profile.id), '[]'),
    'isAdmin', private.is_admin(),
    'account', case when private.is_guest() then null else jsonb_build_object(
      'points', v_profile.points, 'tier', v_profile.tier,
      'startedAt', v_profile.started_at, 'expiresAt', v_profile.expires_at, 'orderEmails', v_profile.order_emails,
      'profile', jsonb_build_object('name', v_profile.name, 'phone', v_profile.phone, 'address', v_profile.address,
        'ward', v_profile.ward, 'provinceId', v_profile.province_id),
      'history', coalesce((
        select jsonb_agg(jsonb_build_object(
          'tier', h.tier, 'price', h.price, 'at', h.changed_at, 'expired', h.expired,
          'paymentId', h.payment_id) order by h.id desc)
        from public.membership_history h where h.user_id = v_profile.id), '[]')) end);
end $$;

drop function private.tier_quote(public.profiles, text);

create table public.assistant_usage (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  day date not null,
  used integer not null check (used >= 0)
);
alter table public.assistant_usage enable row level security;
-- No grants and no policies: only the function below touches it.
revoke all on public.assistant_usage from anon, authenticated;

create or replace function public.ask_assistant(p_spend boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_profile public.profiles := private.current_profile();
  v_limit integer := case v_profile.tier when 'free' then 3 when 'silver' then 10 when 'gold' then 25 end;
  v_today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_used integer;
begin
  if private.is_guest() then
    raise exception using errcode = 'BW001', message = 'Đăng nhập để hỏi Trợ lý tìm sách.';
  end if;
  select used into v_used from public.assistant_usage where user_id = v_profile.id and day = v_today;
  v_used := coalesce(v_used, 0);
  if p_spend then
    if v_used >= v_limit then
      raise exception using errcode = 'BW001', message = 'Bạn đã dùng hết lượt hỏi hôm nay. Lượt mới có sau 0 giờ, hoặc đổi gói để hỏi thêm.';
    end if;
    v_used := v_used + 1;
    insert into public.assistant_usage values (v_profile.id, v_today, v_used)
    on conflict (user_id) do update set day = excluded.day, used = excluded.used;
  end if;
  return jsonb_build_object('used', v_used, 'limit', v_limit);
end $$;
commit;
