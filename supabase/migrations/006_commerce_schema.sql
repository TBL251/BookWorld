-- Order workflow, promo codes, admins, and the full catalogue. Only adds: the previous release keeps working.

alter table public.books
  add column author text,
  add column description text,
  add column category text,
  add column mood text,
  add column cover jsonb,
  add column cover_image text,
  add column fictional boolean not null default false,
  add column is_active boolean not null default true;

-- Same content as src/data/books.ts; a test keeps them equal.
update public.books b set author = v.author, category = v.category, mood = v.mood, cover = v.cover::jsonb,
  fictional = v.fictional, description = v.description
from (values
  ('truyen-kieu', 'Nguyễn Du', 'van-hoc', 'ngam-doi', '{"background":"#ff7a59","foreground":"#14162b","layout":"circle"}', false,
    'Thúy Kiều bán mình chuộc cha, rồi trôi qua mười lăm năm lưu lạc. Hơn ba nghìn câu lục bát kể chuyện một người giữ lòng mình giữa những cuộc mua bán. Đọc thành tiếng vài câu mỗi tối là cách dễ nhất để bước vào.'),
  ('so-do', 'Vũ Trọng Phụng', 'van-hoc', 'cuoi-cho-nhe', '{"background":"#e3ff3b","foreground":"#14162b","layout":"title"}', false,
    'Xuân Tóc Đỏ đi từ sân quần vợt lên thẳng xã hội thượng lưu, chủ yếu nhờ may mắn và sự háo danh của người khác. Tiểu thuyết trào phúng về một Hà Nội đua nhau làm người văn minh, đến nay đọc vẫn thấy quen.'),
  ('chi-pheo', 'Nam Cao', 'van-hoc', 'ngam-doi', '{"background":"#14162b","foreground":"#ff7a59","layout":"title"}', false,
    'Một anh canh điền hiền lành ra tù thành kẻ rạch mặt ăn vạ của làng Vũ Đại. Rồi một bát cháo hành làm anh nhớ ra mình từng muốn sống khác. Truyện ngắn, nhưng câu hỏi ở cuối truyện theo người đọc rất lâu.'),
  ('tat-den', 'Ngô Tất Tố', 'van-hoc', 'ngam-doi', '{"background":"#262b63","foreground":"#ffffff","layout":"band"}', false,
    'Mùa sưu thuế, chị Dậu chạy vạy từng đồng để cứu chồng, đến mức phải bán con và bán chó. Cuốn sách mỏng ghi lại sức ép đè lên một gia đình nông dân, và khoảnh khắc người đàn bà ấy quyết định chống lại.'),
  ('gio-dau-mua', 'Thạch Lam', 'van-hoc', 'cham-lai', '{"background":"#c7cbff","foreground":"#14162b","layout":"lines"}', false,
    'Tập truyện ngắn đầu tay của Thạch Lam, viết về những xao động rất nhỏ: một chiếc áo bông cho bạn, một cơn gió lạnh vừa về. Ít biến cố, nhiều dư âm. Hợp để đọc từng truyện một rồi gấp sách lại.'),
  ('ha-noi-bam-sau-pho-phuong', 'Thạch Lam', 'van-hoc', 'cham-lai', '{"background":"#0f5c55","foreground":"#e3ff3b","layout":"lines"}', false,
    'Những bài viết ngắn về hàng quán, biển hiệu và quà rong của Hà Nội cũ. Thạch Lam tả một gánh cốm hay bát bún bằng sự nâng niu của người biết mình đang giữ lại thứ sắp mất. Đọc xong dễ thấy đói.'),
  ('giong-to', 'Vũ Trọng Phụng', 'van-hoc', 'ngam-doi', '{"background":"#14162b","foreground":"#c7cbff","layout":"band"}', false,
    'Bắt đầu từ một tội ác trên đường quê, câu chuyện mở rộng thành bức tranh về tiền bạc và quyền lực thời thuộc địa. Nghị Hách là một trong những nhân vật phản diện đáng nhớ của văn học Việt Nam trước năm 1945.'),
  ('luc-van-tien', 'Nguyễn Đình Chiểu', 'van-hoc', 'cham-lai', '{"background":"#ffffff","foreground":"#0f5c55","layout":"circle"}', false,
    'Truyện thơ Nôm về chàng trai cứu người giữa đường rồi trải đủ mù lòa, phản bội và ly tán. Lời thơ mộc mạc, gần với lời kể miền Nam, viết cho người nghe hơn là người đọc. Hãy thử đọc to lên.'),
  ('tien-di-dau-het', 'BookWorld biên soạn', 'kinh-te', 'bat-tay-lam', '{"background":"#e3ff3b","foreground":"#262b63","layout":"band"}', true,
    'Ba mươi ngày ghi lại từng khoản chi, mỗi ngày một trang và một câu hỏi. Sách không khuyên bạn bỏ cà phê, chỉ giúp bạn thấy tiền của mình đang đi theo thói quen nào. Cuối tháng, bạn tự viết quy tắc cho riêng mình.'),
  ('quan-nho-co-lai', 'BookWorld biên soạn', 'kinh-te', 'bat-tay-lam', '{"background":"#f7c6d9","foreground":"#14162b","layout":"circle"}', true,
    'Từ tiền thuê mặt bằng đến giá một ly nước, sách đi qua những phép tính mà chủ quán mới thường bỏ quên. Mỗi chương kết thúc bằng một bảng trống để bạn điền số liệu của chính quán mình, trước khi ký hợp đồng thuê.'),
  ('kinh-te-hoc-o-cho', 'BookWorld biên soạn', 'kinh-te', 'cuoi-cho-nhe', '{"background":"#ff7a59","foreground":"#14162b","layout":"band"}', true,
    'Vì sao rau cuối buổi rẻ hơn, còn hàng xôi ngon lại không tăng giá? Mỗi chương là một buổi sáng đi chợ và một khái niệm kinh tế, giải thích bằng lời của người bán. Không có đồ thị, có khá nhiều chuyện mặc cả.'),
  ('lap-trinh-tu-con-so-khong', 'BookWorld biên soạn', 'cong-nghe', 'bat-tay-lam', '{"background":"#262b63","foreground":"#e3ff3b","layout":"title"}', true,
    'Dành cho người chưa từng viết dòng mã nào. Mười hai bài nhỏ, mỗi bài làm ra một thứ dùng được: đồng hồ đếm ngược, sổ chi tiêu, trò đoán số. Bạn học khái niệm mới đúng lúc cần đến nó, không sớm hơn.'),
  ('may-tinh-nghi-gi', 'BookWorld biên soạn', 'cong-nghe', 'cuoi-cho-nhe', '{"background":"#c7cbff","foreground":"#262b63","layout":"circle"}', true,
    'Máy tính không nghĩ, nhưng rất giỏi làm ta tưởng thế. Sách kể vì sao máy đoán được bạn định gõ gì, thua ở những việc trẻ con làm dễ dàng, và hay sai theo những cách buồn cười. Không cần biết toán để đọc.'),
  ('du-lieu-biet-ke-chuyen', 'BookWorld biên soạn', 'cong-nghe', 'bat-tay-lam', '{"background":"#ffffff","foreground":"#262b63","layout":"lines"}', true,
    'Cách biến một bảng số khô khan thành điều người khác hiểu trong mười giây. Sách bắt đầu từ câu hỏi, rồi mới đến biểu đồ, và chỉ ra những kiểu trình bày dễ gây hiểu lầm. Kèm hai mươi bài tập sửa biểu đồ.'),
  ('mot-viec-moi-sang', 'BookWorld biên soạn', 'ky-nang', 'cham-lai', '{"background":"#f7c6d9","foreground":"#262b63","layout":"lines"}', true,
    'Không dậy lúc năm giờ, không danh sách hai mươi thói quen. Mỗi sáng chọn một việc đáng làm, làm xong rồi mới mở điện thoại. Sách gồm năm mươi hai gợi ý ngắn, vừa đủ cho một năm đi chậm mà không đứng yên.'),
  ('noi-it-hon', 'BookWorld biên soạn', 'ky-nang', 'cham-lai', '{"background":"#0f5c55","foreground":"#ffffff","layout":"title"}', true,
    'Một cuốn sách mỏng về khoảng lặng trong trò chuyện: khi nào nên hỏi thêm, khi nào nên chờ, và làm sao từ chối mà không giải thích dài dòng. Mỗi phần có một tình huống ở nhà hoặc chỗ làm để bạn thử ngay trong ngày.')
) as v (id, author, category, mood, cover, fictional, description)
where b.id = v.id;

