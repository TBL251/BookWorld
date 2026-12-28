-- Errors meant for the customer use SQLSTATE BW001 and a Vietnamese message.

create function private.tier_info(p_tier text)
returns table (price integer, percent integer, point_rate integer)
language sql immutable set search_path = '' as $$
  select t.price, t.percent, t.point_rate
  from (values ('free', 0, 0, 10), ('silver', 29000, 5, 12), ('gold', 59000, 10, 15), ('platinum', 99000, 15, 20))
    as t (id, price, percent, point_rate)
  where t.id = p_tier
$$;

create function private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 200))
  on conflict do nothing;
  insert into public.membership_history (user_id, tier, price) values (new.id, 'free', 0);
  return new;
end $$;

create trigger bookworld_create_profile after insert on auth.users
  for each row execute function private.create_profile();

-- Users created before this migration.
insert into public.profiles (id) select id from auth.users on conflict do nothing;

-- Locks the caller's profile, ends a paid tier whose time has passed, and returns the result.
create function private.current_profile() returns public.profiles
language plpgsql security definer set search_path = '' as $$
declare
  v_profile public.profiles;
begin
  select * into v_profile from public.profiles where id = auth.uid() for update;
  if not found then
    raise exception using errcode = 'BW001', message = 'Phiên đăng nhập đã hết. Đăng nhập lại rồi thử tiếp.';
  end if;
  if v_profile.expires_at <= now() then
    insert into public.membership_history (user_id, tier, price, expired, changed_at)
    values (v_profile.id, 'free', 0, true, v_profile.expires_at);
    update public.profiles set tier = 'free', started_at = v_profile.expires_at, expires_at = null
    where id = v_profile.id returning * into v_profile;
  end if;
  return v_profile;
end $$;

create function private.is_guest() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select is_anonymous from auth.users where id = auth.uid()), true)
$$;

create function private.order_json(o public.orders) returns jsonb
language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'id', o.id, 'createdAt', o.created_at, 'subtotal', o.subtotal, 'memberDiscount', o.member_discount,
    'codeDiscount', o.code_discount, 'pointsUsed', o.points_used, 'pointsDiscount', o.points_discount,
    'total', o.total, 'pointsEarned', o.points_earned, 'code', o.code, 'tier', o.tier,
    'recipient', o.recipient, 'lines', o.lines)
$$;

-- Everything the site shows about the caller, in the shape the browser uses.
create function public.get_my_shop() returns jsonb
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
    'account', case when private.is_guest() then null else jsonb_build_object(
      'points', v_profile.points, 'tier', v_profile.tier,
      'startedAt', v_profile.started_at, 'expiresAt', v_profile.expires_at,
      'profile', jsonb_build_object('name', v_profile.name, 'phone', v_profile.phone, 'address', v_profile.address),
      'history', coalesce((
        select jsonb_agg(jsonb_build_object(
          'tier', h.tier, 'price', h.price, 'at', h.changed_at, 'expired', h.expired) order by h.id desc)
        from public.membership_history h where h.user_id = v_profile.id), '[]')) end);
end $$;

create function public.change_tier(p_tier text) returns void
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

