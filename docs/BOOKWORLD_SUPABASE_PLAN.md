# BookWorld — Kế Hoạch Kết Nối & Lưu Trữ Dữ Liệu Trên Supabase

> **Supabase Project:** `https://supabase.com/dashboard/project/bpqwumkyfvpaiflkypro`  
> **Project Ref:** `bpqwumkyfvpaiflkypro`  
> **Project URL:** `https://bpqwumkyfvpaiflkypro.supabase.co`  
> **Thư mục dự án:** `E:\BookWorld`  
> **Mục tiêu:** Chuyển toàn bộ lưu trữ từ `localStorage` (`src/services/storage.ts`, `src/services/reading.ts`) sang **Supabase Postgres + Auth + RPC**, bảo đảm an toàn tồn kho/giá/điểm ở phía server (Postgres RLS + `SECURITY DEFINER`), đồng thời vẫn giữ khả năng chạy test offline bằng `localStorage` khi không có biến môi trường Supabase.

---

## 1. Phân tích hiện trạng `E:\BookWorld` (đã kiểm tra thực tế)

Hiện dự án đã triển khai xong R1 + R2 + Ebook reader (R3) với các lớp dữ liệu sau:
- `src/types.ts`: `Book`, `CartItem`, `Recipient`, `OrderLine`, `Price`, `Order`, `MembershipChange`, `Account`, `ShopState`.
- `src/data/books.ts`: 16 đầu sách cố định (slug làm `id`, `stock` gốc).
- `src/services/storage.ts`: lưu `ShopState` vào `localStorage` khóa `bookworld:shop:v2`.
- `src/services/orders.ts` & `src/services/pricing.ts`: tính giá, kiểm tra tồn kho, trừ tồn kho, cộng/trừ điểm, tạo đơn.
- `src/services/accounts.ts`: chuyển tài khoản demo, đổi gói Membership 30 ngày, tự hạ hạng khi hết hạn, sửa hồ sơ.
- `src/services/reading.ts`: lưu tiến độ đọc (`chapter`, `block`, `percent`, `marks`) và cài đặt trình đọc (`size`, `dark`).

---

## 2. Kiến trúc kết nối & bảo mật

### 2.1. Biến môi trường & Khóa truy cập
- Chỉ dùng 2 biến public ở frontend (Vite đóng gói vào bundle lúc build):
  - `VITE_SUPABASE_URL=https://bpqwumkyfvpaiflkypro.supabase.co`
  - `VITE_SUPABASE_PUBLISHABLE_KEY=<publishable_hoac_anon_key>`
- **Tuyệt đối không** đưa `service_role` key vào frontend, `.env` commit lên git hay Docker runtime image.
- Thêm `.env.example` (không chứa giá trị thật) để ghi rõ cấu hình.

### 2.2. Chiến lược Auth (Xác thực người dùng & Khách)
- Bật **Supabase Auth**:
  - **Email + Password** cho người dùng đăng ký/đăng nhập thật trên `/account`.
  - **Anonymous Sign-Ins** (`supabase.auth.signInAnonymously()`) cho khách vãng lai: khách vẫn thêm giỏ, đặt hàng và xem lại `/order/:id` trên Supabase mà được bảo vệ trọn vẹn bởi RLS `auth.uid() = user_id`, không lộ đơn của người khác. Khi khách muốn tạo tài khoản, có thể nâng cấp (link email/password) giữ nguyên giỏ hàng.

### 2.3. Nguyên tắc bảo mật Postgres (RLS + RPC)
- Bật `ROW LEVEL SECURITY` trên **mọi bảng** trong schema `public`.
- Client **không được phép** tự `UPDATE` cột `points`, `tier`, `expires_at` của `profiles` hay cột `sold` của `books` (tránh mở DevTools tự sửa điểm/hạng).
- Toàn bộ thao tác nhạy cảm đi qua **Postgres RPC (`SECURITY DEFINER`)** chạy trong 1 transaction nguyên tử:
  - `place_order(...)`: khóa dòng sách (`SELECT ... FOR UPDATE`), kiểm tra tồn kho, tính lại giá + mã giảm giá (`BOOK10`, `NEWMEMBER`) + chiết khấu hạng + điểm đổi/nhận trên server, tăng `books.sold`, tạo bản ghi `orders`, cập nhật `profiles.points`, xóa `cart_items`. Hỗ trợ idempotency theo `order_id` để bấm xác nhận nhiều lần không tạo đơn trùng.
  - `change_membership_tier(p_tier text)`: kiểm tra hạng hợp lệ (`free | silver | gold | platinum`), tính chu kỳ 30 ngày UTC, ghi `membership_history` và cập nhật `profiles`.
  - `expire_my_membership()`: kiểm tra nếu `expires_at <= now()` thì tự hạ về `free` và ghi lịch sử `expired = true`.

