# T2. Thiết kế

Bảng, cột, khóa và hàm dưới đây lấy từ cơ sở dữ liệu sau khi chạy đủ các file trong `supabase/migrations/`, không viết theo trí nhớ.

## 1. Kiến trúc

```mermaid
flowchart TB
  subgraph Trinh_duyet[Trình duyệt]
    R[Ứng dụng React]
  end
  subgraph May[Máy Windows, Docker]
    T[Cloudflare Tunnel]
    N[nginx: file tĩnh]
    M[Mailer Node.js]
    F[Media Node.js: bản thu, ảnh bìa]
  end
  subgraph SB[Supabase]
    AU[Đăng nhập: mật khẩu, mã OTP, Google]
    API[API PostgREST]
    DB[(PostgreSQL: bảng, RLS, hàm)]
  end
  G[Gmail SMTP]
  R -- HTTPS --> T --> N
  R -- JWT --> API --> DB
  R --> AU --> DB
  N -- /api --> F -- JWT của người nghe --> API
  M -- khóa mailer --> API
  M --> G
  AU --> G
```

| Tầng | Công nghệ | Trách nhiệm |
| :--- | :--- | :--- |
| Giao diện | React 19, TypeScript, Vite, Tailwind CSS | Hiển thị, nhập liệu, tính giá tạm để người mua xem trước |
| Phục vụ file | nginx trong Docker, qua Cloudflare Tunnel | Gửi file tĩnh; máy không mở cổng nào ra internet |
| API | PostgREST của Supabase | Đổi lời gọi HTTP thành lời gọi hàm và bảng, mang theo danh tính từ JWT |
| Nghiệp vụ | Hàm PL/pgSQL | Giá, kho, điểm, trạng thái đơn, phân quyền |
| Dữ liệu | PostgreSQL | Lưu trữ, ràng buộc, khóa dòng |
| Thư | Mailer Node.js | Lấy thư chờ trong cơ sở dữ liệu rồi gửi qua Gmail |
| File | Media Node.js, `sharp` | Phát bản thu âm theo quyền mở ebook, nhận ảnh bìa từ quản trị. Không giữ khóa bí mật: mọi quyền hỏi cơ sở dữ liệu bằng JWT của người gọi |

**Điểm chính:** không có máy chủ ứng dụng riêng. Trình duyệt gọi thẳng cơ sở dữ liệu qua API, nên mọi quy tắc quan trọng phải nằm trong cơ sở dữ liệu. Sửa giá bằng DevTools chỉ đổi con số trên màn hình; máy chủ tính lại và từ chối.

### 1.1. Phát hành

```mermaid
sequenceDiagram
  actor Dev as Người phát triển
  participant GH as GitHub Actions
  participant CR as GHCR
  participant PC as deploy.ps1 (mỗi 5 phút)
  participant W as Website
  Dev->>GH: push nhánh main
  GH->>GH: lint, unit test, test trình duyệt, test cơ sở dữ liệu
  GH->>CR: đẩy image gắn mã commit
  PC->>CR: kéo image mới
  PC->>W: khởi động bản mới
  alt Bản mới khỏe
    PC->>PC: ghi nhật ký
  else Bản mới lỗi
    PC->>W: quay về bản cũ
  end
```

Migration cơ sở dữ liệu chạy **trước** khi website cập nhật và giữ những gì bản website cũ còn đọc, để bản cũ vẫn chạy được trong lúc chuyển; thao tác đã đổi quy tắc thì báo tải lại trang hoặc đăng nhập.

## 2. ERD

Để dễ đọc, sơ đồ chia làm ba phần và chỉ ghi cột chính. Mọi cột có trong từ điển ở Mục 3. `auth.users` là bảng tài khoản do Supabase quản lý.

### 2.1. Bán hàng

```mermaid
erDiagram
  shipping_zones ||--o{ provinces : "gồm"
  provinces |o--o{ orders : "giao tới"
  provinces |o--o{ profiles : "địa chỉ"
  profiles |o--o{ orders : "đặt"
  profiles ||--o{ cart_items : "có giỏ"
  books ||--o{ cart_items : "nằm trong"
  profiles ||--o{ favorites : "yêu thích"
  books ||--o{ favorites : "được lưu"
  orders ||--|{ order_items : "gồm"
  books ||--o{ order_items : "được mua"
  orders ||--|{ order_events : "lịch sử"
  orders ||--o{ email_outbox : "báo thư"
  profiles ||--o{ email_outbox : "nhận"
  books {
    text id PK
    integer price
    integer stock
    integer sold
    boolean is_active
  }
  orders {
    text id PK
    uuid user_id FK
    text status
    text payment_status
    integer total
    text province_id FK
  }
  order_items {
    text order_id PK
    text book_id PK
    integer unit_price
    integer quantity
  }
  order_events {
    bigint id PK
    text order_id FK
    text status
    text actor
  }
  profiles {
    uuid id PK
    text tier
    integer points
    timestamptz expires_at
  }
  flash_sales ||--|{ flash_sale_items : "gồm"
  books ||--o{ flash_sale_items : "giảm giá"
  flash_sales |o--o{ order_items : "giá sale"
  promo_codes {
    text code PK
    text kind
    integer value
    integer used_count
  }
```

