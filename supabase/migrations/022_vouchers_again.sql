-- Vouchers that come back after some days, and free delivery that a voucher cannot take away.

alter table public.promo_codes
  -- Only orders of that many last days count against per_user_limit. Without it they count for ever.
  add column per_user_days integer check (per_user_days between 1 and 365),
  add constraint promo_codes_days_need_limit check (per_user_days is null or per_user_limit is not null);

create or replace function private.promo_refusal(p_promo public.promo_codes, p_subtotal bigint, p_user uuid) returns text
language plpgsql stable set search_path = '' as $$
declare
  v_code text := p_promo.code;
  -- Reading a profile does not end a tier whose time has passed.
  v_tier text := coalesce((select case when expires_at <= now() then 'free' else tier end from public.profiles where id = p_user), 'free');
  -- The order that used the last turn, while it still counts: of a code for two orders the second newest one.
  v_last timestamptz := (
    select created_at from public.orders
    where p_promo.per_user_limit is not null and user_id = p_user and code = v_code and status <> 'cancelled'
      and (p_promo.per_user_days is null or created_at > now() - make_interval(days => p_promo.per_user_days))
    order by created_at desc offset p_promo.per_user_limit - 1 limit 1);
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
  elsif v_last is not null and p_promo.per_user_days is null then
    return v_code || ' chỉ dùng được ' || p_promo.per_user_limit || ' lần cho mỗi người, bạn đã dùng hết.';
  elsif v_last is not null then
    -- The minute after it, because the seconds are not shown.
    return v_code || ' dùng được ' || p_promo.per_user_limit || ' lần mỗi ' || p_promo.per_user_days || ' ngày. Bạn dùng lại được từ '
      || to_char((v_last + make_interval(days => p_promo.per_user_days, mins => 1)) at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI "ngày" FMDD/FMMM/YYYY') || '.';
  elsif p_subtotal < p_promo.min_order then
    return v_code || ' cần tổng tiền hàng từ ' || replace(to_char(p_promo.min_order, 'FM999,999,999'), ',', '.') || 'đ.';
  end if;
  return null;
end $$;

create or replace function public.my_vouchers() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'code', p.code, 'kind', p.kind, 'value', p.value, 'maxDiscount', p.max_discount, 'minOrder', p.min_order,
      'firstOrderOnly', p.first_order_only, 'minTier', p.min_tier, 'title', p.title, 'startsAt', p.starts_at,
      'expiresAt', p.expires_at, 'perUserLimit', p.per_user_limit, 'perUserDays', p.per_user_days,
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
      'perUserLimit', per_user_limit, 'perUserDays', per_user_days) order by code) from public.promo_codes), '[]');
end $$;

