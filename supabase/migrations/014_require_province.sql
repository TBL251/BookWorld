-- The release that sends no province is gone, so an order without one, which would travel for free, is refused.
-- Old orders keep their empty province: the rule looks only at new rows.
create function private.require_province() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.province_id is null then
    raise exception using errcode = 'BW001', message = 'Chọn tỉnh hoặc thành phố nhận hàng.';
  end if;
  return new;
end $$;

create trigger orders_require_province before insert on public.orders
  for each row execute function private.require_province();

revoke execute on function private.require_province() from public, anon, authenticated;