-- Same rules and order as src/services/pricing.ts. All or nothing, and safe to repeat with the same id.
create function public.place_order(
  p_id text, p_items jsonb, p_code text, p_use_points boolean, p_expected_total integer, p_recipient jsonb
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_profile public.profiles := private.current_profile();
  v_guest boolean := private.is_guest();
  v_order public.orders;
  v_items integer;
  v_code text := upper(trim(coalesce(p_code, '')));
  v_percent integer := 0;
  v_rate integer := 0;
  v_subtotal bigint;
  v_member integer;
  v_code_discount integer := 0;
  v_rest integer;
  v_blocks integer := 0;
  v_total integer;
  v_lines jsonb;
begin
  select * into v_order from public.orders where id = p_id;
  if found then
    if v_order.user_id = v_profile.id then return private.order_json(v_order); end if;
    raise exception using errcode = 'BW001', message = 'Mã đơn bị trùng. Tải lại trang rồi đặt lại.';
  end if;

  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception using errcode = 'BW001', message = 'Giỏ hàng đang trống. Có thể bạn đã đặt đơn này ở tab khác.';
  end if;
  if char_length(trim(coalesce(p_recipient ->> 'name', ''))) not between 1 and 200
    or regexp_replace(coalesce(p_recipient ->> 'phone', ''), '[\s.-]', '', 'g') !~ '^(0|\+84)[35789]\d{8}$'
    or char_length(coalesce(p_recipient ->> 'address', '')) not between 10 and 200
    or char_length(coalesce(p_recipient ->> 'note', '')) > 200 then
    raise exception using errcode = 'BW001', message = 'Thông tin người nhận chưa đúng. Kiểm tra lại từng ô.';
  end if;

  create temporary table if not exists pg_temp.wanted (book_id text primary key, quantity integer not null) on commit drop;
  truncate pg_temp.wanted;
  insert into pg_temp.wanted
  select item ->> 'bookId', (item ->> 'quantity')::integer from jsonb_array_elements(p_items) as item;
  select count(*) into v_items from pg_temp.wanted;

  -- Always lock books in the same order, so two orders cannot wait for each other.
  perform 1 from public.books b join pg_temp.wanted w on w.book_id = b.id order by b.id for update of b;
  if (select count(*) from public.books b join pg_temp.wanted w on w.book_id = b.id
      where w.quantity > 0 and b.sold + w.quantity <= b.stock) <> v_items then
    raise exception using errcode = 'BW001',
      message = 'Một số sách không còn đủ số lượng. Chỉnh lại giỏ hàng rồi đặt tiếp.';
  end if;

  select sum(b.price::bigint * w.quantity),
    jsonb_agg(jsonb_build_object('bookId', b.id, 'title', b.title, 'unitPrice', b.price, 'quantity', w.quantity) order by b.id)
  into v_subtotal, v_lines
  from public.books b join pg_temp.wanted w on w.book_id = b.id;

  if not v_guest then
    select percent, point_rate into v_percent, v_rate from private.tier_info(v_profile.tier);
  end if;
  v_member := v_subtotal * v_percent / 100;
  v_rest := v_subtotal - v_member;

  if v_code = 'BOOK10' then
    v_code_discount := least(50000, v_rest / 10);
  elsif v_code = 'NEWMEMBER' then
    if exists (select 1 from public.orders where user_id = v_profile.id) then
      raise exception using errcode = 'BW001', message = 'NEWMEMBER chỉ dùng cho đơn đầu tiên.';
    elsif v_subtotal < 150000 then
      raise exception using errcode = 'BW001', message = 'NEWMEMBER cần tổng tiền hàng từ 150.000đ.';
    end if;
    v_code_discount := least(30000, v_rest);
  elsif v_code <> '' then
    raise exception using errcode = 'BW001', message = 'Không có mã này. Kiểm tra lại chính tả, hoặc thử BOOK10.';
  end if;
  v_rest := v_rest - v_code_discount;

  if p_use_points and not v_guest then
    v_blocks := least(v_profile.points / 100, v_rest / 5000);
  end if;
  v_total := v_rest - v_blocks * 1000;

  if v_total is distinct from p_expected_total then
    raise exception using errcode = 'BW001',
      message = 'Giá vừa thay đổi theo gói thành viên hoặc giỏ hàng. Xem lại tổng cộng rồi xác nhận.';
  end if;

  update public.books b set sold = b.sold + w.quantity from pg_temp.wanted w where w.book_id = b.id;
  insert into public.orders values (
    p_id, v_profile.id, now(), v_subtotal, v_member, v_code_discount, v_blocks * 100, v_blocks * 1000, v_total,
    (v_total::bigint * v_rate / 10000)::integer, v_code, case when v_guest then null else v_profile.tier end,
    jsonb_build_object('name', trim(p_recipient ->> 'name'), 'phone', p_recipient ->> 'phone',
      'address', p_recipient ->> 'address', 'note', coalesce(p_recipient ->> 'note', '')),
    v_lines)
  returning * into v_order;
  update public.profiles set points = points - v_order.points_used + v_order.points_earned where id = v_profile.id;
  delete from public.cart_items where user_id = v_profile.id;

  return private.order_json(v_order);
end $$;

-- Real accounts must be removable by their owner; every table above cascades.
create function public.delete_my_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid()
$$;

revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function public.get_my_shop(), public.change_tier(text), public.delete_my_account(),
  public.place_order(text, jsonb, text, boolean, integer, jsonb) from public, anon;
grant execute on function public.get_my_shop(), public.change_tier(text), public.delete_my_account(),
  public.place_order(text, jsonb, text, boolean, integer, jsonb) to authenticated;
