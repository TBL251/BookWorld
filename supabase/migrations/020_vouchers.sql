-- Codes that customers can see: some for everyone, some for a tier, each with its own limits.

alter table public.promo_codes
  add column title text not null default '' check (char_length(title) <= 80),
  -- Otherwise only someone who was told the code can use it.
  add column is_public boolean not null default false,
  add column starts_at timestamptz,
  add column min_tier text not null default 'free' check (min_tier in ('free', 'silver', 'gold', 'platinum')),
  -- Orders of one person that use the code, without cancelled ones.
  add column per_user_limit integer check (per_user_limit > 0),
  add constraint promo_codes_period check (starts_at < expires_at);

-- Why this person cannot use the code, or null. The list of vouchers and the order ask the same function, so they never
-- disagree. The site gives some of these reasons too, in the same words: src/services/pricing.ts.
-- Without a subtotal it does not look at the amount.
create function private.promo_refusal(p_promo public.promo_codes, p_subtotal bigint, p_user uuid) returns text
language plpgsql stable set search_path = '' as $$
declare
  v_code text := p_promo.code;
  -- Reading a profile does not end a tier whose time has passed.
  v_tier text := coalesce((select case when expires_at <= now() then 'free' else tier end from public.profiles where id = p_user), 'free');
begin
  if v_code is null or not p_promo.active then
    return 'Không có mã này. Kiểm tra lại chính tả.';
  elsif p_promo.starts_at > now() then
    return v_code || ' dùng được từ ' || to_char(p_promo.starts_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI "ngày" FMDD/FMMM/YYYY') || '.';
  elsif p_promo.expires_at <= now() then
    return v_code || ' đã hết hạn.';
  elsif p_promo.used_count >= p_promo.usage_limit then
    return v_code || ' đã hết lượt dùng.';
  elsif (select price from private.tier_info(v_tier)) < (select price from private.tier_info(p_promo.min_tier)) then
    return v_code || ' dành cho gói ' || initcap(p_promo.min_tier) || case when p_promo.min_tier = 'platinum' then '.' else ' trở lên.' end;
  elsif p_promo.first_order_only
    and exists (select 1 from public.orders where user_id = p_user and status <> 'cancelled') then
    return v_code || ' chỉ dùng cho đơn đầu tiên.';
  elsif p_promo.per_user_limit <= (
      select count(*) from public.orders where user_id = p_user and code = v_code and status <> 'cancelled') then
    return v_code || ' chỉ dùng được ' || p_promo.per_user_limit || ' lần cho mỗi người, bạn đã dùng hết.';
  elsif p_subtotal < p_promo.min_order then
    return v_code || ' cần tổng tiền hàng từ ' || replace(to_char(p_promo.min_order, 'FM999,999,999'), ',', '.') || 'đ.';
  end if;
  return null;
end $$;

create or replace function private.find_promo(p_code text, p_subtotal bigint, p_user uuid, p_lock boolean) returns public.promo_codes
language plpgsql security definer set search_path = '' as $$
declare
  v_code text := upper(trim(coalesce(p_code, '')));
  v_promo public.promo_codes;
  v_refusal text;
begin
  if p_lock then
    select * into v_promo from public.promo_codes where code = v_code for update;
  else
    select * into v_promo from public.promo_codes where code = v_code;
  end if;
  v_refusal := private.promo_refusal(v_promo, p_subtotal, p_user);
  if v_refusal is not null then
    raise exception using errcode = 'BW001', message = v_refusal;
  end if;
  return v_promo;
end $$;

create or replace function public.check_promo(p_code text, p_subtotal integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_promo public.promo_codes;
begin
  if private.is_guest() then
    raise exception using errcode = 'BW001', message = 'Đăng nhập để đặt hàng.';
  end if;
  v_promo := private.find_promo(p_code, p_subtotal, auth.uid(), false);
  return jsonb_build_object('code', v_promo.code, 'kind', v_promo.kind, 'value', v_promo.value,
    'maxDiscount', v_promo.max_discount, 'minOrder', v_promo.min_order, 'firstOrderOnly', v_promo.first_order_only,
    'minTier', v_promo.min_tier);
end $$;

-- For guests too, who can look before they sign in.
create function public.my_vouchers() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'code', p.code, 'kind', p.kind, 'value', p.value, 'maxDiscount', p.max_discount, 'minOrder', p.min_order,
      'firstOrderOnly', p.first_order_only, 'minTier', p.min_tier, 'title', p.title, 'startsAt', p.starts_at,
      'expiresAt', p.expires_at, 'perUserLimit', p.per_user_limit,
      -- greatest() alone would make 0 of "no limit".
      'left', case when p.usage_limit is not null then greatest(p.usage_limit - p.used_count, 0) end,
      'refusal', private.promo_refusal(p, null, auth.uid()))
    order by (select price from private.tier_info(p.min_tier)), p.code), '[]')
  from public.promo_codes p
  where p.is_public and p.active and (p.expires_at is null or p.expires_at > now())
