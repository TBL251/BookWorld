# Cấu hình Supabase cho BookWorld

Project: `bpqwumkyfvpaiflkypro`. Các bước dưới đây cần tài khoản của bạn nên chỉ bạn làm được. Làm đúng thứ tự; bước 7 là lúc website thật chuyển sang dùng Supabase.

**Không đưa vào chat, mã nguồn hay GitHub:** mật khẩu ứng dụng Gmail, Client Secret của Google, khóa `service_role`, mật khẩu cơ sở dữ liệu.

## Hiện trạng ngày 30/12/2026

| Mục | Trạng thái |
| :--- | :--- |
| 25 bảng, các hàm, 24 sách, 4 ebook (bước 1) | Xong, đã chạy tới `023` |
| Đăng nhập ẩn danh (bước 2) | Đã tắt ngày 29/12/2026; từ `018` đặt hàng cần tài khoản |
| Gmail và mẫu thư (bước 3) | Đăng ký và đăng nhập đã nhận được mã; quên mật khẩu chưa thử |
| Google (bước 4) | Xong, đã đăng nhập thử trên website |
| Địa chỉ website (bước 5) | Xong, đăng nhập Google quay về đúng trang |
| Bật trên website thật (bước 7) | Xong lúc 17:13 |

## 1. Tạo bảng

Cả hai mươi lăm file đã chạy trên project này. Với project mới: trong **SQL Editor**, chạy lần lượt nội dung hai mươi lăm file, mỗi file một lần:

1. `supabase/migrations/001_schema.sql`
2. `supabase/migrations/002_functions.sql`
3. `supabase/migrations/003_seed_books.sql`
4. `supabase/migrations/004_tracker.sql`
5. `supabase/migrations/005_assistant.sql`
6. `supabase/migrations/006_commerce_schema.sql`
7. `supabase/migrations/007_commerce_functions.sql`
8. `supabase/migrations/008_order_emails.sql`
9. `supabase/migrations/009_reviews.sql`
10. `supabase/migrations/010_more_books.sql`
11. `supabase/migrations/011_clubs.sql`
12. `supabase/migrations/012_ebooks.sql`
13. `supabase/migrations/013_ebook_texts.sql` (335 KB, nội dung bốn ebook)
14. `supabase/migrations/014_require_province.sql`
15. `supabase/migrations/015_limits.sql`; lùi lại bằng `supabase/rollback/015_limits.sql`
16. `supabase/migrations/016_tier_payment.sql`
17. `supabase/migrations/017_tier_shipping.sql`
18. `supabase/migrations/018_accounts_only.sql`
19. `supabase/migrations/019_favorites.sql`
20. `supabase/migrations/020_vouchers.sql`
21. `supabase/migrations/021_flash_sales.sql`
22. `supabase/migrations/022_vouchers_again.sql`
23. `supabase/migrations/023_tier_value.sql`
24. `supabase/migrations/024_early_sale.sql`
25. `supabase/migrations/025_loose_ends.sql`
26. `supabase/migrations/026_ebook_access.sql`; từ `015` trở đi, lùi lại bằng file cùng tên trong `supabase/rollback/`, file sau lùi trước

Kiểm tra: **Table Editor** có 25 bảng `books`, `profiles`, `membership_history`, `cart_items`, `favorites`, `orders`, `order_items`, `order_events`, `promo_codes`, `flash_sales`, `flash_sale_items`, `admin_users`, `shipping_zones`, `provinces`, `email_outbox`, `reviews`, `reading_progress`, `trackers`, `club_posts`, `club_comments`, `club_attendees`, `club_reports`, `club_usage`, `club_bans`, `ebook_texts`, đều bật RLS; `books` có 24 dòng, `ebook_texts` có 4 dòng. Nếu project đã có bảng trùng tên thì dừng lại, đừng xóa.

## 2. Cách đăng nhập

Trong **Authentication → Sign In / Providers**:

