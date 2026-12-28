-- Reviews by people whose order with the book was delivered.

create table public.reviews (
  id bigint generated always as identity unique,
  user_id uuid not null references public.profiles (id) on delete cascade,
  book_id text not null references public.books (id) on delete cascade,
  -- Typed for the review: the name in the profile is the one for parcels.
  display_name text not null check (char_length(display_name) between 1 and 50),
  rating integer not null check (rating between 1 and 5),
  body text not null default '' check (char_length(body) <= 1000),
  is_hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, book_id)
);
create index reviews_book on public.reviews (book_id, id desc);
alter table public.reviews enable row level security;
-- No grants and no policies: only the functions below touch it, and none of them shows who wrote a review.
revoke all on public.reviews from anon, authenticated;

create function private.may_review(p_book_id text) returns boolean
language sql stable security definer set search_path = '' as $$
  select not private.is_guest() and exists (
    select 1 from public.orders o join public.order_items i on i.order_id = o.id
    where o.user_id = auth.uid() and o.status = 'delivered' and i.book_id = p_book_id)
$$;

-- What the page of a book shows. `mine` is there even when an admin has hidden it.
create function public.book_reviews(p_book_id text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'count', (select count(*) from public.reviews where book_id = p_book_id and not is_hidden),
    'average', (select round(avg(rating), 1) from public.reviews where book_id = p_book_id and not is_hidden),
    'mayReview', private.may_review(p_book_id),
    'mine', (select jsonb_build_object('name', display_name, 'rating', rating, 'body', body, 'hidden', is_hidden)
      from public.reviews where book_id = p_book_id and user_id = auth.uid()),
    'reviews', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'name', r.display_name, 'rating', r.rating, 'body', r.body,
        'at', r.updated_at, 'mine', r.user_id is not distinct from auth.uid()) order by r.id desc)
      from (select * from public.reviews where book_id = p_book_id and not is_hidden order by id desc limit 50) as r), '[]'))
$$;

create function public.save_review(p_book_id text, p_name text, p_rating integer, p_body text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.may_review(p_book_id) then
    raise exception using errcode = 'BW001', message = 'Chỉ người đã nhận cuốn này mới viết đánh giá được.';
  end if;
  insert into public.reviews (user_id, book_id, display_name, rating, body)
  values (auth.uid(), p_book_id, trim(p_name), p_rating, trim(coalesce(p_body, '')))
  -- A review hidden by an admin stays hidden after a change.
  on conflict (user_id, book_id) do update
    set display_name = excluded.display_name, rating = excluded.rating, body = excluded.body, updated_at = now();
exception
  when check_violation or not_null_violation then
    raise exception using errcode = 'BW001', message = 'Chọn từ 1 đến 5 sao, tên tối đa 50 và nhận xét tối đa 1.000 ký tự.';
end $$;

create function public.delete_my_review(p_book_id text) returns void
language sql security definer set search_path = '' as $$
  delete from public.reviews where book_id = p_book_id and user_id = auth.uid()
$$;

create function public.admin_reviews() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform private.require_admin();
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', r.id, 'bookId', r.book_id, 'title', b.title, 'name', r.display_name,
      'rating', r.rating, 'body', r.body, 'hidden', r.is_hidden, 'at', r.updated_at) order by r.updated_at desc)
    from (select * from public.reviews order by updated_at desc limit 200) as r join public.books b on b.id = r.book_id), '[]');
end $$;

create function public.admin_hide_review(p_id bigint, p_hidden boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_admin();
  update public.reviews set is_hidden = coalesce(p_hidden, true) where id = p_id;
  if not found then
    raise exception using errcode = 'BW001', message = 'Không tìm thấy đánh giá này. Có thể người viết đã xóa.';
  end if;
end $$;

revoke execute on all functions in schema private from public, anon, authenticated;
revoke execute on function public.book_reviews(text), public.save_review(text, text, integer, text),
  public.delete_my_review(text), public.admin_reviews(), public.admin_hide_review(bigint, boolean) from public, anon;
grant execute on function public.book_reviews(text), public.save_review(text, text, integer, text),
  public.delete_my_review(text), public.admin_reviews(), public.admin_hide_review(bigint, boolean) to authenticated;
-- Everyone may read reviews.
grant execute on function public.book_reviews(text) to anon;
