-- Takes 021_flash_sales.sql back. Stop every sale first, so that nobody is shown a price that no longer counts.
-- Orders keep what was paid; which lines were deals, and at what normal price, is lost.
begin;
create or replace function private.order_json(o public.orders) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'id', o.id, 'createdAt', o.created_at, 'subtotal', o.subtotal, 'memberDiscount', o.member_discount,
    'codeDiscount', o.code_discount, 'pointsUsed', o.points_used, 'pointsDiscount', o.points_discount,
    'total', o.total, 'pointsEarned', o.points_earned, 'code', o.code, 'tier', o.tier, 'recipient', o.recipient,
    'status', o.status, 'paymentMethod', o.payment_method, 'paymentStatus', o.payment_status, 'paidAt', o.paid_at,
    'shippingFee', o.shipping_fee, 'trackingCode', o.tracking_code,
    'expectedFrom', o.expected_from, 'expectedTo', o.expected_to,
    'lines', coalesce((
      select jsonb_agg(jsonb_build_object(
        'bookId', i.book_id, 'title', i.title, 'unitPrice', i.unit_price, 'quantity', i.quantity) order by i.book_id)
      from public.order_items i where i.order_id = o.id), '[]'),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
        'status', e.status, 'paymentStatus', e.payment_status, 'step', e.step, 'note', e.note, 'actor', e.actor, 'at', e.created_at)
        order by e.id)
      from public.order_events e where e.order_id = o.id), '[]'))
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

  create temporary table if not exists pg_temp.wanted (book_id text primary key, quantity integer not null) on commit drop;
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

  select sum(b.price::bigint * w.quantity) into v_subtotal
  from public.books b join pg_temp.wanted w on w.book_id = b.id;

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
  -- Added last: no discount applies to it and it earns no points.
  if v_zone.id is not null and v_goods < v_zone.free_from * v_share / 100 then v_fee := v_zone.fee; end if;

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
  insert into public.order_items (order_id, book_id, title, unit_price, quantity)
  select p_id, b.id, b.title, b.price, w.quantity from public.books b join pg_temp.wanted w on w.book_id = b.id;
  insert into public.order_events (order_id, status, payment_status, actor)
  values (p_id, v_order.status, v_order.payment_status, 'customer');
  -- Points earned arrive with the delivery.
  update public.profiles set points = points - v_order.points_used where id = v_profile.id;
  delete from public.cart_items where user_id = v_profile.id;

  return private.order_json(v_order);
end $$;

create or replace function private.cancel_order(p_order public.orders, p_actor text, p_note text, p_return_points boolean)
returns public.orders
language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders;
begin
  if p_return_points and p_order.points_used > 0 then
    update public.profiles set points = points + p_order.points_used where id = p_order.user_id;
  end if;
  perform 1 from public.books b join public.order_items i on i.book_id = b.id
  where i.order_id = p_order.id order by b.id for update of b;
  update public.books b set sold = b.sold - i.quantity
  from public.order_items i where i.order_id = p_order.id and i.book_id = b.id;
  update public.promo_codes set used_count = greatest(used_count - 1, 0) where code = p_order.code;

  update public.orders set status = 'cancelled',
    payment_status = case payment_status when 'paid' then 'refunded' else payment_status end
  where id = p_order.id returning * into v_order;
  insert into public.order_events (order_id, status, payment_status, actor, note)
  values (v_order.id, v_order.status, v_order.payment_status, p_actor, p_note);
  return v_order;
end $$;

drop function public.flash_sale(), public.admin_flash_sales(), public.admin_save_flash_sale(jsonb), public.admin_stop_flash_sale(bigint);
drop function private.flash_bought(bigint, text, uuid);
alter table public.order_items drop constraint order_items_flash, drop column flash_sale_id, drop column list_price;
drop table public.flash_sale_items, public.flash_sales;
commit;
