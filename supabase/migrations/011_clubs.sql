-- Book clubs shared by everyone. The three clubs and their sample posts stay in the site's code.

create table public.club_posts (
  id uuid primary key default gen_random_uuid(),
  club_id text not null check (club_id in ('van-hoc-viet', 'tien-va-viec', 'cham-lai')),
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Typed for the club: the name in the profile is the one for parcels.
  display_name text not null check (char_length(display_name) between 1 and 50),
  title text not null check (char_length(title) between 1 and 120),
  body text not null check (char_length(body) between 1 and 2000),
  is_hidden boolean not null default false,
  -- An admin has looked at it and kept it: reports no longer hide it.
  is_cleared boolean not null default false,
  created_at timestamptz not null default now(),
  edited_at timestamptz
);
create index club_posts_newest on public.club_posts (club_id, created_at desc);
create index club_posts_writer on public.club_posts (user_id);

create table public.club_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references public.club_posts (id) on delete cascade,
  -- A sample post, which only the site knows.
  sample_id text check (sample_id ~ '^mau-[a-z-]{1,40}$'),
  user_id uuid not null references public.profiles (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 50),
  body text not null check (char_length(body) between 1 and 500),
  is_hidden boolean not null default false,
  is_cleared boolean not null default false,
  created_at timestamptz not null default now(),
  check (num_nonnulls(post_id, sample_id) = 1)
);
create index club_comments_post on public.club_comments (post_id, created_at);
create index club_comments_sample on public.club_comments (sample_id, created_at) where sample_id is not null;
create index club_comments_writer on public.club_comments (user_id);

create table public.club_attendees (
  club_id text not null check (club_id in ('van-hoc-viet', 'tien-va-viec', 'cham-lai')),
  meeting_on date not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (club_id, meeting_on, user_id)
);
create index club_attendees_user on public.club_attendees (user_id);

create table public.club_reports (
  id bigint generated always as identity primary key,
  post_id uuid references public.club_posts (id) on delete cascade,
  comment_id uuid references public.club_comments (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (num_nonnulls(post_id, comment_id) = 1),
  unique (post_id, user_id),
  unique (comment_id, user_id)
);
create index club_reports_user on public.club_reports (user_id);

-- Counted here and not in the tables above, so that deleting a post does not give the turn back.
create table public.club_usage (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  posts integer not null default 0,
  comments integer not null default 0,
  reports integer not null default 0,
  primary key (user_id, day)
);

create table public.club_bans (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.club_posts enable row level security;
alter table public.club_comments enable row level security;
alter table public.club_attendees enable row level security;
alter table public.club_reports enable row level security;
alter table public.club_usage enable row level security;
alter table public.club_bans enable row level security;
-- No grants and no policies: only the functions below touch them, and none of them shows who wrote something.
revoke all on public.club_posts, public.club_comments, public.club_attendees, public.club_reports, public.club_usage,
  public.club_bans from anon, authenticated;

create function private.club_today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Ho_Chi_Minh')::date
$$;

-- Lets a member do one more thing today, or says why not. Locks the profile, so two tabs cannot pass together.
create function private.club_turn(p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_used integer;
  v_limit integer := case p_kind when 'posts' then 5 when 'comments' then 30 else 20 end;
begin
  if private.is_guest() then
    raise exception using errcode = 'BW001', message = 'Đăng nhập để tham gia câu lạc bộ.';
  end if;
  perform 1 from public.profiles where id = auth.uid() for update;
  if p_kind <> 'reports' and exists (select 1 from public.club_bans where user_id = auth.uid()) then
    raise exception using errcode = 'BW001', message = 'Tài khoản này đang bị khóa quyền viết trong câu lạc bộ.';
  end if;
  insert into public.club_usage as u (user_id, day, posts, comments, reports)
  values (auth.uid(), private.club_today(), (p_kind = 'posts')::integer, (p_kind = 'comments')::integer, (p_kind = 'reports')::integer)
  on conflict (user_id, day) do update
    set posts = u.posts + excluded.posts, comments = u.comments + excluded.comments, reports = u.reports + excluded.reports
  returning case p_kind when 'posts' then u.posts when 'comments' then u.comments else u.reports end into v_used;
  if v_used > v_limit then
    raise exception using errcode = 'BW001', message = case p_kind
      when 'posts' then 'Mỗi ngày viết được tối đa 5 bài. Mai bạn viết tiếp nhé.'
      when 'comments' then 'Mỗi ngày viết được tối đa 30 bình luận. Mai bạn viết tiếp nhé.'
      else 'Hôm nay bạn đã báo cáo nhiều. Cửa hàng sẽ xem những nội dung đó.' end;
  end if;
end $$;

-- Nobody but an admin speaks as the shop.
create function private.club_name(p_name text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  v_name text := trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
begin
  if char_length(v_name) not between 1 and 50 then
    raise exception using errcode = 'BW001', message = 'Nhập tên hiển thị, tối đa 50 ký tự.';
  end if;
  if lower(normalize(v_name, nfc)) ~ '(book ?world|admin|quản trị|quan tri)' and not private.is_admin() then
    raise exception using errcode = 'BW001', message = 'Tên này dành cho cửa hàng. Chọn tên khác nhé.';
  end if;
  return v_name;
end $$;

create function private.club_comments_json(p_post uuid, p_sample text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.display_name, 'text', c.body, 'at', c.created_at,
    'mine', c.user_id is not distinct from auth.uid(), 'hidden', c.is_hidden) order by c.created_at, c.id), '[]')
  from (
    select * from public.club_comments
    where (post_id = p_post or sample_id = p_sample) and (not is_hidden or user_id = auth.uid())
    order by created_at desc, id limit 100) as c
$$;

-- Everything one club's page shows. The writer still sees what was hidden, marked as such.
create function public.club_feed(p_club text, p_meeting date, p_samples text[]) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'posts', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.display_name, 'title', p.title, 'text', p.body,
        'at', p.created_at, 'edited', p.edited_at is not null, 'mine', p.user_id is not distinct from auth.uid(),
        'hidden', p.is_hidden, 'comments', private.club_comments_json(p.id, null)) order by p.created_at desc, p.id)
      from (
        select * from public.club_posts
        where club_id = p_club and (not is_hidden or user_id = auth.uid())
        order by created_at desc, id limit 50) as p), '[]'),
    'samples', coalesce((
      select jsonb_object_agg(s.id, private.club_comments_json(null, s.id))
      from (select distinct id from unnest(p_samples[1:10]) as id where id is not null) as s), '{}'),
    'attendees', (select count(*) from public.club_attendees where club_id = p_club and meeting_on = p_meeting),
    'going', exists (select 1 from public.club_attendees where club_id = p_club and meeting_on = p_meeting and user_id = auth.uid()),
    'banned', exists (select 1 from public.club_bans where user_id = auth.uid()))