create or replace function public.admin_save_promo(p_promo jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  -- A page opened before this release does not know these. Taking them for empty would open a code to everyone.
  if not p_promo ?& array['title', 'isPublic', 'startsAt', 'minTier', 'perUserLimit', 'perUserDays'] then
    raise exception using errcode = 'BW001', message = 'Trang vừa có bản mới. Tải lại trang rồi lưu lại.';
  end if;
  insert into public.promo_codes as p (code, kind, value, max_discount, min_order, first_order_only, usage_limit, active, expires_at,
    title, is_public, starts_at, min_tier, per_user_limit, per_user_days)
  values (upper(trim(p_promo ->> 'code')), p_promo ->> 'kind', (p_promo ->> 'value')::integer,
    (p_promo ->> 'maxDiscount')::integer, (p_promo ->> 'minOrder')::integer, (p_promo ->> 'firstOrderOnly')::boolean,
    (p_promo ->> 'usageLimit')::integer, (p_promo ->> 'active')::boolean, (p_promo ->> 'expiresAt')::timestamptz,
    trim(p_promo ->> 'title'), (p_promo ->> 'isPublic')::boolean, (p_promo ->> 'startsAt')::timestamptz, p_promo ->> 'minTier',
    (p_promo ->> 'perUserLimit')::integer, (p_promo ->> 'perUserDays')::integer)
  on conflict (code) do update set kind = excluded.kind, value = excluded.value, max_discount = excluded.max_discount,
    min_order = excluded.min_order, first_order_only = excluded.first_order_only, usage_limit = excluded.usage_limit,
    active = excluded.active, expires_at = excluded.expires_at, title = excluded.title, is_public = excluded.is_public,
    starts_at = excluded.starts_at, min_tier = excluded.min_tier, per_user_limit = excluded.per_user_limit, per_user_days = excluded.per_user_days;
exception
  when check_violation or not_null_violation or data_exception then
    raise exception using errcode = 'BW001', message = 'Thông tin mã giảm giá chưa hợp lệ. Kiểm tra lại từng ô.';
end $$;

create or replace function public.place_order(
  p_id text, p_items jsonb, p_code text, p_use_points boolean, p_expected_total integer, p_recipient jsonb,
  p_payment_method text default 'cod', p_province_id text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_profile public.profiles := private.current_profile();
  v_order public.orders;
  v_promo public.promo_codes;
  v_items integer;
  v_percent integer;
  v_rate integer;
  v_share integer;
  v_subtotal bigint;
  v_member integer;
  v_code_discount integer := 0;
  v_rest integer;
  v_blocks integer := 0;
  v_goods integer;
  -- With a province the address is only the house number and street.
  v_shortest_address integer := case when p_province_id is null then 10 else 3 end;
  v_zone public.shipping_zones;
  v_province text;
  v_fee integer := 0;
  v_sale bigint;
  v_deal record;
  v_left integer;
  v_today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  select * into v_order from public.orders where id = p_id;
  if found then
    if v_order.user_id = v_profile.id then return private.order_json(v_order); end if;
    raise exception using errcode = 'BW001', message = 'Mã đơn bị trùng. Tải lại trang rồi đặt lại.';
  end if;
  -- After the answer to a repeated order, which a guest may have placed before this release.
  if private.is_guest() then
    raise exception using errcode = 'BW001', message = 'Đăng nhập để đặt hàng.';
  end if;

  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception using errcode = 'BW001', message = 'Giỏ hàng đang trống. Có thể bạn đã đặt đơn này ở tab khác.';
  end if;
  if p_payment_method is null or p_payment_method not in ('cod', 'qr') then
    raise exception using errcode = 'BW001', message = 'Chọn cách thanh toán.';
  end if;
  if char_length(trim(coalesce(p_recipient ->> 'name', ''))) not between 1 and 200
    or regexp_replace(coalesce(p_recipient ->> 'phone', ''), '[\s.-]', '', 'g') !~ '^(0|\+84)[35789]\d{8}$'
    or char_length(trim(coalesce(p_recipient ->> 'address', '')))
      not between v_shortest_address and 200
    or (p_province_id is not null and char_length(trim(coalesce(p_recipient ->> 'ward', ''))) not between 2 and 100)
    or char_length(coalesce(p_recipient ->> 'note', '')) > 200 then
    raise exception using errcode = 'BW001', message = 'Thông tin người nhận chưa đúng. Kiểm tra lại từng ô.';
  end if;

  if p_province_id is not null then
    select name into v_province from public.provinces where id = p_province_id;
    select z.* into v_zone from public.shipping_zones z join public.provinces p on p.zone_id = z.id where p.id = p_province_id;
    if v_zone.id is null then
      raise exception using errcode = 'BW001', message = 'Chọn tỉnh hoặc thành phố nhận hàng.';
    end if;
  end if;

  create temporary table if not exists pg_temp.wanted (
    book_id text primary key, quantity integer not null, unit_price integer, flash_sale_id bigint) on commit drop;
  truncate pg_temp.wanted;
  insert into pg_temp.wanted
  select item ->> 'bookId', (item ->> 'quantity')::integer from jsonb_array_elements(p_items) as item;
  select count(*) into v_items from pg_temp.wanted;

  perform 1 from public.books b join pg_temp.wanted w on w.book_id = b.id order by b.id for update of b;
  if exists (select 1 from public.books b join pg_temp.wanted w on w.book_id = b.id where not b.is_active) then
    raise exception using errcode = 'BW001', message = 'Một số sách trong giỏ không còn bán. Bỏ khỏi giỏ rồi đặt tiếp.';
  end if;
  if (select count(*) from public.books b join pg_temp.wanted w on w.book_id = b.id
      where w.quantity > 0 and b.sold + w.quantity <= b.stock) <> v_items then
    raise exception using errcode = 'BW001',
      message = 'Một số sách không còn đủ số lượng. Chỉnh lại giỏ hàng rồi đặt tiếp.';
  end if;

  update pg_temp.wanted w set unit_price = b.price from public.books b where b.id = w.book_id;
  -- Two sales never run at once. A deal that is not below the normal price is none.
  select id into v_sale from public.flash_sales where active and starts_at <= now() and ends_at > now();
  for v_deal in
    select i.book_id, i.sale_price, i.slots - i.sold as slots_left, i.per_user_limit, b.title, w.quantity
    from public.flash_sale_items i join pg_temp.wanted w on w.book_id = i.book_id join public.books b on b.id = i.book_id
    where i.sale_id = v_sale and i.sale_price < b.price
    order by i.book_id for update of i
  loop
    v_left := least(v_deal.slots_left, v_deal.per_user_limit - private.flash_bought(v_sale, v_deal.book_id, v_profile.id));
    -- Nothing left for this person: the normal price.
    continue when v_left <= 0;
    -- All copies of a book in one order have the same price.
    if v_left < v_deal.quantity then
      raise exception using errcode = 'BW001', message = v_deal.title || ' chỉ còn ' || v_left || ' suất giá flash sale cho bạn. Giảm số lượng rồi đặt tiếp.';
    end if;
    update public.flash_sale_items set sold = sold + v_deal.quantity where sale_id = v_sale and book_id = v_deal.book_id;
    update pg_temp.wanted set unit_price = v_deal.sale_price, flash_sale_id = v_sale where book_id = v_deal.book_id;
  end loop;

  select sum(unit_price::bigint * quantity) into v_subtotal from pg_temp.wanted;

  select percent, point_rate, free_ship_share into v_percent, v_rate, v_share from private.tier_info(v_profile.tier);
  v_member := v_subtotal * v_percent / 100;
  v_rest := v_subtotal - v_member;

  if trim(coalesce(p_code, '')) <> '' then
    v_promo := private.find_promo(p_code, v_subtotal, v_profile.id, true);
    v_code_discount := case v_promo.kind
      when 'percent' then least(coalesce(v_promo.max_discount, v_rest), v_rest::bigint * v_promo.value / 100)
      else least(v_promo.value, v_rest) end;
    update public.promo_codes set used_count = used_count + 1 where code = v_promo.code;
  end if;
  v_rest := v_rest - v_code_discount;

  if p_use_points then
    v_blocks := least(v_profile.points / 100, v_rest / 5000);
  end if;
  v_goods := v_rest - v_blocks * 1000;
  -- Added last: no discount applies to it and it earns no points. A code or points never cost someone the free delivery.
  if v_zone.id is not null and v_subtotal - v_member < v_zone.free_from * v_share / 100 then v_fee := v_zone.fee; end if;

  if v_goods + v_fee is distinct from p_expected_total then
    raise exception using errcode = 'BW001',
      message = 'Giá vừa thay đổi. Tải lại trang, xem lại tổng cộng rồi xác nhận.';
  end if;

  update public.books b set sold = b.sold + w.quantity from pg_temp.wanted w where w.book_id = b.id;
  insert into public.orders (id, user_id, subtotal, member_discount, code_discount, points_used, points_discount,
    shipping_fee, total, points_earned, code, tier, recipient, payment_method, province_id, expected_from, expected_to)
  values (p_id, v_profile.id, v_subtotal, v_member, v_code_discount, v_blocks * 100, v_blocks * 1000,
    v_fee, v_goods + v_fee, (v_goods::bigint * v_rate / 10000)::integer, coalesce(v_promo.code, ''),
    v_profile.tier,
    jsonb_build_object('name', trim(p_recipient ->> 'name'), 'phone', p_recipient ->> 'phone',
      'address', trim(p_recipient ->> 'address'), 'note', coalesce(p_recipient ->> 'note', ''))
      || case when v_province is null then '{}'
        else jsonb_build_object('ward', trim(p_recipient ->> 'ward'), 'province', v_province) end,
    p_payment_method, p_province_id, v_today + v_zone.days_min, v_today + v_zone.days_max)
  returning * into v_order;
  insert into public.order_items (order_id, book_id, title, unit_price, quantity, flash_sale_id, list_price)
  select p_id, b.id, b.title, w.unit_price, w.quantity, w.flash_sale_id, case when w.flash_sale_id is not null then b.price end
  from public.books b join pg_temp.wanted w on w.book_id = b.id;
  insert into public.order_events (order_id, status, payment_status, actor)
  values (p_id, v_order.status, v_order.payment_status, 'customer');
  -- Points earned arrive with the delivery.
  update public.profiles set points = points - v_order.points_used where id = v_profile.id;
  delete from public.cart_items where user_id = v_profile.id;

  return private.order_json(v_order);
end $$;

-- Less for everyone, so that the codes of the tiers are worth something.
update public.promo_codes set title = 'Giảm 10%, tối đa 10.000đ', max_discount = 10000, per_user_limit = 1, per_user_days = 30
where code = 'BOOK10';
update public.promo_codes set per_user_days = 30 where code = 'PLATINUM60' and per_user_limit is not null;
-- An admin may have made a code of the same name already.
insert into public.promo_codes (code, kind, value, min_order, title, is_public, min_tier, per_user_limit, per_user_days) values
  ('SILVER25', 'fixed', 25000, 50000, 'Quà gói Silver', true, 'silver', 1, 30),
  ('GOLD40', 'fixed', 40000, 200000, 'Quà gói Gold', true, 'gold', 1, 30)
on conflict (code) do nothing;
-- Replaced by the two above. Still good for pages that were open before; switched off once the site has changed.
update public.promo_codes set is_public = false where code in ('SILVER15', 'GOLD30');
