-- Orders made with the functions of the previous release, to prove that 006 and 007 keep them right.
insert into auth.users (id, email, is_anonymous) values
  ('00000000-0000-4000-8000-000000000001', 'legacy@example.com', false),
  ('00000000-0000-4000-8000-000000000002', null, true);
update public.profiles set points = 1000 where id = '00000000-0000-4000-8000-000000000001';

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001"}', false);
select public.place_order('BW-00000001', '[{"bookId":"so-do","quantity":2}]', 'newmember', false, 148000,
  '{"name":"Cũ","phone":"0900000000","address":"1 Đường Minh Họa"}');
select public.place_order('BW-00000002', '[{"bookId":"chi-pheo","quantity":1},{"bookId":"gio-dau-mua","quantity":1}]', '',
  false, 133000, '{"name":"Cũ","phone":"0900000000","address":"1 Đường Minh Họa"}');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000002"}', false);
select public.place_order('BW-00000003', '[{"bookId":"so-do","quantity":1}]', '', false, 89000,
  '{"name":"Khách","phone":"0900000000","address":"1 Đường Minh Họa"}');
