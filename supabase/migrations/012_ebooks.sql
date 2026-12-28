-- The texts of the ebooks, given out by membership. The next file fills the table.

create table public.ebook_texts (
  ebook_id text primary key check (ebook_id ~ '^[a-z0-9-]{1,60}$'),
  required_tier text not null check (required_tier in ('free', 'silver', 'gold', 'platinum')),
  -- [{"title": "…", "blocks": ["…"]}]
  chapters jsonb not null check (jsonb_typeof(chapters) = 'array')
);
alter table public.ebook_texts enable row level security;
-- No grants and no policies: only the function below reads it.
revoke all on public.ebook_texts from anon, authenticated;

-- The whole text for a tier that includes it, and otherwise the first 12 paragraphs (SAMPLE_BLOCKS in the site).
-- A paid tier whose time has passed counts as free, even before get_my_shop() has written that down.
create function public.get_ebook(p_ebook_id text) returns jsonb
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

revoke execute on function public.get_ebook(text) from public;
-- Visitors may read the free ebook and the samples.
grant execute on function public.get_ebook(text) to anon, authenticated;
