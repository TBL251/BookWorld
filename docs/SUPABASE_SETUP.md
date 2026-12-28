# Cấu hình Supabase cho BookWorld

Project: `bpqwumkyfvpaiflkypro`. Các bước dưới đây cần tài khoản của bạn nên chỉ bạn làm được. Làm đúng thứ tự; bước 7 là lúc website thật chuyển sang dùng Supabase.

**Không đưa vào chat, mã nguồn hay GitHub:** mật khẩu ứng dụng Gmail, Client Secret của Google, khóa `service_role`, mật khẩu cơ sở dữ liệu.

## Hiện trạng ngày 28/12/2026

| Mục | Trạng thái |
| :--- | :--- |
| Bảng, hàm, 16 sách, sổ đọc (bước 1) | Xong |
| Khách đặt hàng ẩn danh (bước 2) | Xong, đã thử trên website |
| Gmail và mẫu thư (bước 3) | Đăng ký và đăng nhập đã nhận được mã; quên mật khẩu chưa thử |
| Google (bước 4) | Xong, đã đăng nhập thử trên website |
| Địa chỉ website (bước 5) | Xong, đăng nhập Google quay về đúng trang |
| Bật trên website thật (bước 7) | Xong lúc 17:13 |

## 1. Tạo bảng

File 1–5 đã chạy trên project này; file 6 và 7 chỉ chạy khi phát hành phần quản trị (Mục D4 trong plan). Với project mới: trong **SQL Editor**, chạy lần lượt nội dung bảy file, mỗi file một lần:

1. `supabase/migrations/001_schema.sql`
2. `supabase/migrations/002_functions.sql`
3. `supabase/migrations/003_seed_books.sql`
4. `supabase/migrations/004_tracker.sql`
5. `supabase/migrations/005_assistant.sql`
6. `supabase/migrations/006_commerce_schema.sql`
7. `supabase/migrations/007_commerce_functions.sql`

Kiểm tra: **Table Editor** có 12 bảng `books`, `profiles`, `membership_history`, `cart_items`, `orders`, `order_items`, `order_events`, `promo_codes`, `admin_users`, `reading_progress`, `trackers`, `assistant_usage`, đều bật RLS; `books` có 16 dòng. Nếu project đã có bảng trùng tên thì dừng lại, đừng xóa.

## 2. Cách đăng nhập

Trong **Authentication → Sign In / Providers**:

- Bật **Allow new users to sign up**, **Confirm email** và **Allow anonymous sign-ins** (để khách đặt hàng không cần tài khoản).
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
   - **Magic Link**: dán `supabase/templates/login_otp.html`, tiêu đề `Mã đăng nhập BookWorld` (dùng cho bước 2 nhập OTP khi đăng nhập).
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

Kho là chung và khách đặt hàng không cần email, nên một người có thể đặt hết sách. **Authentication → Rate Limits** giới hạn số phiên ẩn danh theo địa chỉ IP; giữ mức thấp.

## 7. Bật trên website thật

Chỉ làm khi bước 2, 3 và 5 đã xong. Làm sớm thì tài khoản demo biến mất mà người dùng chưa đăng ký hay đặt hàng được.

Trong GitHub, **Settings → Secrets and variables → Actions → Variables**, tạo hai **Variables** (không phải Secrets), lấy giá trị ở **Project Settings → API Keys**:

| Tên | Giá trị |
| :--- | :--- |
| `VITE_SUPABASE_URL` | `https://bpqwumkyfvpaiflkypro.supabase.co` |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Khóa bắt đầu bằng `sb_publishable_`, không phải `service_role` hay `sb_secret_` |

Lần build kế tiếp trên `main` sẽ dùng Supabase. Xóa hai biến rồi build lại là quay về bản demo trong trình duyệt.

## Vận hành

Cấp quyền quản trị, thay bằng email của tài khoản đã đăng ký trên website:

```sql
insert into public.admin_users (user_id)
select id from auth.users where email = 'EMAIL_CUA_BAN';
```

Thu lại quyền: thay `insert…` bằng `delete from public.admin_users where user_id = (select id from auth.users where email = 'EMAIL_CUA_BAN');`. Admin phải đăng nhập bằng mã OTP hoặc Google; phiên chỉ dùng mật khẩu bị từ chối.

Xem kho:

```sql
select id, stock - sold as con_lai from public.books order by con_lai;
```

Nhập thêm hàng, ví dụ 10 cuốn Số đỏ:

```sql
update public.books set stock = stock + 10 where id = 'so-do';
```

- Gói Free của Supabase tạm dừng project sau khoảng một tuần không có truy cập. Khi đó website vẫn xem được sách nhưng không đăng nhập hay đặt hàng được; vào Dashboard bấm **Resume**.
- Người dùng tự xóa tài khoản trong trang Tài khoản. Dữ liệu cá nhân bị xóa theo; đơn hàng được giữ lại dạng ẩn danh, chỉ còn mã, ngày, sách và số tiền.
- Giỏ hàng cũ trong trình duyệt được giữ lại. Tài khoản demo, điểm và đơn của tài khoản demo không chuyển lên Supabase.
