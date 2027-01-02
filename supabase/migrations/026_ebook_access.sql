-- The right to an ebook, asked for on its own: the recordings are files outside the database, and whoever gives them
-- out needs the same answer as the text. Nothing changes for the site before this.

-- The only place that knows which tier is above which.
create function private.tier_rank(p_tier text) returns integer
language sql immutable set search_path = '' as $$
  select array_position(array['free', 'silver', 'gold', 'platinum'], p_tier)
$$;
revoke execute on function private.tier_rank(text) from public, anon, authenticated;

-- Whether the caller may have all of it. Null when there is no such ebook.
-- A paid tier whose time has passed counts as free, even before get_my_shop() has written that down.
create function public.ebook_access(p_ebook_id text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.tier_rank(coalesce(
      (select p.tier from public.profiles as p where p.id = auth.uid() and p.expires_at > now()), 'free'))
    >= private.tier_rank(e.required_tier)
  from public.ebook_texts as e
  where e.ebook_id = p_ebook_id
$$;
revoke execute on function public.ebook_access(text) from public;
grant execute on function public.ebook_access(text) to anon, authenticated;

-- As in 012, with the rule above.
create or replace function public.get_ebook(p_ebook_id text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when public.ebook_access(e.ebook_id) then jsonb_build_object('full', true, 'chapters', e.chapters)
    else jsonb_build_object('full', false, 'chapters', jsonb_build_array(jsonb_build_object(
      'title', e.chapters #> '{0,title}', 'blocks', jsonb_path_query_array(e.chapters, '$[0].blocks[0 to 11]')))) end
  from public.ebook_texts as e
  where e.ebook_id = p_ebook_id
$$;
