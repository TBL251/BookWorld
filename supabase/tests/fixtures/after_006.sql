-- A customer of the previous release who orders between the two migrations.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001"}', false);
select public.place_order('BW-00000004', '[{"bookId":"chi-pheo","quantity":1}]', '', false, 65000,
  '{"name":"Cũ","phone":"0900000000","address":"1 Đường Minh Họa"}');