`orders.code` ghi lại mã đã dùng dưới dạng chữ, cố ý không có khóa ngoại tới `promo_codes`: đơn là hồ sơ của lúc mua.

### 2.2. Tài khoản và đọc sách

```mermaid
erDiagram
  auth_users ||--|| profiles : "hồ sơ"
  auth_users ||--o| admin_users : "có quyền"
  profiles ||--o{ membership_history : "đổi gói"
  profiles ||--o{ reading_progress : "đang đọc"
  ebook_texts ||--o{ reading_progress : "được đọc"
  profiles ||--o| trackers : "Sổ đọc"
  profiles ||--o{ reviews : "viết"
  books ||--o{ reviews : "được đánh giá"
  ebook_texts {
    text ebook_id PK
    text required_tier
    jsonb chapters
  }
  reading_progress {
    uuid user_id PK
    text ebook_id PK
    integer percent
    jsonb marks
  }
  reviews {
    uuid user_id PK
    text book_id PK
    integer rating
    boolean is_hidden
  }
```

### 2.3. Câu lạc bộ

```mermaid
erDiagram
  profiles ||--o{ club_posts : "viết"
  profiles ||--o{ club_comments : "bình luận"
  club_posts |o--o{ club_comments : "có"
  club_posts |o--o{ club_reports : "bị báo cáo"
  club_comments |o--o{ club_reports : "bị báo cáo"
  profiles ||--o{ club_reports : "báo cáo"
  profiles ||--o{ club_attendees : "đăng ký"
  profiles ||--o{ club_usage : "hạn mức ngày"
  profiles ||--o| club_bans : "bị khóa"
```

## 3. Từ điển dữ liệu

25 bảng, 176 cột trong schema `public`. PK là khóa chính, FK là khóa ngoại.

### 3.1. Danh mục và giao hàng


**`books`**: Sách, giá và kho.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `id` | text | Có | PK | Mã sách, cũng là địa chỉ trang |
| `title` | text | Có |  | Tên |
| `price` | integer | Có |  | Giá niêm yết (đồng), lớn hơn 0 |
| `stock` | integer | Có |  | Tổng số bản đã nhập |
| `sold` | integer | Có |  | Số bản đang giữ hoặc đã bán; không vượt `stock` |
| `author` | text | Có |  | Tác giả |
| `description` | text | Có |  | Mô tả |
| `category` | text | Có |  | Một trong 8 thể loại |
| `mood` | text | Có |  | Tâm trạng để lọc |
| `cover` | jsonb | Có |  | Màu và kiểu bìa vẽ bằng code |
| `cover_image` | text |  |  | Để dành cho ảnh bìa; hiện chưa dùng, ảnh đi theo bản phát hành |
| `fictional` | boolean | Có |  | Sách minh họa, không có thật |
| `is_active` | boolean | Có |  | Còn bán hay đang ẩn |

**`shipping_zones`**: Khu vực giao hàng.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `id` | text | Có | PK | Mã khu vực |
| `name` | text | Có |  | Tên |
| `fee` | integer | Có |  | Phí giao |
| `free_from` | integer | Có |  | Gói Free được miễn phí từ mức tiền sách này (sau giảm giá của gói, trước voucher và điểm); Silver từ 70%, Gold từ 40% mức này, Platinum luôn miễn phí |
| `days_min` | integer | Có |  | Số ngày sớm nhất |
| `days_max` | integer | Có |  | Số ngày muộn nhất |

**`provinces`**: 34 tỉnh, thành phố.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `id` | text | Có | PK | Mã tỉnh |
| `name` | text | Có |  | Tên, không trùng |
| `zone_id` | text | Có | FK `shipping_zones` | Thuộc khu vực nào |

