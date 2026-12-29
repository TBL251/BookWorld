-- Takes 016_tier_payment.sql back. Take the later ones back first. The tiers people paid for stay; the ids of their
-- pretended payments are lost.
begin;
create or replace function public.change_tier(p_tier text) returns void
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
  if p_tier = v_profile.tier then return; end if;
  -- The first line is the sign-up.
  if (select count(*) from public.membership_history
      where user_id = v_profile.id and not expired and changed_at > now() - interval '24 hours'
        and id > (select min(id) from public.membership_history where user_id = v_profile.id)) >= 10 then
    raise exception using errcode = 'BW001', message = 'Bạn đã đổi gói 10 lần trong 24 giờ qua. Mai bạn thử lại nhé.';
  end if;
  update public.profiles set tier = p_tier, started_at = now(),
    expires_at = case when p_tier = 'free' then null else now() + interval '30 days' end
  where id = v_profile.id;
  insert into public.membership_history (user_id, tier, price) values (v_profile.id, p_tier, v_price);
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
          'tier', h.tier, 'price', h.price, 'at', h.changed_at, 'expired', h.expired) order by h.id desc)
        from public.membership_history h where h.user_id = v_profile.id), '[]')) end);
end $$;

drop function public.buy_tier(text, text, integer);
drop function private.tier_turn(uuid);
alter table public.membership_history drop column payment_id;
commit;
