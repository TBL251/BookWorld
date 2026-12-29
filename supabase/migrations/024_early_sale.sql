-- Gold and Platinum get into a flash sale before the others, for half of the slots.

-- Another result type needs a new function. Those that call it look it up by name, so they go on working.
drop function private.tier_info(text);
create function private.tier_info(p_tier text)
returns table (price integer, percent integer, point_rate integer, free_ship_share integer, early_minutes integer)
language sql immutable set search_path = '' as $$
  select t.price, t.percent, t.point_rate, t.free_ship_share, t.early_minutes
  from (values ('free', 0, 0, 10, 100, 0), ('silver', 15000, 5, 20, 70, 0), ('gold', 39000, 10, 30, 40, 30), ('platinum', 89000, 15, 40, 0, 120))
    as t (id, price, percent, point_rate, free_ship_share, early_minutes)
  where t.id = p_tier
$$;
revoke execute on function private.tier_info(text) from public, anon, authenticated;

-- The sale that is open to someone who gets in that many minutes early. Only the first one that has not ended: while one
-- runs, nobody is in the next. `flash_sale` goes by the same rule.
create function private.open_sale(p_early integer, p_at timestamptz) returns setof public.flash_sales
language sql stable set search_path = '' as $$
  select * from (
    select * from public.flash_sales where active and ends_at > p_at order by starts_at limit 1) s
  where starts_at - make_interval(mins => p_early) <= p_at
$$;
revoke execute on function private.open_sale(integer, timestamptz) from public, anon, authenticated;

-- The sale that is running, or the next one within 24 hours. `opensAt` is when it opens to the caller. `mine` is how many
-- copies the caller can still get at the sale price, by the same rule as place_order. The two for the early time are null
-- for those who have none. The clock of the server comes along, because that of a visitor may be wrong.
create or replace function public.flash_sale() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('now', now(), 'sale', (
    select jsonb_build_object('id', s.id, 'title', s.title, 'startsAt', s.starts_at, 'endsAt', s.ends_at,
      'opensAt', s.starts_at - make_interval(mins => me.early), 'items', coalesce((
        select jsonb_agg(jsonb_build_object(
            'bookId', i.book_id, 'price', i.sale_price, 'slots', i.slots, 'left', least(i.slots - i.sold, b.stock - b.sold),
            'perUserLimit', i.per_user_limit,
            'mine', greatest(least(i.slots - i.sold, i.per_user_limit - n.bought), 0),
            'earlyLeft', case when me.early > 0 then greatest(least(i.slots / 2 - i.sold, b.stock - b.sold), 0) end,
            'earlyMine', case when me.early > 0 then greatest(least(i.slots / 2 - i.sold, i.per_user_limit - n.bought), 0) end)
          -- The best deals first, those that are gone last.
          order by least(i.slots - i.sold, b.stock - b.sold) <= 0, i.sale_price::numeric / b.price, i.book_id)
        from public.flash_sale_items i join public.books b on b.id = i.book_id,
          lateral (select private.flash_bought(s.id, i.book_id, auth.uid()) as bought) n
        where i.sale_id = s.id and b.is_active and i.sale_price < b.price), '[]'))
    from public.flash_sales s,
      -- Reading a profile does not end a tier whose time has passed.
      (select t.early_minutes as early from private.tier_info(coalesce(
        (select case when expires_at <= now() then 'free' else tier end from public.profiles where id = auth.uid()), 'free')) t) me
    where s.active and s.ends_at > now() and s.starts_at <= now() + interval '24 hours'
    order by s.starts_at limit 1))
$$;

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
  v_early integer;
  v_sale bigint;
  v_starts timestamptz;
  v_deal record;
  v_mine integer;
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
  select percent, point_rate, free_ship_share, early_minutes into v_percent, v_rate, v_share, v_early from private.tier_info(v_profile.tier);
  -- A deal that is not below the normal price is none.
  select id, starts_at into v_sale, v_starts from private.open_sale(v_early, now());
  for v_deal in
    select i.book_id, i.sale_price, case when v_starts > now() then i.slots / 2 else i.slots end - i.sold as slots_left, i.per_user_limit, b.title, w.quantity
    from public.flash_sale_items i join pg_temp.wanted w on w.book_id = i.book_id join public.books b on b.id = i.book_id
    where i.sale_id = v_sale and i.sale_price < b.price
    order by i.book_id for update of i
  loop
    v_mine := v_deal.per_user_limit - private.flash_bought(v_sale, v_deal.book_id, v_profile.id);
    v_left := least(v_deal.slots_left, v_mine);
    -- Nothing left for this person: the normal price.
    continue when v_left <= 0;
    -- All copies of a book in one order have the same price.
    if v_left < v_deal.quantity and v_starts > now() and v_left < v_mine then
      raise exception using errcode = 'BW001', message = v_deal.title || ' chỉ còn ' || v_left || ' suất vào sớm. Giảm số lượng, hoặc chờ mở bán chung lúc '
        || to_char(v_starts at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI "ngày" FMDD/FMMM') || '.';
    elsif v_left < v_deal.quantity then
      raise exception using errcode = 'BW001', message = v_deal.title || ' chỉ còn ' || v_left || ' suất giá flash sale cho bạn. Giảm số lượng rồi đặt tiếp.';
    end if;
    update public.flash_sale_items set sold = sold + v_deal.quantity where sale_id = v_sale and book_id = v_deal.book_id;
    update pg_temp.wanted set unit_price = v_deal.sale_price, flash_sale_id = v_sale where book_id = v_deal.book_id;
  end loop;

  select sum(unit_price::bigint * quantity) into v_subtotal from pg_temp.wanted;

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

create or replace function public.admin_flash_sales() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_early integer := (select early_minutes from private.tier_info('platinum'));
begin
  perform private.require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', s.id, 'title', s.title, 'startsAt', s.starts_at, 'endsAt', s.ends_at, 'active', s.active,
      'status', case when s.ends_at <= now() then 'ended' when not s.active then 'stopped' when s.starts_at <= now() then 'running'
        when s.starts_at - make_interval(mins => v_early) <= now() then 'early' else 'planned' end,
      'items', coalesce((
        select jsonb_agg(jsonb_build_object(
          'bookId', i.book_id, 'title', b.title, 'price', i.sale_price, 'listPrice', b.price, 'slots', i.slots, 'sold', i.sold,
          'perUserLimit', i.per_user_limit) order by b.title)
        from public.flash_sale_items i join public.books b on b.id = i.book_id where i.sale_id = s.id), '[]'))
    order by s.starts_at desc, s.id desc)
    from (select * from public.flash_sales order by starts_at desc, id desc limit 50) s), '[]');