**`promo_codes`**: Mã giảm giá.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `code` | text | Có | PK | Mã, 3–20 chữ hoa và số |
| `kind` | text | Có |  | `percent` hoặc `fixed` |
| `value` | integer | Có |  | Phần trăm hoặc số tiền |
| `max_discount` | integer |  |  | Giảm tối đa |
| `min_order` | integer | Có |  | Tiền sách tối thiểu |
| `first_order_only` | boolean | Có |  | Chỉ cho đơn đầu tiên |
| `usage_limit` | integer |  |  | Tổng số lượt; trống là không giới hạn |
| `used_count` | integer | Có |  | Số lượt đã dùng |
| `active` | boolean | Có |  | Đang bật |
| `expires_at` | timestamptz |  |  | Hết hạn lúc |
| `title` | text | Có |  | Tên khách thấy, tối đa 80 ký tự |
| `is_public` | boolean | Có |  | Hiện ở trang Voucher; tắt thì chỉ người biết mã dùng được |
| `starts_at` | timestamptz |  |  | Dùng được từ lúc |
| `min_tier` | text | Có |  | Gói thấp nhất được dùng |
| `per_user_limit` | integer |  |  | Số đơn không hủy mà mỗi người được dùng; trống là không giới hạn |
| `per_user_days` | integer |  |  | Chỉ đếm đơn trong chừng này ngày gần nhất, 1 đến 365; trống là đếm cả đời |

**`flash_sales`**: Đợt flash sale.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `id` | bigint | Có | PK | Số thứ tự |
| `title` | text | Có |  | Tên đợt |
| `starts_at` | timestamptz | Có |  | Bắt đầu với mọi người; Gold vào trước 30 phút, Platinum trước 2 giờ |
| `ends_at` | timestamptz | Có |  | Kết thúc, dài tối đa 7 ngày |
| `active` | boolean | Có |  | Tắt khi quản trị dừng đợt |

**`flash_sale_items`**: Sách trong đợt.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `sale_id` | bigint | Có | PK, FK `flash_sales` | Đợt |
| `book_id` | text | Có | PK, FK `books` | Sách |
| `sale_price` | integer | Có |  | Giá sale |
| `slots` | integer | Có |  | Số suất; không giữ sẵn sách trong kho |
| `sold` | integer | Có |  | Suất đã bán, không vượt `slots` |
| `per_user_limit` | integer | Có |  | Số cuốn mỗi người được mua giá sale |

### 3.2. Đơn hàng


**`orders`**: Đơn hàng.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `id` | text | Có | PK | Mã đơn `BW-` và 8 ký tự, do trình duyệt tạo để gửi lại không trùng |
| `user_id` | uuid |  | FK `profiles` | Người đặt; trống khi tài khoản đã xóa |
| `created_at` | timestamptz | Có |  | Lúc đặt |
| `subtotal` | integer | Có |  | Tiền sách theo giá lúc mua (giá flash sale nếu có), trước mọi khoản giảm |
| `member_discount` | integer | Có |  | Giảm theo gói |
| `code_discount` | integer | Có |  | Giảm theo mã |
| `points_used` | integer | Có |  | Số điểm đã dùng |
| `points_discount` | integer | Có |  | Tiền giảm nhờ điểm |
| `total` | integer | Có |  | Tổng phải trả, gồm phí giao |
| `points_earned` | integer | Có |  | Điểm sẽ cộng khi giao xong |
| `code` | text | Có |  | Mã đã dùng, chuỗi rỗng nếu không có |
| `tier` | text |  |  | Gói lúc đặt; trống với đơn khách đặt trước khi bắt buộc đăng nhập |
| `recipient` | jsonb | Có |  | Tên, điện thoại, địa chỉ, ghi chú; thành `{}` khi xóa tài khoản |
| `status` | text | Có |  | `pending`, `confirmed`, `shipping`, `delivered`, `cancelled` |
| `payment_method` | text | Có |  | `cod` hoặc `qr` |
| `payment_status` | text | Có |  | `unpaid`, `paid`, `refunded` |
| `paid_at` | timestamptz |  |  | Lúc trả tiền; trống đúng khi `unpaid` |
| `shipping_fee` | integer | Có |  | Phí giao |
| `province_id` | text |  | FK `provinces` | Tỉnh nhận; bắt buộc với đơn mới |
| `expected_from` | date |  |  | Dự kiến nhận từ ngày |
| `expected_to` | date |  |  | Dự kiến nhận đến ngày |
| `tracking_code` | text |  |  | Mã vận đơn mô phỏng, không trùng |

