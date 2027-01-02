-- Takes 026_ebook_access.sql back. Stop bookworld-media first: without ebook_access() it gives no locked recording out.
begin;
create or replace function public.get_ebook(p_ebook_id text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when allowed.is_full then jsonb_build_object('full', true, 'chapters', e.chapters)
    else jsonb_build_object('full', false, 'chapters', jsonb_build_array(jsonb_build_object(
      'title', e.chapters #> '{0,title}', 'blocks', jsonb_path_query_array(e.chapters, '$[0].blocks[0 to 11]')))) end
  from public.ebook_texts as e
  cross join lateral (
    select array_position(array['free', 'silver', 'gold', 'platinum'], coalesce(
        (select p.tier from public.profiles as p where p.id = auth.uid() and p.expires_at > now()), 'free'))
      >= array_position(array['free', 'silver', 'gold', 'platinum'], e.required_tier) as is_full) as allowed
  where e.ebook_id = p_ebook_id
$$;
drop function public.ebook_access(text);
drop function private.tier_rank(text);
commit;
