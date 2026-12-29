-- Tiers that cost less and give more, a way up that costs only the difference, and questions without a limit.

create or replace function private.tier_info(p_tier text)
returns table (price integer, percent integer, point_rate integer, free_ship_share integer)
language sql immutable set search_path = '' as $$
  select t.price, t.percent, t.point_rate, t.free_ship_share
  from (values ('free', 0, 0, 10, 100), ('silver', 15000, 5, 20, 70), ('gold', 39000, 10, 30, 40), ('platinum', 89000, 15, 40, 0))
    as t (id, price, percent, point_rate, free_ship_share)
  where t.id = p_tier
$$;

-- What a paid tier costs this person now, and until when it would last. No row when it cannot be bought: a lower one
-- while a dearer one runs, or the same one for more than a year ahead. Same rules as src/services/tiers.ts.
create function private.tier_quote(p_profile public.profiles, p_tier text)
returns table (price integer, credit integer, ends_at timestamptz)
language plpgsql stable set search_path = '' as $$
declare
  v_new integer := (select i.price from private.tier_info(p_tier) as i);
  v_old integer := (select i.price from private.tier_info(p_profile.tier) as i);
begin
  if p_tier = p_profile.tier then
    price := v_new;
    credit := 0;
    ends_at := p_profile.expires_at + interval '30 days';
    if ends_at > now() + interval '365 days' then return; end if;
  elsif v_new < v_old then
    return;
  else
    -- What is left of the old tier, at its price of today: a day that has begun counts, and less than 1.000đ does not.
    credit := coalesce(v_old * ceil(extract(epoch from p_profile.expires_at - now()) / 86400)::integer / 30 / 1000 * 1000, 0);
    price := greatest(v_new - credit, 0);
    -- Someone who paid months ahead gets more days for what is over.
    ends_at := now() + make_interval(days => 30 + greatest(credit - v_new, 0) * 30 / v_new);
  end if;
  return next;
end $$;
revoke execute on function private.tier_quote(public.profiles, text) from public, anon, authenticated;

-- Safe to repeat with the same payment id, also at the same moment, because the profile is locked first.
create or replace function public.buy_tier(p_tier text, p_payment_id text, p_expected_price integer) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_profile public.profiles := private.current_profile();
  v_price integer := (select price from private.tier_info(p_tier));
  v_payer uuid;
  v_quote record;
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
  select * into v_quote from private.tier_quote(v_profile, p_tier);
  if not found then
    raise exception using errcode = 'BW001', message = case when p_tier = v_profile.tier then 'Gói đã được gia hạn tối đa.'
      else 'Gói ' || initcap(v_profile.tier) || ' của bạn còn tới ngày ' || to_char(v_profile.expires_at at time zone 'Asia/Ho_Chi_Minh', 'FMDD/FMMM/YYYY')
        || '. Gói thấp hơn mua được sau ngày đó.' end;
  end if;
  if p_expected_price is distinct from v_quote.price then
    raise exception using errcode = 'BW001', message = 'Giá gói vừa thay đổi. Xem lại giá rồi xác nhận; nếu giá vẫn như cũ thì tải lại trang.';
  end if;
  perform private.tier_turn(v_profile.id);

  update public.profiles set tier = p_tier, started_at = case when tier = p_tier then started_at else now() end, expires_at = v_quote.ends_at
  where id = v_profile.id;
  insert into public.membership_history (user_id, tier, price, payment_id) values (v_profile.id, p_tier, v_quote.price, p_payment_id);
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
        from public.membership_history h where h.user_id = v_profile.id), '[]'),
      -- By the clock here: that of a phone can be hours off, and the price depends on the days left.
      'quotes', coalesce((
        select jsonb_object_agg(t.id, jsonb_build_object('price', q.price, 'credit', q.credit, 'endsAt', q.ends_at))
        from unnest(array['silver', 'gold', 'platinum']) as t (id), private.tier_quote(v_profile, t.id) as q), '{}')) end);
end $$;

-- The book finder works in the browser and costs nothing. Only pages from before this release still ask here.
create or replace function public.ask_assistant(p_spend boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if private.is_guest() then
    raise exception using errcode = 'BW001', message = 'Đăng nhập để hỏi Trợ lý tìm sách.';
  end if;
  return jsonb_build_object('used', 0, 'limit', null);
end $$;
drop table public.assistant_usage;