**`order_items`**: Dòng hàng; giữ tên và giá lúc mua.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `order_id` | text | Có | PK, FK `orders` | Đơn |
| `book_id` | text | Có | PK, FK `books` | Sách |
| `title` | text | Có |  | Tên sách lúc mua |
| `unit_price` | integer | Có |  | Giá lúc mua |
| `quantity` | integer | Có |  | Số cuốn |
| `flash_sale_id` | bigint |  | FK `flash_sales` | Đợt đã bán giá này; trống nếu mua giá thường |
| `list_price` | integer |  |  | Giá thường lúc đó, để hiện giá gạch; trống nếu mua giá thường |

**`order_events`**: Lịch sử đơn, chỉ thêm không sửa; riêng khi xóa tài khoản thì ghi chú bị xóa trắng.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `id` | bigint | Có | PK | Số thứ tự |
| `order_id` | text | Có | FK `orders` | Đơn |
| `status` | text | Có |  | Trạng thái đơn sau sự kiện |
| `payment_status` | text | Có |  | Trạng thái tiền sau sự kiện |
| `step` | text |  |  | Mốc trên đường giao; trống nếu là đổi trạng thái |
| `note` | text | Có |  | Ghi chú khách sẽ thấy |
| `actor` | text | Có |  | `customer`, `admin` hoặc `system` |
| `created_at` | timestamptz | Có |  | Lúc xảy ra |

**`cart_items`**: Giỏ hàng.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `user_id` | uuid | Có | PK, FK `profiles` | Chủ giỏ |
| `book_id` | text | Có | PK, FK `books` | Sách |
| `quantity` | integer | Có |  | 1 đến 99 |
| `added_at` | timestamptz | Có |  | Lúc thêm |

**`favorites`**: Sách yêu thích.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `user_id` | uuid | Có | PK, FK `profiles` | Chủ danh sách |
| `book_id` | text | Có | PK, FK `books` | Sách |
| `created_at` | timestamptz | Có |  | Lúc thêm; mới nhất hiện trước |

**`email_outbox`**: Thư chờ gửi.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `id` | bigint | Có | PK | Số thứ tự |
| `order_id` | text | Có | FK `orders` | Đơn |
| `user_id` | uuid | Có | FK `profiles` | Người nhận; địa chỉ chỉ tra lúc gửi |
| `kind` | text | Có |  | `placed`, `shipping`, `delivered`, `cancelled`, `admin_new` |
| `created_at` | timestamptz | Có |  | Lúc ghi |
| `attempts` | integer | Có |  | Số lần đã thử |
| `locked_until` | timestamptz |  |  | Mailer đang giữ tới lúc này |
| `sent_at` | timestamptz |  |  | Đã gửi lúc |
| `last_error` | text |  |  | Lỗi gần nhất |

### 3.3. Tài khoản và thành viên


**`profiles`**: Hồ sơ, gói và điểm.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `id` | uuid | Có | PK, FK `auth.users` | Trùng mã trong `auth.users` |
| `name` | text | Có |  | Họ tên nhận hàng |
| `phone` | text | Có |  | Số điện thoại |
| `address` | text | Có |  | Số nhà, đường |
| `tier` | text | Có |  | `free`, `silver`, `gold`, `platinum` |
| `points` | integer | Có |  | Điểm hiện có, không âm |
| `started_at` | timestamptz | Có |  | Gói bắt đầu |
| `expires_at` | timestamptz |  |  | Gói hết hạn; trống đúng khi `free` |
| `ward` | text | Có |  | Phường, xã |
| `province_id` | text |  | FK `provinces` | Tỉnh |
| `order_emails` | boolean | Có |  | Nhận thư về đơn hàng |

**`membership_history`**: Lịch sử gói.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `id` | bigint | Có | PK | Số thứ tự |
| `user_id` | uuid | Có | FK `profiles` | Thành viên |
| `tier` | text | Có |  | Gói |
| `price` | integer | Có |  | Giá minh họa lúc đổi |
| `expired` | boolean | Có |  | Tự về Free do hết hạn |
| `changed_at` | timestamptz | Có |  | Lúc đổi |
| `payment_id` | text |  | Duy nhất | Mã giao dịch mô phỏng, dạng `GT-` và 8 ký tự; trống khi về Free và với các lần đổi gói trước khi có trang thanh toán |

**`admin_users`**: Người quản trị, thêm bằng tay trong SQL Editor.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `user_id` | uuid | Có | PK, FK `auth.users` | Tài khoản |
| `created_at` | timestamptz | Có |  | Lúc cấp quyền |

### 3.4. Đọc sách


