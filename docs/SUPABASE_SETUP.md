# Cấu hình Supabase cho BookWorld

Project: `bpqwumkyfvpaiflkypro`. Các bước dưới đây cần tài khoản của bạn nên chỉ bạn làm được. Làm đúng thứ tự; bước 7 là lúc website thật chuyển sang dùng Supabase.

**Không đưa vào chat, mã nguồn hay GitHub:** mật khẩu ứng dụng Gmail, Client Secret của Google, khóa `service_role`, mật khẩu cơ sở dữ liệu.

## Hiện trạng ngày 28/12/2026

| Mục | Trạng thái |
| :--- | :--- |
| Bảng, hàm, 16 sách (file 001–003) | Xong, đã đối chiếu với bản thử |
| Bảng sổ đọc (file 004) | Chưa; phải có trước khi bật bước 7 |
| Đăng ký bằng email | Đã bật, nhưng chưa có Gmail nên chưa gửi được mã cho người ngoài |
| Khách đặt hàng ẩn danh (bước 2) | Chưa bật |
| Gmail và mẫu thư (bước 3) | Chưa có |
| Google (bước 4) | Chưa bật |
| Địa chỉ website (bước 5) | Chưa kiểm tra được từ bên ngoài |
| Bật trên website thật (bước 7) | Chưa |

## 1. Tạo bảng

Đã làm trên project này. Với project mới: trong **SQL Editor**, chạy lần lượt nội dung bốn file, mỗi file một lần:

1. `supabase/migrations/001_schema.sql`
2. `supabase/migrations/002_functions.sql`
3. `supabase/migrations/003_seed_books.sql`
4. `supabase/migrations/004_tracker.sql`

Kiểm tra: **Table Editor** có 7 bảng `books`, `profiles`, `membership_history`, `cart_items`, `orders`, `reading_progress`, `trackers`, đều bật RLS; `books` có 16 dòng. Nếu project đã có bảng trùng tên thì dừng lại, đừng xóa.

## 2. Cách đăng nhập

Trong **Authentication → Sign In / Providers**:

- Bật **Allow new users to sign up**, **Confirm email** và **Allow anonymous sign-ins** (để khách đặt hàng không cần tài khoản).
- Mục **Email**: độ dài mật khẩu tối thiểu `8`, **Email OTP Length** `6`, **Email OTP Expiration** `600` giây.
- Mục **Multi-Factor Authentication (MFA)**: đảm bảo **TOTP (App Authenticator)** đang bật (mặc định Supabase đã bật sẵn) để người dùng bật/tắt 2FA bằng Google Authenticator hoặc Authy trong trang `/account`.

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

Xem kho:

```sql
select id, stock - sold as con_lai from public.books order by con_lai;
```

Nhập thêm hàng, ví dụ 10 cuốn Số đỏ:

```sql
update public.books set stock = stock + 10 where id = 'so-do';
```

- Gói Free của Supabase tạm dừng project sau khoảng một tuần không có truy cập. Khi đó website vẫn xem được sách nhưng không đăng nhập hay đặt hàng được; vào Dashboard bấm **Resume**.
- Người dùng tự xóa tài khoản trong trang Tài khoản; mọi dữ liệu của họ bị xóa theo.
- Giỏ hàng cũ trong trình duyệt được giữ lại. Tài khoản demo, điểm và đơn của tài khoản demo không chuyển lên Supabase.
