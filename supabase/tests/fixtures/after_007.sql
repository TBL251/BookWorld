-- The conversion must not move stock. Checked here because the tests reset it.
do $$
declare
  v_sold text := (select string_agg(id || '=' || sold, ',' order by id) from public.books where sold > 0);
begin
  if v_sold is distinct from 'chi-pheo=2,gio-dau-mua=1,so-do=3' then
    raise exception 'Stock changed during the migration: %', v_sold;
  end if;
end $$;