**`ebook_texts`**: Nội dung ebook; chỉ hàm `get_ebook` đọc được.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `ebook_id` | text | Có | PK | Mã ebook |
| `required_tier` | text | Có |  | Gói thấp nhất được đọc trọn |
| `chapters` | jsonb | Có |  | Các phần: tên và danh sách đoạn |

**`reading_progress`**: Chỗ đang đọc và dấu trang.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `user_id` | uuid | Có | PK, FK `profiles` | Người đọc |
| `ebook_id` | text | Có | PK, FK `ebook_texts` | Ebook |
| `chapter` | integer | Có |  | Phần |
| `block` | integer | Có |  | Đoạn |
| `percent` | integer | Có |  | Phần trăm cả cuốn |
| `marks` | jsonb | Có |  | Dấu trang kèm ghi chú |

**`trackers`**: Sổ đọc.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `user_id` | uuid | Có | PK, FK `profiles` | Chủ sổ |
| `data` | jsonb | Có |  | Kệ sách, lần đọc và mục tiêu |

**`reviews`**: Đánh giá của người đã nhận sách.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `id` | bigint | Có |  | Số thứ tự |
| `user_id` | uuid | Có | PK, FK `profiles` | Người viết; API không trả ra |
| `book_id` | text | Có | PK, FK `books` | Sách |
| `display_name` | text | Có |  | Tên hiển thị tự chọn |
| `rating` | integer | Có |  | 1 đến 5 sao |
| `body` | text | Có |  | Nhận xét, tối đa 1.000 ký tự |
| `is_hidden` | boolean | Có |  | Quản trị đã ẩn |
| `created_at` | timestamptz | Có |  | Lúc viết |
| `updated_at` | timestamptz | Có |  | Lúc sửa |

### 3.5. Câu lạc bộ


**`club_posts`**: Bài viết.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `id` | uuid | Có | PK | Mã bài |
| `club_id` | text | Có |  | Một trong ba câu lạc bộ |
| `user_id` | uuid | Có | FK `profiles` | Người viết; API không trả ra |
| `display_name` | text | Có |  | Tên hiển thị |
| `title` | text | Có |  | Tiêu đề, tối đa 120 ký tự |
| `body` | text | Có |  | Nội dung, tối đa 2.000 ký tự |
| `is_hidden` | boolean | Có |  | Đang ẩn |
| `is_cleared` | boolean | Có |  | Quản trị đã xem và quyết định |
| `created_at` | timestamptz | Có |  | Lúc viết |
| `edited_at` | timestamptz |  |  | Lúc sửa |

**`club_comments`**: Bình luận dưới bài của thành viên hoặc bài mẫu.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `id` | uuid | Có | PK | Mã bình luận |
| `post_id` | uuid |  | FK `club_posts` | Bài của thành viên |
| `sample_id` | text |  |  | Hoặc bài mẫu nằm trong code; có đúng một trong hai |
| `user_id` | uuid | Có | FK `profiles` | Người viết |
| `display_name` | text | Có |  | Tên hiển thị |
| `body` | text | Có |  | Tối đa 500 ký tự |
| `is_hidden` | boolean | Có |  | Đang ẩn |
| `is_cleared` | boolean | Có |  | Quản trị đã quyết định |
| `created_at` | timestamptz | Có |  | Lúc viết |

**`club_attendees`**: Đăng ký buổi đọc.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `club_id` | text | Có | PK | Câu lạc bộ |
| `meeting_on` | date | Có | PK | Ngày |
| `user_id` | uuid | Có | PK, FK `profiles` | Người đăng ký |

**`club_reports`**: Báo cáo nội dung.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `id` | bigint | Có | PK | Số thứ tự |
| `post_id` | uuid |  | FK `club_posts` | Bài bị báo cáo |
| `comment_id` | uuid |  | FK `club_comments` | Hoặc bình luận; có đúng một trong hai |
| `user_id` | uuid | Có | FK `profiles` | Người báo cáo, mỗi người một lần |
| `created_at` | timestamptz | Có |  | Lúc báo cáo |

**`club_usage`**: Hạn mức trong ngày; xóa bài không lấy lại lượt.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `user_id` | uuid | Có | PK, FK `profiles` | Thành viên |
| `day` | date | Có | PK | Ngày, giờ Việt Nam |
| `posts` | integer | Có |  | Số bài |
| `comments` | integer | Có |  | Số bình luận |
| `reports` | integer | Có |  | Số báo cáo |

**`club_bans`**: Người bị khóa quyền viết.