- Bật **Allow new users to sign up** và **Confirm email**. Tắt **Allow anonymous sign-ins**: từ `018` website không tạo phiên khách nữa.
- Mục **Email**: độ dài mật khẩu tối thiểu `8`, **Email OTP Length** `6`, **Email OTP Expiration** `600` giây.

## 3. Gửi mã OTP bằng Gmail

1. Nên dùng một Gmail riêng cho website, vì người nhận sẽ thấy địa chỉ này.
2. Bật **Xác minh 2 bước** cho Gmail đó, rồi tạo **Mật khẩu ứng dụng** tại `https://myaccount.google.com/apppasswords`.
3. Trong **Authentication → Emails → SMTP Settings**, bật **Custom SMTP**:

| Ô | Giá trị |
| :--- | :--- |
| Sender email | Địa chỉ Gmail đó |
| Sender name | `BookWorld` |
| Host | `smtp.gmail.com` |
| Port | `465` |
| Username | Địa chỉ Gmail đó |
| Password | Mật khẩu ứng dụng vừa tạo |

4. Trong **Authentication → Emails → Templates**, thay nội dung:
   - **Confirm signup**: dán `supabase/templates/confirmation.html`, tiêu đề `Mã xác nhận BookWorld`.
   - **Magic Link**: dán `supabase/templates/login_otp.html`, tiêu đề `Mã đăng nhập BookWorld` (dùng khi quản trị viên mở trang quản trị).
   - **Reset password**: dán `supabase/templates/recovery.html`, tiêu đề `Đặt lại mật khẩu BookWorld`.

Mẫu mặc định chỉ có đường link, không có mã, nên bỏ qua bước này thì người dùng không thấy OTP.

Gmail thường giới hạn khoảng 500 thư mỗi ngày. Supabase cũng có giới hạn số thư mỗi giờ, chỉnh trong **Authentication → Rate Limits**.

## 4. Đăng nhập nhanh bằng Google

1. Trong Google Cloud Console, tạo project, mở **Google Auth Platform** và điền tên ứng dụng, email hỗ trợ. Chọn đối tượng **External**.
2. Tạo **OAuth Client ID**, loại **Web application**:
   - **Authorized JavaScript origins:** `https://techcommerce.id.vn`
   - **Authorized redirect URIs:** `https://bpqwumkyfvpaiflkypro.supabase.co/auth/v1/callback`
3. Trong Supabase, **Authentication → Sign In / Providers → Google**: bật lên, dán Client ID và Client Secret.
4. Khi ứng dụng Google còn ở trạng thái **Testing**, chỉ email trong danh sách thử đăng nhập được. Bấm **Publish app** để mở cho mọi người.

Website tự hiện nút Google khi mục này được bật.

## 5. Địa chỉ website

Trong **Authentication → URL Configuration**:

- **Site URL:** `https://techcommerce.id.vn`
- **Redirect URLs:** `https://techcommerce.id.vn/account`

## 6. Chống lạm dụng

Kho là chung. Đặt hàng cần tài khoản có email đã xác nhận, mỗi đơn tối đa 30 cuốn, mỗi tài khoản tối đa 10 đơn chờ xác nhận và 20 đơn trong 24 giờ, kể cả đơn đã hủy. **Authentication → Rate Limits** giới hạn số lần đăng ký theo địa chỉ IP; giữ mức thấp.

## 7. Bật trên website thật

Chỉ làm khi bước 2, 3 và 5 đã xong. Làm sớm thì tài khoản demo biến mất mà người dùng chưa đăng ký hay đặt hàng được.

Trong GitHub, **Settings → Secrets and variables → Actions → Variables**, tạo hai **Variables** (không phải Secrets), lấy giá trị ở **Project Settings → API Keys**:

