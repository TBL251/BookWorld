-- Same ids, titles, prices and stock as src/data/books.ts; a test keeps them equal. Safe to run again.
insert into public.books (id, title, price, stock) values
  ('truyen-kieu', 'Truyện Kiều', 98000, 12),
  ('so-do', 'Số đỏ', 89000, 8),
  ('chi-pheo', 'Chí Phèo', 65000, 10),
  ('tat-den', 'Tắt đèn', 72000, 0),
  ('gio-dau-mua', 'Gió đầu mùa', 68000, 7),
  ('ha-noi-bam-sau-pho-phuong', 'Hà Nội băm sáu phố phường', 79000, 5),
  ('giong-to', 'Giông tố', 99000, 6),
  ('luc-van-tien', 'Lục Vân Tiên', 75000, 9),
  ('tien-di-dau-het', 'Tiền đi đâu hết', 129000, 10),
  ('quan-nho-co-lai', 'Quán nhỏ có lãi', 149000, 4),
  ('kinh-te-hoc-o-cho', 'Kinh tế học ở chợ', 135000, 8),
  ('lap-trinh-tu-con-so-khong', 'Lập trình từ con số không', 189000, 10),
  ('may-tinh-nghi-gi', 'Máy tính nghĩ gì', 159000, 1),
  ('du-lieu-biet-ke-chuyen', 'Dữ liệu biết kể chuyện', 219000, 6),
  ('mot-viec-moi-sang', 'Một việc mỗi sáng', 95000, 12),
  ('noi-it-hon', 'Nói ít hơn', 109000, 9)
on conflict (id) do nothing;