| Cột | Kiểu | Bắt buộc | Khóa | Ý nghĩa |
| :--- | :--- | :-: | :--- | :--- |
| `user_id` | uuid | Có | PK, FK `profiles` | Tài khoản |
| `created_at` | timestamptz | Có |  | Lúc khóa |

Ngoài ra có bảng `private.mailer_token` giữ mã băm của khóa mailer; API không truy cập được schema `private`.

## 4. Sơ đồ trạng thái đơn

```mermaid
stateDiagram-v2
  [*] --> pending : đặt đơn, giữ kho
  pending --> confirmed : quản trị duyệt (QR phải đã trả)
  pending --> cancelled : khách hoặc quản trị hủy, hoặc khách xóa tài khoản
  confirmed --> shipping : bắt đầu giao, sinh mã vận đơn
  confirmed --> cancelled : quản trị hủy, hoặc khách xóa tài khoản
  shipping --> delivered : giao xong, cộng điểm
  shipping --> cancelled : giao không thành, hoặc khách xóa tài khoản
  delivered --> [*]
  cancelled --> [*] : trả kho, suất flash sale, điểm, lượt mã
```

Trạng thái tiền chạy riêng:

```mermaid
stateDiagram-v2
  [*] --> unpaid
  unpaid --> paid : QR, khách xác nhận mô phỏng
  unpaid --> paid : COD, khi đơn đã giao
  paid --> refunded : đơn bị hủy
```

## 5. Sơ đồ tuần tự

### 5.1. Đặt hàng

```mermaid
sequenceDiagram
  actor K as Người mua
  participant W as Website
  participant F as place_order
  participant D as Bảng
  K->>W: Bấm Xác nhận đơn
  W->>F: mã đơn, sách, mã giảm giá, tổng đang hiện
  F->>D: Khóa hồ sơ, hạ gói nếu hết hạn
  F->>D: Đã có đơn mang mã này chưa?
  alt Đã có
    F-->>W: Trả lại đơn cũ
  else Chưa có
    F->>D: Khóa các dòng sách theo thứ tự mã
    F->>F: Kiểm tra kho
    F->>D: Khóa suất flash sale của các sách đó, rồi mã giảm giá
    F->>F: Tính lại giá, mã, điểm, phí giao
    alt Có điều kiện không đạt
      F-->>W: Lỗi BW001, không ghi gì
    else Hợp lệ
      F->>D: Tăng sold của sách, suất đã bán và lượt dùng mã
      F->>D: Ghi orders, order_items, order_events
      D->>D: Trigger ghi email_outbox
      F->>D: Trừ điểm, bỏ sách đã đặt khỏi giỏ
      F-->>W: Đơn pending
    end
  end
  W-->>K: Trang đơn hoặc lý do bị từ chối
```

Các điều kiện: người gọi có tài khoản, sách còn bán và đủ kho, không quá số suất flash sale còn lại, mã dùng được, tổng tiền khớp, đơn không quá 30 cuốn, và người mua có dưới 10 đơn chờ xác nhận và dưới 20 đơn trong 24 giờ qua.

### 5.2. Hủy đơn

```mermaid
sequenceDiagram
  actor K as Khách
  participant F as cancel_my_order
  participant C as cancel_order
  participant D as Bảng
  K->>F: Hủy đơn
  F->>D: Khóa đơn của chính người gọi
  alt Đơn đang pending
    F->>C: hủy, có trả điểm
    C->>D: Trả điểm đã dùng
    C->>D: Khóa sách, giảm sold
    C->>D: Khóa suất flash sale của đơn, giảm số suất đã bán
    C->>D: Giảm lượt dùng mã
    C->>D: status = cancelled, tiền đã trả thành refunded
    C->>D: Ghi order_events
    F-->>K: Đơn đã hủy
  else Đã hủy từ trước
    F-->>K: Trả đơn, không đổi gì
  else Đã được duyệt
    F-->>K: Không tự hủy được nữa
  end
```

## 6. Phân quyền

- **Mọi bảng bật Row Level Security.** Vai trò `anon` chỉ đọc được `books`, `shipping_zones`, `provinces`.
- Người có phiên đọc được dữ liệu của chính mình, và chỉ ghi thẳng vào `cart_items`, `favorites`, `reading_progress`, `trackers` cùng vài cột liên lạc của `profiles`. Phiên khách ẩn danh còn lại từ bản trước không ghi được vào `cart_items` và `favorites`.
- Mọi thay đổi về tiền, kho, điểm, gói và trạng thái phải đi qua hàm. Hàm chạy bằng quyền chủ (`security definer`) với `search_path` rỗng, tự kiểm tra người gọi.
- Hàm `admin_*` gọi `require_admin()` ở dòng đầu. Phiên chỉ dùng mật khẩu bị từ chối: phải có dấu OTP hoặc Google trong JWT.
- Bảng không có chính sách nào (`admin_users`, `promo_codes`, `flash_sales`, `flash_sale_items`, `order_items`, `order_events`, `ebook_texts`, `email_outbox`, `reviews`, các bảng `club_*`) thì trình duyệt không đọc được; chỉ hàm đọc.

