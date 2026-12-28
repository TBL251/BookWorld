-- Order workflow and admin functions. Rows are always locked in this order:
-- order, customer profile, books by id, promo code. Another order could make two requests wait for each other.

-- Orders placed until this moment used the old function, which already gave their points: they count as delivered.
do $$
begin
  lock table public.orders in access exclusive mode;
  insert into public.order_items (order_id, book_id, title, unit_price, quantity)
  select o.id, line ->> 'bookId', line ->> 'title', (line ->> 'unitPrice')::integer, (line ->> 'quantity')::integer
  from public.orders o cross join lateral jsonb_array_elements(o.lines) as line;

  if exists (
    select 1 from public.orders o
    where o.subtotal is distinct from (select sum(i.unit_price * i.quantity) from public.order_items i where i.order_id = o.id)
  ) then
    raise exception 'The lines of an existing order do not add up to its subtotal';
  end if;

  update public.orders set status = 'delivered', payment_status = 'paid', paid_at = created_at;
  insert into public.order_events (order_id, status, payment_status, actor, created_at)
  select id, status, payment_status, 'system', created_at from public.orders order by created_at;
end $$;

-- The site asks for an emailed code after the password, but only in the browser. Requiring a session that
-- began with a code or with Google stops someone who has just the password from calling the API directly.
create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_users where user_id = auth.uid())
    and exists (
      select 1 from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]')) as used
      where used ->> 'method' in ('otp', 'oauth'))
$$;

create function private.require_admin() returns void
language plpgsql stable set search_path = '' as $$
begin
  if not private.is_admin() then
    raise exception using errcode = 'BW001', message = 'Bạn không có quyền quản trị. Đăng nhập lại bằng mã OTP hoặc Google.';
  end if;
end $$;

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
      'startedAt', v_profile.started_at, 'expiresAt', v_profile.expires_at,
      'profile', jsonb_build_object('name', v_profile.name, 'phone', v_profile.phone, 'address', v_profile.address,
        'ward', v_profile.ward, 'provinceId', v_profile.province_id),
      'history', coalesce((
        select jsonb_agg(jsonb_build_object(
          'tier', h.tier, 'price', h.price, 'at', h.changed_at, 'expired', h.expired) order by h.id desc)
        from public.membership_history h where h.user_id = v_profile.id), '[]')) end);
end $$;

-- Promo codes ---------------------------------------------------------------------------------------------------

-- Returns the code, locked when an order is about to use it, or says why it cannot be used.
create function private.find_promo(p_code text, p_subtotal bigint, p_user uuid, p_lock boolean) returns public.promo_codes
language plpgsql security definer set search_path = '' as $$
declare
  v_code text := upper(trim(coalesce(p_code, '')));
  v_promo public.promo_codes;
begin
  if p_lock then
    select * into v_promo from public.promo_codes where code = v_code for update;
  else
    select * into v_promo from public.promo_codes where code = v_code;
  end if;
  if v_promo.code is null or not v_promo.active then
    raise exception using errcode = 'BW001', message = 'Không có mã này. Kiểm tra lại chính tả.';
  elsif v_promo.expires_at <= now() then
    raise exception using errcode = 'BW001', message = v_code || ' đã hết hạn.';
  elsif v_promo.used_count >= v_promo.usage_limit then
    raise exception using errcode = 'BW001', message = v_code || ' đã hết lượt dùng.';
  elsif v_promo.first_order_only
    and exists (select 1 from public.orders where user_id = p_user and status <> 'cancelled') then
    raise exception using errcode = 'BW001', message = v_code || ' chỉ dùng cho đơn đầu tiên.';
  elsif p_subtotal < v_promo.min_order then
    raise exception using errcode = 'BW001',
      message = v_code || ' cần tổng tiền hàng từ ' || replace(to_char(v_promo.min_order, 'FM999,999,999'), ',', '.') || 'đ.';
  end if;
  return v_promo;
end $$;

