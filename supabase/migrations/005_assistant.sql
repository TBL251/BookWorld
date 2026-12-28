-- Daily questions to the book finder. The count lives here so reloading or another device cannot reset it.
create table public.assistant_usage (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  day date not null,
  used integer not null check (used >= 0)
);
alter table public.assistant_usage enable row level security;
-- No grants and no policies: only the function below touches it.
revoke all on public.assistant_usage from anon, authenticated;

-- Reads today's count, or takes one question from it. Same limits as src/data/membership.ts.
create function public.ask_assistant(p_spend boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_profile public.profiles := private.current_profile();
  v_limit integer := case v_profile.tier when 'free' then 3 when 'silver' then 10 when 'gold' then 25 end;
  v_today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_used integer;
begin
  if private.is_guest() then
    raise exception using errcode = 'BW001', message = 'Đăng nhập để hỏi Trợ lý tìm sách.';
  end if;
  select used into v_used from public.assistant_usage where user_id = v_profile.id and day = v_today;
  v_used := coalesce(v_used, 0);
  if p_spend then
    if v_used >= v_limit then
      raise exception using errcode = 'BW001', message = 'Bạn đã dùng hết lượt hỏi hôm nay. Lượt mới có sau 0 giờ, hoặc đổi gói để hỏi thêm.';
    end if;
    v_used := v_used + 1;
    insert into public.assistant_usage values (v_profile.id, v_today, v_used)
    on conflict (user_id) do update set day = excluded.day, used = excluded.used;
  end if;
  return jsonb_build_object('used', v_used, 'limit', v_limit);
end $$;
revoke execute on function public.ask_assistant(boolean) from public, anon;
grant execute on function public.ask_assistant(boolean) to authenticated;