alter table public.books
  alter column author set not null,
  alter column description set not null,
  alter column category set not null,
  alter column mood set not null,
  alter column cover set not null,
  add constraint books_id_format check (id ~ '^[a-z0-9-]{1,80}$'),
  add constraint books_title_length check (char_length(trim(title)) between 1 and 200),
  add constraint books_author_length check (char_length(trim(author)) between 1 and 200),
  add constraint books_description_length check (char_length(trim(description)) between 1 and 2000),
  add constraint books_price_limit check (price <= 10000000),
  add constraint books_category check (category in
    ('van-hoc', 'kinh-te', 'cong-nghe', 'ky-nang', 'lich-su', 'tam-ly', 'khoa-hoc', 'thieu-nhi')),
  add constraint books_mood check (mood in ('cham-lai', 'ngam-doi', 'cuoi-cho-nhe', 'bat-tay-lam')),
  -- The site puts these values into styles and image addresses. "is true" also refuses missing ones.
  add constraint books_cover check ((
    cover ->> 'background' ~ '^#[0-9a-f]{6}$' and cover ->> 'foreground' ~ '^#[0-9a-f]{6}$'
    and cover ->> 'layout' in ('title', 'band', 'circle', 'lines')) is true),
  add constraint books_cover_image check (cover_image ~ '^/covers/[a-z0-9-]+\.webp$');