end $$;

-- Without a start, or with one that has passed, the sale begins now. From the moment
-- Platinum may get in it can only be stopped: the slots that are sold by then would be counted anew.
create or replace function public.admin_save_flash_sale(p_sale jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_id bigint := (p_sale ->> 'id')::bigint;
  v_items jsonb := p_sale -> 'items';
  v_starts timestamptz := greatest(coalesce((p_sale ->> 'startsAt')::timestamptz, now()), now());
  v_sale public.flash_sales;
  v_wrong text;
begin
  perform private.require_admin();
  if jsonb_typeof(v_items) is distinct from 'array' or jsonb_array_length(v_items) not between 1 and 50 then
    raise exception using errcode = 'BW001', message = 'Chọn từ 1 đến 50 cuốn cho đợt này.';
  end if;
  -- Books before the sale, like an order does. The other way round, someone who orders at the moment the sale begins
  -- and this function would wait for each other.
  perform 1 from public.books
  where id in (select item ->> 'bookId' from jsonb_array_elements(v_items) as item)
    or id in (select book_id from public.flash_sale_items where sale_id = v_id)
  order by id for update;

  if v_id is not null then
    select * into v_sale from public.flash_sales where id = v_id for update;
    if not found then
      raise exception using errcode = 'BW001', message = 'Không tìm thấy đợt này.';
    elsif not v_sale.active or v_sale.starts_at <= clock_timestamp() then
      raise exception using errcode = 'BW001', message = 'Đợt này đã bắt đầu hoặc đã dừng nên không sửa được nữa. Tạo đợt mới.';
    elsif v_sale.starts_at - make_interval(mins => (select early_minutes from private.tier_info('platinum'))) <= clock_timestamp() then
      raise exception using errcode = 'BW001', message = 'Đợt này đã vào giờ mở sớm cho Platinum nên không sửa được nữa. Dừng rồi tạo đợt mới.';
    end if;
  end if;

  select case
      when b.id is null or not b.is_active then 'Có cuốn không còn bán trong đợt này.'
      when (item ->> 'price')::integer >= b.price then 'Giá sale của ' || b.title || ' phải thấp hơn giá đang bán.'
      else b.title || ' chỉ còn ' || b.stock - b.sold || ' cuốn, không đủ cho ' || (item ->> 'slots') || ' suất.' end
  into v_wrong
  from jsonb_array_elements(v_items) as item left join public.books b on b.id = item ->> 'bookId'
  where b.id is null or not b.is_active or (item ->> 'price')::integer >= b.price or (item ->> 'slots')::integer > b.stock - b.sold
  limit 1;
  if v_wrong is not null then
    raise exception using errcode = 'BW001', message = v_wrong;
  end if;

  if v_id is null then
    insert into public.flash_sales (title, starts_at, ends_at)
    values (trim(p_sale ->> 'title'), v_starts, (p_sale ->> 'endsAt')::timestamptz) returning id into v_id;
  else
    update public.flash_sales set title = trim(p_sale ->> 'title'), starts_at = v_starts, ends_at = (p_sale ->> 'endsAt')::timestamptz
    where id = v_id;
    delete from public.flash_sale_items where sale_id = v_id;
  end if;
  insert into public.flash_sale_items (sale_id, book_id, sale_price, slots, per_user_limit)
  select v_id, item ->> 'bookId', (item ->> 'price')::integer, (item ->> 'slots')::integer, (item ->> 'perUserLimit')::integer
  from jsonb_array_elements(v_items) as item;
exception
  when exclusion_violation then
    raise exception using errcode = 'BW001', message = 'Trùng giờ với một đợt khác. Chọn giờ khác, hoặc dừng đợt kia trước.';
  when unique_violation then
    raise exception using errcode = 'BW001', message = 'Mỗi cuốn chỉ chọn một lần trong một đợt.';
  when check_violation or not_null_violation or data_exception then
    raise exception using errcode = 'BW001', message = 'Thông tin đợt sale chưa hợp lệ. Đợt dài tối đa 7 ngày; giá, số suất và giới hạn là số nguyên dương.';
end $$;

-- Pages from before 023 are gone by now.
drop function public.ask_assistant(boolean);
-- Replaced in 022.
update public.promo_codes set active = false where code in ('SILVER15', 'GOLD30');