### 6.1. 41 hàm API

"Có phiên" gồm cả phiên khách ẩn danh có từ trước, nay website không tạo mới; "Thành viên" nghĩa là hàm tự từ chối phiên khách.

| Hàm | Ai gọi được | Việc |
| :--- | :--- | :--- |
| `get_my_shop` | Có phiên | Trả giỏ, sách yêu thích, đơn, hồ sơ, tiến độ đọc trong một lần gọi |
| `place_order` | Thành viên | Đặt đơn: khóa kho, tính lại giá, ghi đơn |
| `check_promo` | Thành viên | Thử một mã giảm giá |
| `flash_sale` | Mọi người | Đợt đang chạy hoặc sắp mở trong 24 giờ, giờ máy chủ, giờ mở với người gọi và số suất người đó còn mua được |
| `my_vouchers` | Mọi người | Voucher công khai và lý do người gọi chưa dùng được |
| `cancel_my_order` | Có phiên | Tự hủy đơn đang `pending` |
| `confirm_qr_demo` | Có phiên | Giả làm đã chuyển khoản |
| `buy_tier` | Thành viên | Trả tiền gói (mô phỏng): 30 ngày, cộng 30 ngày nếu cùng gói, trừ phần chưa dùng nếu lên gói |
| `change_tier` | Thành viên | Về gói Free |
| `delete_my_account` | Có phiên | Xóa tài khoản, giữ đơn ẩn danh |
| `get_ebook` | Mọi người | Trả trọn cuốn hoặc 12 đoạn đọc thử, tùy gói |
| `ebook_access` | Mọi người | Người gọi có được mở trọn cuốn không; chữ và bản thu âm dùng chung luật này |
| `book_reviews` | Mọi người | Đánh giá của một cuốn, không lộ người viết |
| `save_review` | Thành viên | Viết hoặc sửa đánh giá, chỉ người đã nhận sách |
| `delete_my_review` | Có phiên | Xóa đánh giá của mình |
| `club_feed` | Mọi người | Bài, bình luận và số người đăng ký của một câu lạc bộ |
| `save_club_post` | Thành viên | Viết bài |
| `edit_club_post` | Có phiên | Sửa bài của mình |
| `delete_club_post` | Có phiên | Xóa bài của mình |
| `add_club_comment` | Thành viên | Bình luận |
| `delete_club_comment` | Có phiên | Xóa bình luận của mình |
| `set_club_attendance` | Thành viên | Đăng ký hoặc hủy buổi đọc |
| `report_club_item` | Thành viên | Báo cáo nội dung |
| `admin_dashboard` | Quản trị | Số liệu tổng quan |
| `admin_orders` | Quản trị | Danh sách đơn, 50 đơn mỗi trang |
| `admin_set_order_status` | Quản trị | Chuyển trạng thái đơn |
| `admin_add_tracking` | Quản trị | Thêm mốc giao hàng |
| `admin_save_book` | Quản trị | Thêm hoặc sửa sách |
| `admin_add_stock` | Quản trị | Nhập hoặc giảm kho |
| `admin_promos` | Quản trị | Danh sách mã giảm giá |
| `admin_save_promo` | Quản trị | Thêm hoặc sửa mã |
| `admin_flash_sales` | Quản trị | Danh sách đợt flash sale |
| `admin_save_flash_sale` | Quản trị | Mở đợt mới, hoặc sửa đợt còn hơn 2 giờ mới mở |
| `admin_stop_flash_sale` | Quản trị | Dừng đợt, giá về ngay |
| `admin_reviews` | Quản trị | Danh sách đánh giá |
| `admin_hide_review` | Quản trị | Ẩn hoặc hiện đánh giá |
| `admin_club_items` | Quản trị | Bài và bình luận, thứ bị báo cáo lên đầu |
| `admin_hide_club_item` | Quản trị | Ẩn hoặc giữ nội dung |
| `admin_ban_club_writer` | Quản trị | Khóa hoặc mở quyền viết |
| `claim_emails` | Mailer | Mailer lấy thư chờ; cần khóa của mailer |
| `finish_email` | Mailer | Mailer báo kết quả; cần khóa của mailer |