$$;

create or replace function public.admin_promos() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object(
      'code', code, 'kind', kind, 'value', value, 'maxDiscount', max_discount, 'minOrder', min_order,
      'firstOrderOnly', first_order_only, 'usageLimit', usage_limit, 'usedCount', used_count, 'active', active,
      'expiresAt', expires_at, 'title', title, 'isPublic', is_public, 'startsAt', starts_at, 'minTier', min_tier,
      'perUserLimit', per_user_limit) order by code) from public.promo_codes), '[]');
end $$;

create or replace function public.admin_save_promo(p_promo jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  -- A page opened before this release does not know these. Taking them for empty would open a code to everyone.
  if not p_promo ?& array['title', 'isPublic', 'startsAt', 'minTier', 'perUserLimit'] then
    raise exception using errcode = 'BW001', message = 'Trang vừa có bản mới. Tải lại trang rồi lưu lại.';
  end if;
  insert into public.promo_codes as p (code, kind, value, max_discount, min_order, first_order_only, usage_limit, active, expires_at,
    title, is_public, starts_at, min_tier, per_user_limit)
  values (upper(trim(p_promo ->> 'code')), p_promo ->> 'kind', (p_promo ->> 'value')::integer,
    (p_promo ->> 'maxDiscount')::integer, (p_promo ->> 'minOrder')::integer, (p_promo ->> 'firstOrderOnly')::boolean,
    (p_promo ->> 'usageLimit')::integer, (p_promo ->> 'active')::boolean, (p_promo ->> 'expiresAt')::timestamptz,
    trim(p_promo ->> 'title'), (p_promo ->> 'isPublic')::boolean, (p_promo ->> 'startsAt')::timestamptz, p_promo ->> 'minTier',
    (p_promo ->> 'perUserLimit')::integer)
  on conflict (code) do update set kind = excluded.kind, value = excluded.value, max_discount = excluded.max_discount,
    min_order = excluded.min_order, first_order_only = excluded.first_order_only, usage_limit = excluded.usage_limit,
    active = excluded.active, expires_at = excluded.expires_at, title = excluded.title, is_public = excluded.is_public,
    starts_at = excluded.starts_at, min_tier = excluded.min_tier, per_user_limit = excluded.per_user_limit;
exception
  when check_violation or not_null_violation or data_exception then
    raise exception using errcode = 'BW001', message = 'Thông tin mã giảm giá chưa hợp lệ. Kiểm tra lại từng ô.';
end $$;

revoke execute on function private.promo_refusal(public.promo_codes, bigint, uuid) from public, anon, authenticated;
revoke execute on function public.my_vouchers() from public;
grant execute on function public.my_vouchers() to anon, authenticated;

update public.promo_codes set title = 'Giảm 10% mọi đơn', is_public = true where code = 'BOOK10';
update public.promo_codes set title = 'Quà cho đơn đầu tiên', is_public = true where code = 'NEWMEMBER';
-- An admin may have made a code of the same name already.
insert into public.promo_codes (code, kind, value, min_order, title, is_public, min_tier, per_user_limit) values
  ('SILVER15', 'fixed', 15000, 100000, 'Quà gói Silver', true, 'silver', 1),
  ('GOLD30', 'fixed', 30000, 150000, 'Quà gói Gold', true, 'gold', 1),
  ('PLATINUM60', 'fixed', 60000, 200000, 'Quà gói Platinum', true, 'platinum', 1)
on conflict (code) do nothing;