-- What the checkout page needs to show the discount. The order itself is always priced again below.
create function public.check_promo(p_code text, p_subtotal integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_promo public.promo_codes := private.find_promo(p_code, p_subtotal, auth.uid(), false);
begin
  return jsonb_build_object('code', v_promo.code, 'kind', v_promo.kind, 'value', v_promo.value,
    'maxDiscount', v_promo.max_discount, 'minOrder', v_promo.min_order, 'firstOrderOnly', v_promo.first_order_only);
end $$;

-- Placing, paying, cancelling -----------------------------------------------------------------------------------

-- Replaced, not overloaded: the default keeps calls from the previous release working.
drop function public.place_order(text, jsonb, text, boolean, integer, jsonb);

-- Same rules and order as src/services/pricing.ts. All or nothing, and safe to repeat with the same id.
-- shortcut: without a province shipping is free, because the previous release does not send one; require it once
-- that release is gone.
create function public.place_order(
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
    select percent, point_rate into v_percent, v_rate from private.tier_info(v_profile.tier);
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
  if v_zone.id is not null and v_goods < v_zone.free_from then v_fee := v_zone.fee; end if;

  if v_goods + v_fee is distinct from p_expected_total then
    raise exception using errcode = 'BW001',
      message = 'Giá vừa thay đổi theo gói thành viên hoặc giỏ hàng. Xem lại tổng cộng rồi xác nhận.';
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

-- The caller has locked the order and checked that it may be cancelled.
create function private.cancel_order(p_order public.orders, p_actor text, p_note text, p_return_points boolean)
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

-- Locks one of the caller's orders.
create function private.my_order(p_order_id text) returns public.orders
language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders;
begin
  select * into v_order from public.orders where id = p_order_id and user_id = auth.uid() for update;
  if not found then
    raise exception using errcode = 'BW001', message = 'Không tìm thấy đơn này.';
  end if;
  return v_order;
end $$;

create function public.cancel_my_order(p_order_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders := private.my_order(p_order_id);
begin
  if v_order.status = 'pending' then
    v_order := private.cancel_order(v_order, 'customer', '', true);
  elsif v_order.status <> 'cancelled' then
    raise exception using errcode = 'BW001', message = 'Đơn đã được xác nhận nên không tự hủy được nữa.';
  end if;
  return private.order_json(v_order);
end $$;

-- A pretend payment. The order still waits for an admin.
create function public.confirm_qr_demo(p_order_id text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders := private.my_order(p_order_id);
begin
  if v_order.payment_method <> 'qr' then
    raise exception using errcode = 'BW001', message = 'Đơn này trả tiền khi nhận hàng.';
  elsif v_order.status = 'pending' and v_order.payment_status = 'unpaid' then
    update public.orders set payment_status = 'paid', paid_at = now() where id = v_order.id returning * into v_order;
    insert into public.order_events (order_id, status, payment_status, actor)
    values (v_order.id, v_order.status, v_order.payment_status, 'customer');
  elsif v_order.payment_status <> 'paid' then
    raise exception using errcode = 'BW001', message = 'Đơn đã hủy nên không thanh toán được nữa.';
  end if;
  return private.order_json(v_order);
end $$;

-- Leaving -------------------------------------------------------------------------------------------------------

-- Orders stay for the figures, without anything about the person. Runs for accounts removed in the dashboard too.
create function private.release_orders() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders;
begin
  for v_order in select * from public.orders where user_id = old.id order by id for update loop
    if v_order.status in ('pending', 'confirmed', 'shipping') then
      -- Points are not returned: the profile row is being deleted and cannot be updated.
      perform private.cancel_order(v_order, 'system', '', false);
    end if;
    update public.order_events set note = '' where order_id = v_order.id;
    update public.orders set user_id = null, recipient = '{}' where id = v_order.id;
  end loop;
  return old;
end $$;
create trigger bookworld_release_orders before delete on public.profiles
  for each row execute function private.release_orders();

create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- Orders before the profile, like everywhere else.
  perform 1 from public.orders where user_id = auth.uid() order by id for update;
  delete from auth.users where id = auth.uid();
end $$;

-- Admin ---------------------------------------------------------------------------------------------------------

create function public.admin_dashboard() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  perform private.require_admin();
  return jsonb_build_object(
    'collected', (select coalesce(sum(total), 0) from public.orders where payment_status = 'paid'),
    'shipping', (select coalesce(sum(shipping_fee), 0) from public.orders where payment_status = 'paid'),
    'awaiting', (select coalesce(sum(total), 0) from public.orders where payment_status = 'unpaid' and status <> 'cancelled'),
    'counts', (select coalesce(jsonb_object_agg(status, amount), '{}')
      from (select status, count(*) as amount from public.orders group by status) as by_status),
    'lowStock', (select coalesce(jsonb_agg(jsonb_build_object('bookId', id, 'title', title, 'left', stock - sold)
        order by stock - sold, id), '[]')
      from public.books where is_active and stock - sold <= 3),
    'days', (select jsonb_agg(jsonb_build_object('day', day::date, 'total', coalesce(paid.total, 0)) order by day)
      from generate_series(v_today - 6, v_today, interval '1 day') as day
      left join (
        select (paid_at at time zone 'Asia/Ho_Chi_Minh')::date as paid_day, sum(total) as total
        from public.orders where payment_status = 'paid' group by 1) as paid on paid.paid_day = day::date),
    'top', (select coalesce(jsonb_agg(jsonb_build_object('bookId', id, 'title', title, 'quantity', quantity)
        order by quantity desc, id), '[]')
      from (
        select b.id, b.title, sum(i.quantity) as quantity
        from public.order_items i join public.orders o on o.id = i.order_id join public.books b on b.id = i.book_id
        where o.status = 'delivered' group by b.id order by 3 desc, 1 limit 5) as best));
end $$;

-- Fifty orders, newest first. The last order of a page is where the next page starts.
create function public.admin_orders(
  p_status text default null, p_unpaid_qr boolean default false,
  p_before_at timestamptz default null, p_before_id text default null
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((
    select jsonb_agg(private.order_json(page) order by page.created_at desc, page.id desc)
    from (
      select * from public.orders o
      where (p_status is null or o.status = p_status)
        and (not p_unpaid_qr or (o.payment_method = 'qr' and o.payment_status = 'unpaid' and o.status = 'pending'))
        and (p_before_at is null or (o.created_at, o.id) < (p_before_at, p_before_id))
      order by o.created_at desc, o.id desc limit 50) as page), '[]');
end $$;

create function public.admin_set_order_status(p_order_id text, p_from text, p_to text, p_note text default '')
returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders;
  v_note text := trim(coalesce(p_note, ''));
begin
  perform private.require_admin();
  if char_length(v_note) > 500 then
    raise exception using errcode = 'BW001', message = 'Ghi chú dài tối đa 500 ký tự.';
  end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception using errcode = 'BW001', message = 'Không tìm thấy đơn này.';
  elsif v_order.status is distinct from p_from then
    raise exception using errcode = 'BW001', message = 'Đơn vừa được thay đổi ở nơi khác. Tải lại rồi thử tiếp.';
  elsif (p_from, p_to) not in (('pending', 'confirmed'), ('pending', 'cancelled'), ('confirmed', 'shipping'),
    ('confirmed', 'cancelled'), ('shipping', 'delivered'), ('shipping', 'cancelled')) or p_to is null then
    raise exception using errcode = 'BW001', message = 'Không chuyển được đơn sang trạng thái này.';
  elsif p_to = 'confirmed' and v_order.payment_method = 'qr' and v_order.payment_status <> 'paid' then
    raise exception using errcode = 'BW001', message = 'Đơn chuyển khoản này chưa được thanh toán.';
  end if;

  if p_to = 'cancelled' then
    v_order := private.cancel_order(v_order, 'admin', v_note, true);
  else
    update public.orders set status = p_to,
      payment_status = case p_to when 'delivered' then 'paid' else payment_status end,
      paid_at = case p_to when 'delivered' then coalesce(paid_at, now()) else paid_at end,
      tracking_code = case p_to
        when 'shipping' then 'BWX' || lpad(floor(random() * 1000000000)::bigint::text, 9, '0') else tracking_code end
    where id = p_order_id returning * into v_order;
    insert into public.order_events (order_id, status, payment_status, actor, note)
    values (v_order.id, v_order.status, v_order.payment_status, 'admin', v_note);
    if p_to = 'delivered' then
      update public.profiles set points = points + v_order.points_earned where id = v_order.user_id;
    end if;
  end if;
  return private.order_json(v_order);
end $$;

-- A stop on the way to the customer. The status of the order does not change.
create function public.admin_add_tracking(p_order_id text, p_step text, p_note text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders;
begin
  perform private.require_admin();
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception using errcode = 'BW001', message = 'Không tìm thấy đơn này.';
  elsif v_order.status <> 'shipping' then
    raise exception using errcode = 'BW001', message = 'Chỉ thêm mốc giao hàng khi đơn đang giao.';
  elsif p_step is null then
    raise exception using errcode = 'BW001', message = 'Chọn mốc giao hàng.';
  end if;
  insert into public.order_events (order_id, status, payment_status, step, actor, note)
  values (v_order.id, v_order.status, v_order.payment_status, p_step, 'admin', trim(coalesce(p_note, '')));
  return private.order_json(v_order);
exception
  when check_violation then
    raise exception using errcode = 'BW001', message = 'Mốc giao hàng hoặc ghi chú chưa hợp lệ.';
end $$;

-- New books start with p_initial_stock copies. Later changes go through admin_add_stock, so an edit made while
-- customers are buying cannot overwrite the count. Cover images come with a release, not from here.
create function public.admin_save_book(p_book jsonb, p_is_new boolean, p_initial_stock integer default 0) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if p_is_new then
    insert into public.books (id, title, author, description, category, mood, price, cover, fictional, is_active, stock)
    values (p_book ->> 'id', trim(p_book ->> 'title'), trim(p_book ->> 'author'), trim(p_book ->> 'description'),
      p_book ->> 'category', p_book ->> 'mood', (p_book ->> 'price')::integer, p_book -> 'cover',
      (p_book ->> 'fictional')::boolean, (p_book ->> 'isActive')::boolean, p_initial_stock);
  else
    update public.books set title = trim(p_book ->> 'title'), author = trim(p_book ->> 'author'),
      description = trim(p_book ->> 'description'), category = p_book ->> 'category', mood = p_book ->> 'mood',
      price = (p_book ->> 'price')::integer, cover = p_book -> 'cover',
      fictional = (p_book ->> 'fictional')::boolean, is_active = (p_book ->> 'isActive')::boolean
    where id = p_book ->> 'id';
    if not found then
      raise exception using errcode = 'BW001', message = 'Không tìm thấy sách này.';
    end if;
  end if;
exception
  when unique_violation then
    raise exception using errcode = 'BW001', message = 'Đã có sách dùng mã này. Đổi tên hoặc mã sách.';
  when check_violation or not_null_violation or data_exception then
    raise exception using errcode = 'BW001', message = 'Thông tin sách chưa hợp lệ. Kiểm tra lại từng ô.';
end $$;

create function public.admin_add_stock(p_book_id text, p_change integer) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_book public.books;
begin
  perform private.require_admin();
  if p_change is null or p_change not between -10000 and 10000 then
    raise exception using errcode = 'BW001', message = 'Mỗi lần nhập hoặc giảm tối đa 10.000 cuốn.';
  end if;
  select * into v_book from public.books where id = p_book_id for update;
  if not found then
    raise exception using errcode = 'BW001', message = 'Không tìm thấy sách này.';
  elsif v_book.stock + p_change < v_book.sold then
    raise exception using errcode = 'BW001', message = 'Chỉ giảm được tối đa ' || v_book.stock - v_book.sold || ' cuốn còn lại.';
  end if;
  update public.books set stock = stock + p_change where id = p_book_id;
end $$;

create function public.admin_promos() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object(
      'code', code, 'kind', kind, 'value', value, 'maxDiscount', max_discount, 'minOrder', min_order,
      'firstOrderOnly', first_order_only, 'usageLimit', usage_limit, 'usedCount', used_count, 'active', active,
      'expiresAt', expires_at) order by code) from public.promo_codes), '[]');
end $$;

create function public.admin_save_promo(p_promo jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  insert into public.promo_codes as p (code, kind, value, max_discount, min_order, first_order_only, usage_limit, active, expires_at)
  values (upper(trim(p_promo ->> 'code')), p_promo ->> 'kind', (p_promo ->> 'value')::integer,
    (p_promo ->> 'maxDiscount')::integer, (p_promo ->> 'minOrder')::integer, (p_promo ->> 'firstOrderOnly')::boolean,
    (p_promo ->> 'usageLimit')::integer, (p_promo ->> 'active')::boolean, (p_promo ->> 'expiresAt')::timestamptz)
  on conflict (code) do update set kind = excluded.kind, value = excluded.value, max_discount = excluded.max_discount,
    min_order = excluded.min_order, first_order_only = excluded.first_order_only, usage_limit = excluded.usage_limit,
    active = excluded.active, expires_at = excluded.expires_at;
exception
  when check_violation or not_null_violation or data_exception then
    raise exception using errcode = 'BW001', message = 'Thông tin mã giảm giá chưa hợp lệ. Kiểm tra lại từng ô.';
end $$;

-- Replaced by order_items.
alter table public.orders drop column lines;

-- Supabase lets everyone run new functions; start from nothing instead.
revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function
  public.check_promo(text, integer), public.cancel_my_order(text), public.confirm_qr_demo(text),
  public.place_order(text, jsonb, text, boolean, integer, jsonb, text, text),
  public.admin_dashboard(), public.admin_orders(text, boolean, timestamptz, text),
  public.admin_set_order_status(text, text, text, text), public.admin_add_tracking(text, text, text),
  public.admin_save_book(jsonb, boolean, integer),
  public.admin_add_stock(text, integer), public.admin_promos(), public.admin_save_promo(jsonb)
from public, anon;
grant execute on function
  public.check_promo(text, integer), public.cancel_my_order(text), public.confirm_qr_demo(text),
  public.place_order(text, jsonb, text, boolean, integer, jsonb, text, text),
  public.admin_dashboard(), public.admin_orders(text, boolean, timestamptz, text),
  public.admin_set_order_status(text, text, text, text), public.admin_add_tracking(text, text, text),
  public.admin_save_book(jsonb, boolean, integer),
  public.admin_add_stock(text, integer), public.admin_promos(), public.admin_save_promo(jsonb)
to authenticated;