### 6.2. 28 hàm nội bộ

Nằm trong schema `private`, không ai gọi được qua API.

| Hàm nội bộ | Việc |
| :--- | :--- |
| `tier_info` | Bảng quyền lợi của bốn gói |
| `tier_rank` | Gói nào cao hơn gói nào |
| `create_profile` | Trigger: tạo hồ sơ khi có tài khoản mới |
| `current_profile` | Khóa hồ sơ người gọi và hạ gói đã hết hạn |
| `is_guest` | Phiên này có phải khách ẩn danh |
| `tier_turn` | Giới hạn 10 lần đổi gói trong 24 giờ |
| `tier_quote` | Giá một gói với một người lúc này: phần được trừ, ngày hết hạn; trống nếu chưa mua được |
| `is_admin` | Có trong `admin_users` và đã đăng nhập bằng OTP hoặc Google |
| `require_admin` | Dừng lại nếu không phải quản trị |
| `order_json` | Dạng JSON của một đơn |
| `find_promo` | Tìm mã, báo lý do nếu không dùng được; chỉ khóa mã khi đặt đơn |
| `open_sale` | Đợt đang mở với người được vào sớm từng ấy phút; đợt trước chưa hết thì chưa có đợt sau |
| `flash_bought` | Số cuốn một người đã mua trong đợt, không tính đơn đã hủy |
| `promo_refusal` | Lý do một người chưa dùng được mã; danh sách voucher và lúc đặt hàng cùng hỏi hàm này |
| `my_order` | Khóa một đơn của người gọi |
| `cancel_order` | Hoàn kho, suất flash sale, điểm, lượt mã |
| `release_orders` | Trigger: hủy đơn dở và ẩn danh khi xóa tài khoản |
| `require_province` | Trigger: đơn mới phải có tỉnh |
| `limit_open_orders` | Trigger: mỗi tài khoản có tối đa 10 đơn chờ xác nhận và 20 đơn trong 24 giờ |
| `limit_order_size` | Trigger: tối đa 30 cuốn mỗi đơn |
| `queue_emails` | Trigger: ghi thư chờ khi đơn được nhận, bắt đầu giao, đã giao hoặc bị hủy; tối đa 20 thư mỗi khách trong 24 giờ |
| `new_mailer_token` | Tạo khóa mới cho mailer |
| `check_mailer` | Kiểm tra khóa của mailer |
| `may_review` | Người gọi đã nhận cuốn này chưa |
| `club_today` | Ngày hôm nay theo giờ Việt Nam |
| `club_turn` | Trừ một lượt trong hạn mức ngày |
| `club_name` | Kiểm tra tên hiển thị, chặn giả danh cửa hàng |
| `club_comments_json` | Bình luận của một bài |

### 6.3. Trigger

| Trigger | Bảng | Việc |
| :--- | :--- | :--- |
| `bookworld_create_profile` | `auth.users` | Tạo hồ sơ khi có tài khoản mới |
| `bookworld_release_orders` | `profiles` | Hủy đơn dở, ẩn danh đơn cũ trước khi xóa hồ sơ |
| `bookworld_queue_emails` | `order_events` | Ghi thư chờ gửi |
| `orders_require_province` | `orders` | Từ chối đơn mới không có tỉnh |
| `orders_limit_open` | `orders` | Giới hạn số đơn chờ xác nhận và số đơn trong 24 giờ của một người |
| `order_items_limit_size` | `order_items` | Giới hạn số cuốn của một đơn |

## 7. Tranh chấp và thứ tự khóa

- Đặt đơn khóa các dòng sách theo thứ tự mã. Hai người mua cùng những cuốn đó theo thứ tự khác nhau không chờ nhau vòng tròn.
- Thứ tự khóa chung cho đặt và hủy: đơn, hồ sơ, sách, suất flash sale, mã giảm giá. Lưu đợt flash sale cũng khóa sách trước, đợt sau; khóa ngược lại thì người đặt đơn đúng lúc đợt mở có thể bị lỗi khóa chéo.
- Suất flash sale có ràng buộc `sold` từ 0 tới `slots`, và hai đợt đang bật không được trùng giờ (ràng buộc loại trừ trên khoảng thời gian).
- Hủy và duyệt đều khóa đơn trước. Ai tới trước thắng; người sau nhận thông báo đơn vừa đổi.
- Kho có ràng buộc `sold <= stock` ở bảng, là lớp chặn cuối nếu hàm có lỗi.