-- Simulated shipping from Hà Nội. The figures are examples, not a carrier's prices.
create table public.shipping_zones (
  id text primary key,
  name text not null,
  fee integer not null check (fee >= 0),
  free_from integer not null check (free_from >= 0),
  days_min integer not null check (days_min >= 0),
  days_max integer not null,
  constraint shipping_zones_days check (days_max >= days_min)
);
insert into public.shipping_zones values
  ('ha-noi', 'Hà Nội', 15000, 300000, 1, 2),
  ('bac', 'Miền Bắc', 25000, 300000, 2, 3),
  ('trung', 'Miền Trung và Tây Nguyên', 35000, 500000, 3, 5),
  ('nam', 'Miền Nam', 35000, 500000, 3, 5);

-- The 34 provinces and cities since 1 July 2025 (Resolution 202/2025/QH15).
create table public.provinces (
  id text primary key,
  name text not null unique,
  zone_id text not null references public.shipping_zones (id)
);
insert into public.provinces values
  ('ha-noi', 'Hà Nội', 'ha-noi'),
  ('bac-ninh', 'Bắc Ninh', 'bac'), ('cao-bang', 'Cao Bằng', 'bac'), ('dien-bien', 'Điện Biên', 'bac'),
  ('hai-phong', 'Hải Phòng', 'bac'), ('hung-yen', 'Hưng Yên', 'bac'), ('lai-chau', 'Lai Châu', 'bac'),
  ('lang-son', 'Lạng Sơn', 'bac'), ('lao-cai', 'Lào Cai', 'bac'), ('ninh-binh', 'Ninh Bình', 'bac'),
  ('phu-tho', 'Phú Thọ', 'bac'), ('quang-ninh', 'Quảng Ninh', 'bac'), ('son-la', 'Sơn La', 'bac'),
  ('thai-nguyen', 'Thái Nguyên', 'bac'), ('tuyen-quang', 'Tuyên Quang', 'bac'),
  ('da-nang', 'Đà Nẵng', 'trung'), ('dak-lak', 'Đắk Lắk', 'trung'), ('gia-lai', 'Gia Lai', 'trung'),
  ('ha-tinh', 'Hà Tĩnh', 'trung'), ('hue', 'Huế', 'trung'), ('khanh-hoa', 'Khánh Hòa', 'trung'),
  ('lam-dong', 'Lâm Đồng', 'trung'), ('nghe-an', 'Nghệ An', 'trung'), ('quang-ngai', 'Quảng Ngãi', 'trung'),
  ('quang-tri', 'Quảng Trị', 'trung'), ('thanh-hoa', 'Thanh Hóa', 'trung'),
  ('an-giang', 'An Giang', 'nam'), ('ca-mau', 'Cà Mau', 'nam'), ('can-tho', 'Cần Thơ', 'nam'),
  ('dong-nai', 'Đồng Nai', 'nam'), ('dong-thap', 'Đồng Tháp', 'nam'), ('ho-chi-minh', 'Thành phố Hồ Chí Minh', 'nam'),
  ('tay-ninh', 'Tây Ninh', 'nam'), ('vinh-long', 'Vĩnh Long', 'nam');