---

## 3. Thiết kế cơ sở dữ liệu Postgres (`supabase/migrations/`)

### 3.1. Danh sách bảng (khớp 1-to-1 với `src/types.ts` và `reading.ts`)

| Bảng | Khóa chính | Cột chính | Quyền RLS |
| :--- | :--- | :--- | :--- |
| `public.books` | `id` (text, slug) | `title`, `author`, `category`, `mood`, `price` (int), `stock` (int), `sold` (int default 0), `description`, `cover` (jsonb), `fictional` (bool) | `SELECT` công khai (`anon`, `authenticated`); không cho client `INSERT/UPDATE/DELETE` |
| `public.profiles` | `id` (uuid FK `auth.users`) | `name`, `phone`, `address`, `tier` (default `'free'`), `points` (int default 0), `started_at`, `expires_at`, `updated_at` | Chủ sở hữu (`auth.uid() = id`) được `SELECT`; chỉ được `UPDATE` 3 cột `name`, `phone`, `address` (khóa cột `points`, `tier`, `started_at`, `expires_at` bằng column privilege/trigger) |
| `public.membership_history` | `id` (uuid) | `user_id` (uuid FK `profiles`), `tier`, `price` (int), `expired` (bool default false), `changed_at` (timestamptz) | Chủ sở hữu chỉ được `SELECT`; ghi qua RPC `change_membership_tier` / `expire_my_membership` |
| `public.cart_items` | `(user_id, book_id)` | `user_id` (uuid FK `profiles`), `book_id` (text FK `books`), `quantity` (int `> 0`), `updated_at` | Chủ sở hữu toàn quyền `SELECT / INSERT / UPDATE / DELETE` |
| `public.orders` | `id` (text) | `user_id` (uuid FK `profiles`), `created_at`, `subtotal`, `member_discount`, `code_discount`, `points_used`, `points_discount`, `total`, `points_earned`, `code`, `tier`, `recipient` (jsonb), `lines` (jsonb) | Chủ sở hữu chỉ được `SELECT`; tạo đơn duy nhất qua RPC `place_order` |
| `public.reading_progress` | `(user_id, ebook_id)` | `user_id` (uuid FK `profiles`), `ebook_id` (text), `chapter` (int), `block` (int), `percent` (int 0–100), `marks` (jsonb), `updated_at` | Chủ sở hữu toàn quyền `SELECT / INSERT / UPDATE / DELETE` |
| `public.reader_settings` | `user_id` (uuid PK) | `size` (int default 18), `dark` (bool default false), `updated_at` | Chủ sở hữu toàn quyền `SELECT / INSERT / UPDATE` |

### 3.2. Trigger tự khởi tạo hồ sơ
- Tạo trigger `on_auth_user_created` trên `auth.users`: mỗi khi có user mới (kể cả Anonymous), tự động chèn 1 dòng vào `public.profiles` (`tier = 'free'`, `points = 0`) và `public.reader_settings`.

### 3.3. Dữ liệu khởi tạo (Seed)
- File `supabase/migrations/003_seed_books.sql` chèn đủ 16 đầu sách từ `src/data/books.ts` bằng `INSERT ... ON CONFLICT (id) DO NOTHING` để có thể chạy lại an toàn.

---

## 4. Thay đổi ở tầng Frontend & Docker/CI-CD

### 4.1. Cấu trúc file bổ sung trong `E:\BookWorld`
```text
supabase/
└── migrations/
    ├── 001_schema_rls.sql           # Bảng, index, trigger tạo profile, chính sách RLS
    ├── 002_rpc_business.sql         # RPC place_order, change_membership_tier, expire_my_membership
    └── 003_seed_books.sql           # Seed 16 đầu sách từ src/data/books.ts
src/
└── lib/
    └── supabase.ts                  # Khởi tạo createClient(url, key) khi có env, trả null nếu chạy offline/test
```