| Tên | Giá trị |
| :--- | :--- |
| `VITE_SUPABASE_URL` | `https://bpqwumkyfvpaiflkypro.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Khóa bắt đầu bằng `sb_publishable_`, không phải `service_role` hay `sb_secret_` |

Lần build kế tiếp trên `main` sẽ dùng Supabase. Xóa hai biến rồi build lại là quay về bản demo trong trình duyệt.

## 8. Email báo đơn hàng

Chương trình gửi thư chạy trên máy này, dùng lại Gmail ở bước 3.

1. Trong SQL Editor, chạy `select private.new_mailer_token();` và chép mã hiện ra. Mã chỉ hiện một lần; chạy lại thì mã cũ hết tác dụng. Mã này chỉ mở được danh sách thư chờ gửi.
2. Tạo file `E:\BookWorld\deploy\mailer.env`:

```text
SUPABASE_URL=https://bpqwumkyfvpaiflkypro.supabase.co
SUPABASE_PUBLISHABLE_KEY=khóa bắt đầu bằng sb_publishable_
MAILER_TOKEN=mã ở bước 1
SITE_URL=https://techcommerce.id.vn
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=địa chỉ Gmail
SMTP_PASSWORD=mật khẩu ứng dụng 16 ký tự, bỏ dấu cách
MAIL_FROM=BookWorld <địa chỉ Gmail>
```

3. Chờ tối đa 5 phút, hoặc chạy `deploy.ps1`. Xem nhật ký: `docker logs bookworld-bookworld-mailer-1`.

Tắt hẳn: xóa `mailer.env` rồi chạy `docker rm -f bookworld-bookworld-mailer-1`. Đặt hàng không phụ thuộc email. Thư chờ quá một ngày sẽ bị bỏ.

## 9. Bản thu âm và ảnh bìa

Dịch vụ `bookworld-media` chạy trên máy này. Website chạy bình thường khi không có nó: ebook được đọc bằng giọng của trình duyệt.

1. Tạo file `E:\BookWorld\deploy\media.env`. Hai giá trị này vốn công khai, không có khóa bí mật nào:

```text
SUPABASE_URL=https://bpqwumkyfvpaiflkypro.supabase.co
SUPABASE_PUBLISHABLE_KEY=khóa bắt đầu bằng sb_publishable_
```

2. Chờ tối đa 5 phút, hoặc chạy `deploy.ps1`. Xem nhật ký: `docker logs bookworld-bookworld-media-1`.

File nằm trong `deploy\media-data`: bản thu ở `audio`, sinh lại được bằng `scripts\generate-audio.py`; ảnh bìa ở `covers`, **chỉ có một bản này**, nên sao lưu cùng lúc với cơ sở dữ liệu.

Tắt hẳn: xóa `media.env` rồi chạy `docker rm -f bookworld-bookworld-media-1`.

## Vận hành

Cấp quyền quản trị, thay bằng email của tài khoản đã đăng ký trên website:

```sql
insert into public.admin_users (user_id)
select id from auth.users where email = 'EMAIL_CUA_BAN';
```

Thu lại quyền: thay `insert…` bằng `delete from public.admin_users where user_id = (select id from auth.users where email = 'EMAIL_CUA_BAN');`. Đăng nhập bằng mật khẩu thì mở `/admin` và nhập mã từ email; đăng nhập bằng Google thì vào thẳng. Phiên chỉ dùng mật khẩu bị từ chối.

Xem kho:

```sql
select id, stock - sold as con_lai from public.books order by con_lai;
```

Nhập thêm hàng, ví dụ 10 cuốn Số đỏ:

```sql
update public.books set stock = stock + 10 where id = 'so-do';
```

- Gói Free của Supabase tạm dừng project sau khoảng một tuần không có truy cập. Khi đó website vẫn xem được sách nhưng không đăng nhập hay đặt hàng được; vào Dashboard bấm **Resume**.
- Người dùng tự xóa tài khoản trong trang Tài khoản. Đơn chưa giao xong bị hủy. Đơn được giữ lại dạng ẩn danh để thống kê: tên, số điện thoại, địa chỉ, ghi chú và liên kết tới tài khoản bị xóa; sách, số tiền, tỉnh nhận, gói lúc đặt, mã đã dùng, trạng thái và các mốc thời gian vẫn còn.
- Giỏ hàng cũ trong trình duyệt được giữ lại. Tài khoản demo, điểm và đơn của tài khoản demo không chuyển lên Supabase.