alter table public.shipping_zones enable row level security;
alter table public.provinces enable row level security;
revoke all on public.shipping_zones, public.provinces from anon, authenticated;
grant select on public.shipping_zones, public.provinces to anon, authenticated;
create policy "anyone reads shipping zones" on public.shipping_zones for select to anon, authenticated using (true);
create policy "anyone reads provinces" on public.provinces for select to anon, authenticated using (true);

alter table public.profiles
  add column ward text not null default '' check (char_length(ward) <= 100),
  add column province_id text references public.provinces (id);
grant update (ward, province_id) on public.profiles to authenticated;

-- Orders outlive the account that placed them.
alter table public.orders
  alter column user_id drop not null,
  drop constraint orders_user_id_fkey,
  add constraint orders_user_id_fkey foreign key (user_id) references public.profiles (id) on delete set null,
  add column status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'shipping', 'delivered', 'cancelled')),
  add column payment_method text not null default 'cod' check (payment_method in ('cod', 'qr')),
  add column payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'paid', 'refunded')),
  add column paid_at timestamptz,
  -- Part of the total. Zero for orders from before shipping was simulated.
  add column shipping_fee integer not null default 0 check (shipping_fee >= 0),
  add column province_id text references public.provinces (id),
  add column expected_from date,
  add column expected_to date,
  add column tracking_code text unique,
  add constraint orders_paid_at check ((payment_status = 'unpaid') = (paid_at is null));
create index orders_newest on public.orders (created_at desc, id desc);

-- Title and price are copies from the moment of ordering.
create table public.order_items (
  order_id text not null references public.orders (id) on delete cascade,
  book_id text not null references public.books (id),
  title text not null,
  unit_price integer not null check (unit_price > 0),
  quantity integer not null check (quantity > 0),
  primary key (order_id, book_id)
);
create index order_items_book on public.order_items (book_id);

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id text not null references public.orders (id) on delete cascade,
  status text not null,
  payment_status text not null,
  -- A stop on the way, while the status stays "shipping".
  step text check (step in ('picked_up', 'arrived', 'out_for_delivery', 'attempt_failed')),
  note text not null default '' check (char_length(note) <= 500),
  actor text not null check (actor in ('customer', 'admin', 'system')),
  created_at timestamptz not null default now()
);
create index order_events_order on public.order_events (order_id, id);

create table public.promo_codes (
  code text primary key check (code ~ '^[A-Z0-9]{3,20}$'),
  kind text not null check (kind in ('percent', 'fixed')),
  value integer not null check (value > 0),
  max_discount integer check (max_discount > 0),
  min_order integer not null default 0 check (min_order >= 0),
  first_order_only boolean not null default false,
  usage_limit integer check (usage_limit > 0),
  used_count integer not null default 0 check (used_count >= 0),
  active boolean not null default true,
  expires_at timestamptz,
  constraint promo_codes_percent check (kind <> 'percent' or value <= 100)
);
insert into public.promo_codes (code, kind, value, max_discount, min_order, first_order_only) values
  ('BOOK10', 'percent', 10, 50000, 0, false),
  ('NEWMEMBER', 'fixed', 30000, null, 150000, true);

-- Filled by hand in the SQL editor, see docs/SUPABASE_SETUP.md.
create table public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.order_items enable row level security;
alter table public.order_events enable row level security;
alter table public.promo_codes enable row level security;
alter table public.admin_users enable row level security;
-- No grants and no policies: only the functions in 007 touch these tables.
revoke all on public.order_items, public.order_events, public.promo_codes, public.admin_users from anon, authenticated;
