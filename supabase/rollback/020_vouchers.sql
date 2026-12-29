-- Takes 020_vouchers.sql back. Take the later ones back first.
begin;
-- Without these columns a code for one tier, or for one use each, would be open to everyone. The three that came with
-- the release go, so that running it again brings them back with their rules. Orders keep the code as text.
delete from public.promo_codes where code in ('SILVER15', 'GOLD30', 'PLATINUM60') and min_tier <> 'free';
update public.promo_codes set active = false where min_tier <> 'free' or per_user_limit is not null or starts_at > now();

create or replace function private.find_promo(p_code text, p_subtotal bigint, p_user uuid, p_lock boolean) returns public.promo_codes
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

create or replace function public.check_promo(p_code text, p_subtotal integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_promo public.promo_codes;
begin
  if private.is_guest() then
    raise exception using errcode = 'BW001', message = 'Đăng nhập để đặt hàng.';
  end if;
  v_promo := private.find_promo(p_code, p_subtotal, auth.uid(), false);
  return jsonb_build_object('code', v_promo.code, 'kind', v_promo.kind, 'value', v_promo.value,
    'maxDiscount', v_promo.max_discount, 'minOrder', v_promo.min_order, 'firstOrderOnly', v_promo.first_order_only);
end $$;

create or replace function public.admin_promos() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object(
      'code', code, 'kind', kind, 'value', value, 'maxDiscount', max_discount, 'minOrder', min_order,
      'firstOrderOnly', first_order_only, 'usageLimit', usage_limit, 'usedCount', used_count, 'active', active,
      'expiresAt', expires_at) order by code) from public.promo_codes), '[]');
end $$;

create or replace function public.admin_save_promo(p_promo jsonb) returns void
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

drop function public.my_vouchers();
drop function private.promo_refusal(public.promo_codes, bigint, uuid);
alter table public.promo_codes drop constraint promo_codes_period,
  drop column title, drop column is_public, drop column starts_at, drop column min_tier, drop column per_user_limit;
commit;
