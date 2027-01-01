-- Six faults that only the database can mend. No table changes, so the site before and after this works with either.

-- Orders --------------------------------------------------------------------------------------------------------

-- As in 024, but for the cart at the end.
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
  -- Only what was ordered: another device may have added something since this cart was read.
  delete from public.cart_items c using pg_temp.wanted w
  where c.user_id = v_profile.id and c.book_id = w.book_id and c.quantity <= w.quantity;
  update public.cart_items c set quantity = c.quantity - w.quantity
  from pg_temp.wanted w where c.user_id = v_profile.id and c.book_id = w.book_id;

  return private.order_json(v_order);
end $$;

-- Orders that are cancelled at once no longer come without end: each one stays in the database, and with it the place
-- that all of them share. As many as the emails that a customer gets in a day.
create or replace function private.limit_open_orders() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (select count(*) from public.orders where user_id = new.user_id and status = 'pending') >= 10 then
    raise exception using errcode = 'BW001',
      message = 'Bạn đang có 10 đơn chờ xác nhận. Chờ cửa hàng xác nhận, hoặc hủy bớt đơn rồi đặt tiếp.';
  end if;
  if (select count(*) from public.orders where user_id = new.user_id and created_at > now() - interval '24 hours') >= 20 then
    raise exception using errcode = 'BW001', message = 'Bạn đã đặt 20 đơn trong 24 giờ qua, kể cả đơn đã hủy. Lúc khác bạn đặt tiếp nhé.';
  end if;
  return new;
end $$;

create or replace function private.release_orders() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_order public.orders;
begin
  -- The orders, then all their books, in the order of place_order. One order after the other would take the same books
  -- in any order, and then this and someone who buys them wait for each other.
  perform 1 from public.orders where user_id = old.id order by id for update;
  perform 1 from public.books b where b.id in (
    select i.book_id from public.order_items i join public.orders o on o.id = i.order_id
    where o.user_id = old.id and o.status in ('pending', 'confirmed', 'shipping'))
  order by b.id for update;
  perform 1 from public.flash_sale_items f where (f.sale_id, f.book_id) in (
    select i.flash_sale_id, i.book_id from public.order_items i join public.orders o on o.id = i.order_id
    where o.user_id = old.id and o.status in ('pending', 'confirmed', 'shipping'))
  order by f.sale_id, f.book_id for update;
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

-- Emails --------------------------------------------------------------------------------------------------------

-- As in 015, but those to people who said no meanwhile are not even taken. They held up the ones behind them.
create or replace function public.claim_emails(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_result jsonb;
begin
  perform private.check_mailer(p_token);
  delete from public.email_outbox where created_at < now() - interval '30 days';
  with picked as (
    select e.id from public.email_outbox e join public.profiles p on p.id = e.user_id
    where (e.kind = 'admin_new' or p.order_emails)
      and e.sent_at is null and e.attempts < 5 and e.created_at > now() - interval '1 day'
      and (e.locked_until is null or e.locked_until < now())
    order by e.id limit 10 for update of e skip locked
  ), claimed as (
    update public.email_outbox e set attempts = e.attempts + 1, locked_until = now() + interval '5 minutes'
    from picked where e.id = picked.id returning e.*
  )
  select jsonb_agg(jsonb_build_object('id', c.id, 'kind', c.kind, 'to', u.email, 'order', private.order_json(o) - 'recipient') order by c.id)
  into v_result
  from claimed c join public.orders o on o.id = c.order_id
    join auth.users u on u.id = c.user_id;
  return coalesce(v_result, '[]');
end $$;

-- Clubs and reviews ---------------------------------------------------------------------------------------------

create or replace function public.admin_hide_club_item(p_kind text, p_id uuid, p_hidden boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  if p_kind = 'post' then
    update public.club_posts set is_hidden = coalesce(p_hidden, true), is_cleared = true where id = p_id;
  else
    update public.club_comments set is_hidden = coalesce(p_hidden, true), is_cleared = true where id = p_id;
  end if;
  if not found then
    raise exception using errcode = 'BW001', message = 'Không tìm thấy nội dung này. Có thể người viết đã xóa.';
  end if;
  -- Kept: those reports are answered. Otherwise one of these people alone could hide it after the writer has changed it.
  -- Last, because someone who reports takes the post before the reports too.
  if not coalesce(p_hidden, true) then
    delete from public.club_reports where p_id in (post_id, comment_id);
  end if;
end $$;

-- The names that clubs keep for the shop are kept here too.
create or replace function public.save_review(p_book_id text, p_name text, p_rating integer, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.may_review(p_book_id) then
    raise exception using errcode = 'BW001', message = 'Chỉ người đã nhận cuốn này mới viết đánh giá được.';
  end if;
  insert into public.reviews (user_id, book_id, display_name, rating, body)
  values (auth.uid(), p_book_id, private.club_name(p_name), p_rating, trim(coalesce(p_body, '')))
  -- A review hidden by an admin stays hidden after a change.
  on conflict (user_id, book_id) do update
    set display_name = excluded.display_name, rating = excluded.rating, body = excluded.body, updated_at = now();
exception
  when check_violation or not_null_violation then
    raise exception using errcode = 'BW001', message = 'Chọn từ 1 đến 5 sao, và nhận xét tối đa 1.000 ký tự.';
end $$;