### 4.2. Cơ chế chuyển đổi sạch (`ShopProvider` & `reading.ts`)
- **Dual-mode an toàn:**
  - Nếu `supabase` là `null` (chạy unit test Vitest, Playwright không mạng hoặc chưa cấu hình `.env.local`): giữ nguyên luồng `localStorage` hiện tại, không làm gãy bất kỳ unit test nào đang pass.
  - Nếu `supabase` đã cấu hình: `ShopProvider.tsx` tải dữ liệu async (`books`, `session`, `profiles`, `cart_items`, `orders`, `membership_history`), hiển thị trạng thái `loading` / `error` rõ ràng, và mọi thao tác (`setQuantity`, `placeOrder`, `changeTier`, `saveProfile`) gọi thẳng bảng/RPC Supabase.
- **Tối ưu lượt ghi Ebook (`src/services/reading.ts`):** Debounce 1–2 giây khi lưu vị trí cuộn (`chapter`, `block`, `percent`) lên `reading_progress` để tránh gọi API liên tục mỗi lần người dùng lướt trang; riêng thêm/xóa bookmark và sửa ghi chú lưu ngay lập tức.

### 4.3. Cập nhật Docker & GitHub Actions (quan trọng cho Vite!)
Vì Vite nhúng biến `VITE_*` vào mã JS **tại thời điểm `npm run build`** (không đọc lúc container Nginx chạy):
- **`Dockerfile` (stage `builder`):** Khai báo:
  ```dockerfile
  ARG VITE_SUPABASE_URL
  ARG VITE_SUPABASE_PUBLISHABLE_KEY
  ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
  ENV VITE_SUPABASE_PUBLISHABLE_KEY=$VITE_SUPABASE_PUBLISHABLE_KEY
  ```
- **`.github/workflows/ci-cd.yml` (job `publish`):** Truyền `build-args` cho `docker/build-push-action` lấy từ **GitHub Repository Variables** (`vars.VITE_SUPABASE_URL`, `vars.VITE_SUPABASE_PUBLISHABLE_KEY`).
- **Supabase Dashboard -> Authentication -> URL Configuration:** Đặt **Site URL** là `https://techcommerce.id.vn` và thêm `http://localhost:5173/**`, `https://techcommerce.id.vn/**` vào **Redirect URLs**.

---

## 5. Lộ trình triển khai 5 giai đoạn

### Giai đoạn S0: Chuẩn bị Supabase & cấu hình môi trường
- Trên Supabase Dashboard (`bpqwumkyfvpaiflkypro`):
  1. Lấy `Project URL` và `Publishable / Anon key` (trong *Settings -> API*).
  2. Bật **Email** và **Anonymous Sign-Ins** (trong *Authentication -> Providers*).
  3. Cấu hình **Site URL** (`https://techcommerce.id.vn`) và **Redirect URLs**.
- Trong `E:\BookWorld`:
  - Cài `@supabase/supabase-js`.
  - Tạo `.env.example`, `.env.local` (đã nằm trong `.gitignore`) và `src/lib/supabase.ts`.
- **Nghiệm thu:** `npm run lint`, `npm run test`, `npm run build` đều pass.

### Giai đoạn S1: Chạy SQL Migration & Seed 16 đầu sách
- Viết 3 file SQL trong `supabase/migrations/` (`001_schema_rls.sql`, `002_rpc_business.sql`, `003_seed_books.sql`).
- Chạy migration lên project `bpqwumkyfvpaiflkypro` (qua SQL Editor trên Supabase Dashboard hoặc Supabase CLI / MCP).
- **Nghiệm thu:** Kiểm tra 7 bảng đã tạo, RLS đang **Enabled** trên tất cả bảng, `public.books` có đủ 16 cuốn, và test thử `SELECT` bằng `anon` key không đọc được dữ liệu của user khác.

### Giai đoạn S2: Tích hợp Auth, Hồ sơ & Membership
- Cập nhật `AccountPage.tsx`: hỗ trợ đăng ký/đăng nhập Email + Password, hiển thị trạng thái khách (Anonymous) cho phép nâng cấp tài khoản, sửa `name / phone / address`.
- Cập nhật `MembershipPage.tsx`: gọi RPC `change_membership_tier` và `expire_my_membership`, đọc `membership_history` từ Supabase.
- **Nghiệm thu:** Đăng nhập trên trình duyệt A -> đổi hạng sang `Gold` -> tải lại trang hoặc đăng nhập trên trình duyệt B vẫn giữ nguyên hạng `Gold` và lịch sử đổi hạng.

