-- Takes 018_accounts_only.sql back. Take the later ones back first.
begin;
create or replace function public.place_order(
  p_id text, p_items jsonb, p_code text, p_use_points boolean, p_expected_total integer, p_recipient jsonb,
  p_payment_method text default 'cod', p_province_id text default null
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_profile public.profiles := private.current_profile();
  v_guest boolean := private.is_guest();
  v_order public.orders;
  v_promo public.promo_codes;
  v_items integer;
  v_percent integer := 0;
  v_rate integer := 0;
  -- Also for guests, who have no tier to read it from.
  v_share integer := 100;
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

  if not v_guest then
    select percent, point_rate, free_ship_share into v_percent, v_rate, v_share from private.tier_info(v_profile.tier);
  end if;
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

  if p_use_points and not v_guest then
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
    case when v_guest then null else v_profile.tier end,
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

create or replace function public.check_promo(p_code text, p_subtotal integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_promo public.promo_codes := private.find_promo(p_code, p_subtotal, auth.uid(), false);
begin
  return jsonb_build_object('code', v_promo.code, 'kind', v_promo.kind, 'value', v_promo.value,
    'maxDiscount', v_promo.max_discount, 'minOrder', v_promo.min_order, 'firstOrderOnly', v_promo.first_order_only);
end $$;

alter policy "own cart" on public.cart_items with check (user_id = (select auth.uid()));

create or replace function private.limit_open_orders() returns trigger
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

create or replace function private.limit_order_size() returns trigger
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
commit;
