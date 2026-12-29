-- A paid tier needs a payment, which is pretended like that of an order: nothing is charged.

-- Empty for the free tier and for changes made before this release.
alter table public.membership_history add column payment_id text unique check (payment_id ~ '^GT-[0-9A-F]{8}$');

-- Every change adds a line to the history, so there is a limit. The caller has locked the profile.
create function private.tier_turn(p_user uuid) returns void
language plpgsql stable set search_path = '' as $$
begin
  -- The first line is the sign-up.
  if (select count(*) from public.membership_history
      where user_id = p_user and not expired and changed_at > now() - interval '24 hours'
        and id > (select min(id) from public.membership_history where user_id = p_user)) >= 10 then
    raise exception using errcode = 'BW001', message = 'Bạn đã đổi gói 10 lần trong 24 giờ qua. Mai bạn thử lại nhé.';
  end if;
end $$;

-- The same tier gets thirty days more. Another one starts now, without what was left of the old one.
-- Safe to repeat with the same payment id, also at the same moment, because the profile is locked first.
create function public.buy_tier(p_tier text, p_payment_id text, p_expected_price integer) returns void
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

-- Only the way back to the free tier is left.
create or replace function public.change_tier(p_tier text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_profile public.profiles := private.current_profile();
begin
  if private.is_guest() then
    raise exception using errcode = 'BW001', message = 'Đăng nhập để đổi gói thành viên.';
  end if;
  if p_tier is distinct from 'free' then
    raise exception using errcode = 'BW001', message = 'Trang vừa có bản mới. Tải lại trang rồi chọn gói.';
  end if;
  if v_profile.tier = 'free' then return; end if;
  perform private.tier_turn(v_profile.id);
  update public.profiles set tier = 'free', started_at = now(), expires_at = null where id = v_profile.id;
  insert into public.membership_history (user_id, tier, price) values (v_profile.id, 'free', 0);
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

revoke execute on function private.tier_turn(uuid) from public, anon, authenticated;
revoke execute on function public.buy_tier(text, text, integer) from public, anon;
grant execute on function public.buy_tier(text, text, integer) to authenticated;