$$;

create function public.save_club_post(p_club text, p_name text, p_title text, p_body text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
begin
  perform private.club_turn('posts');
  insert into public.club_posts (club_id, user_id, display_name, title, body)
  values (p_club, auth.uid(), private.club_name(p_name), trim(p_title), trim(p_body)) returning id into v_id;
  return v_id;
exception
  when check_violation or not_null_violation then
    raise exception using errcode = 'BW001', message = 'Tiêu đề từ 1 đến 120 ký tự, bài viết từ 1 đến 2.000 ký tự.';
end $$;

-- A hidden post stays hidden, and a post that an admin had kept can be reported again.
create function public.edit_club_post(p_id uuid, p_title text, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.club_bans where user_id = auth.uid()) then
    raise exception using errcode = 'BW001', message = 'Tài khoản này đang bị khóa quyền viết trong câu lạc bộ.';
  end if;
  update public.club_posts set title = trim(p_title), body = trim(p_body), edited_at = now(), is_cleared = false
  where id = p_id and user_id = auth.uid();
  if not found then
    raise exception using errcode = 'BW001', message = 'Không tìm thấy bài này trong các bài của bạn.';
  end if;
exception
  when check_violation or not_null_violation then
    raise exception using errcode = 'BW001', message = 'Tiêu đề từ 1 đến 120 ký tự, bài viết từ 1 đến 2.000 ký tự.';
end $$;

create function public.delete_club_post(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.club_posts where id = p_id and user_id = auth.uid()
$$;

create function public.add_club_comment(p_post uuid, p_sample text, p_name text, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.club_turn('comments');
  if p_post is not null and not exists (select 1 from public.club_posts where id = p_post and not is_hidden) then
    raise exception using errcode = 'BW001', message = 'Bài này không còn nữa.';
  end if;
  insert into public.club_comments (post_id, sample_id, user_id, display_name, body)
  values (p_post, p_sample, auth.uid(), private.club_name(p_name), trim(p_body));
exception
  when check_violation or not_null_violation then
    raise exception using errcode = 'BW001', message = 'Bình luận từ 1 đến 500 ký tự.';
  when foreign_key_violation then
    raise exception using errcode = 'BW001', message = 'Bài này không còn nữa.';
end $$;

create function public.delete_club_comment(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.club_comments where id = p_id and user_id = auth.uid()
$$;

create function public.set_club_attendance(p_club text, p_meeting date, p_going boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if private.is_guest() then
    raise exception using errcode = 'BW001', message = 'Đăng nhập để tham gia câu lạc bộ.';
  end if;
  delete from public.club_attendees where user_id = auth.uid() and (meeting_on < private.club_today() or (club_id = p_club and meeting_on = p_meeting));
  if p_going then
    if p_meeting is null or p_meeting not between private.club_today() and private.club_today() + 7 then
      raise exception using errcode = 'BW001', message = 'Chỉ đăng ký được buổi đọc trong tuần tới.';
    end if;
    insert into public.club_attendees (club_id, meeting_on, user_id) values (p_club, p_meeting, auth.uid());
  end if;
exception
  when check_violation or not_null_violation then
    raise exception using errcode = 'BW001', message = 'Không có câu lạc bộ này.';
end $$;

-- Three accounts are enough to hide something until an admin has looked at it.
create function public.report_club_item(p_kind text, p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_writer uuid;
begin
  perform private.club_turn('reports');
  if p_kind = 'post' then
    select user_id into v_writer from public.club_posts where id = p_id and not is_hidden for update;
  else
    select user_id into v_writer from public.club_comments where id = p_id and not is_hidden for update;
  end if;
  if v_writer is null then
    raise exception using errcode = 'BW001', message = 'Nội dung này không còn nữa.';
  end if;
  if v_writer = auth.uid() then
    raise exception using errcode = 'BW001', message = 'Đây là nội dung của bạn; bạn xóa được nó.';
  end if;
  if p_kind = 'post' then
    insert into public.club_reports (post_id, user_id) values (p_id, auth.uid()) on conflict do nothing;
    update public.club_posts set is_hidden = true
    where id = p_id and not is_cleared and (select count(*) from public.club_reports where post_id = p_id) >= 3;
  else
    insert into public.club_reports (comment_id, user_id) values (p_id, auth.uid()) on conflict do nothing;
    update public.club_comments set is_hidden = true
    where id = p_id and not is_cleared and (select count(*) from public.club_reports where comment_id = p_id) >= 3;
  end if;
end $$;

-- Admin ---------------------------------------------------------------------------------------------------------

-- What needs a look comes first: reported and not yet decided, then the newest.
create function public.admin_club_items() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object('kind', i.kind, 'id', i.id, 'club', i.club_id, 'name', i.display_name, 'title', i.title,
      'text', i.body, 'at', i.created_at, 'hidden', i.is_hidden, 'reports', i.reports,
      'waiting', i.waiting, 'banned', i.banned) order by i.waiting desc, i.created_at desc)
    from (
      select *, reports > 0 and not is_cleared as waiting,
        exists (select 1 from public.club_bans b where b.user_id = items.user_id) as banned
      from (
        select 'post' as kind, p.id, p.club_id, p.user_id, p.display_name, p.title, p.body, p.created_at, p.is_hidden, p.is_cleared,
          (select count(*) from public.club_reports r where r.post_id = p.id) as reports
        from public.club_posts p
        union all
        select 'comment', c.id, null, c.user_id, c.display_name, null, c.body, c.created_at, c.is_hidden, c.is_cleared,
          (select count(*) from public.club_reports r where r.comment_id = c.id)
        from public.club_comments c) as items
      order by waiting desc, created_at desc limit 200) as i), '[]');
end $$;

-- Either way the admin has decided, so earlier and later reports change nothing.
create function public.admin_hide_club_item(p_kind text, p_id uuid, p_hidden boolean) returns void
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
end $$;

-- The writer is found through something they wrote, so the admin page never needs to know who that is.
create function public.admin_ban_club_writer(p_kind text, p_id uuid, p_banned boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_writer uuid;
begin
  perform private.require_admin();
  if p_kind = 'post' then
    select user_id into v_writer from public.club_posts where id = p_id;
  else
    select user_id into v_writer from public.club_comments where id = p_id;
  end if;
  if v_writer is null then
    raise exception using errcode = 'BW001', message = 'Không tìm thấy nội dung này. Có thể người viết đã xóa.';
  end if;
  if v_writer = auth.uid() then
    raise exception using errcode = 'BW001', message = 'Không tự khóa tài khoản của mình được.';
  end if;
  if coalesce(p_banned, true) then
    insert into public.club_bans (user_id) values (v_writer) on conflict do nothing;
  else
    delete from public.club_bans where user_id = v_writer;
  end if;
end $$;

revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function public.club_feed(text, date, text[]), public.save_club_post(text, text, text, text),
  public.edit_club_post(uuid, text, text), public.delete_club_post(uuid), public.add_club_comment(uuid, text, text, text),
  public.delete_club_comment(uuid), public.set_club_attendance(text, date, boolean), public.report_club_item(text, uuid),
  public.admin_club_items(), public.admin_hide_club_item(text, uuid, boolean),
  public.admin_ban_club_writer(text, uuid, boolean) from public, anon;
grant execute on function public.club_feed(text, date, text[]), public.save_club_post(text, text, text, text),
  public.edit_club_post(uuid, text, text), public.delete_club_post(uuid), public.add_club_comment(uuid, text, text, text),
  public.delete_club_comment(uuid), public.set_club_attendance(text, date, boolean), public.report_club_item(text, uuid),
  public.admin_club_items(), public.admin_hide_club_item(text, uuid, boolean),
  public.admin_ban_club_writer(text, uuid, boolean) to authenticated;
-- Everyone may read.
grant execute on function public.club_feed(text, date, text[]) to anon;