### Giai đoạn S3: Tích hợp Danh mục sách, Giỏ hàng & Đặt hàng (RPC `place_order`)
- Chuyển `ShopProvider.tsx` sang đọc tồn kho thực (`stock - sold`) từ `public.books` và đồng bộ `cart_items` theo `user_id`.
- Chuyển `CheckoutPage.tsx` gọi RPC `place_order`, xử lý thông báo lỗi rõ ràng khi thiếu tồn kho, mã sai hoặc tổng tiền lệch.
- Cập nhật `OrderPage.tsx` tải đơn từ `public.orders` theo `id`.
- **Nghiệm thu:** Đặt mua sách #13 (tồn = 1) -> `books.sold` tăng lên 1 trên Supabase -> mở tab ẩn danh khác vào sách #13 thấy đúng trạng thái **Hết hàng**. Kiểm tra gửi trùng `order_id` không trừ kho 2 lần.

### Giai đoạn S4: Tích hợp Tiến độ đọc & Cài đặt Ebook
- Cập nhật `src/services/reading.ts` và trang đọc Ebook đồng bộ `reading_progress` (debounce vị trí đọc, lưu ngay bookmark/ghi chú) và `reader_settings` lên Supabase.
- **Nghiệm thu:** Đọc tới chương 2, gắn bookmark + ghi chú -> đăng nhập trên thiết bị/trình duyệt khác mở đúng vị trí và ghi chú đó.

### Giai đoạn S5: Cập nhật Docker / CI-CD & Kiểm thử bảo mật
- Cập nhật `Dockerfile` và `.github/workflows/ci-cd.yml` để truyền `VITE_SUPABASE_URL` và `VITE_SUPABASE_PUBLISHABLE_KEY` lúc build.
- Kiểm tra bảo mật RLS thực tế: thử gửi `UPDATE profiles SET points = 999999, tier = 'platinum'` từ console trình duyệt phải bị Postgres **từ chối**.
- Chạy đủ `npm run lint`, `npm run test`, `npm run build`, `docker build` local kiểm tra kết nối Supabase thật.

---

## 6. Lưu ý & rủi ro cần biết trước khi làm
- **Giới hạn gói Free của Supabase:** Project không có truy cập sau 7 ngày sẽ tự tạm dừng (pause) — cần mở Dashboard bấm Resume hoặc dùng cron ping nhẹ `/rest/v1/books?select=id&limit=1` nếu muốn giữ online liên tục.
- **Không lưu dữ liệu nhạy cảm thật:** Vì vẫn là website minh họa bán sách, tuyệt đối không tạo bảng lưu số thẻ ngân hàng; giữ rõ nhãn demo ở Checkout.
- **Đồng bộ với Spring Boot sau này:** Nếu sau này vẫn muốn làm backend Java Spring Boot cho đồ án, Spring Boot có thể kết nối trực tiếp vào **chính cơ sở dữ liệu Postgres của Supabase này** (qua JDBC connection string) mà không cần chuyển dữ liệu sang SQL Server nữa.

---

## 7. Prompt bàn giao sẵn cho Claude Opus

```text
Hãy đọc kỹ file docs/BOOKWORLD_SUPABASE_PLAN.md trong thư mục dự án E:\BookWorld.
Trước khi sửa code, kiểm tra nhanh package.json, src/types.ts, src/services/storage.ts, src/context/ShopProvider.tsx, Dockerfile và .github/workflows/ci-cd.yml.
Triển khai tuần tự từ Giai đoạn S0 đến S5: giữ cơ chế dual-mode (không làm gãy unit test/Playwright offline khi thiếu env Supabase), bật RLS đầy đủ trên 7 bảng, xử lý place_order và change_membership_tier bằng Postgres RPC (SECURITY DEFINER), và tuyệt đối không đưa service_role key vào frontend hay Dockerfile.
Sau mỗi giai đoạn chạy `npm run lint`, `npm run test` và `npm run build` để xác nhận không lỗi rồi báo cáo ngắn gọn.
```
