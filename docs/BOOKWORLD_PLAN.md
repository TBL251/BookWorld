# BookWorld: Plan

> Plan đồ án của dự án, cập nhật ngày 28/12/2026, đã đối chiếu với code ở commit `6d0045e`. Nhiều người cùng sửa file này: đọc lại bản mới nhất trước khi làm.
> Hướng dẫn thao tác nằm riêng: chạy và phát hành ở [README](../README.md), cấu hình Supabase ở [SUPABASE_SETUP](SUPABASE_SETUP.md), lộ trình bán sách thật (tạm gác) ở [REAL_COMMERCE_ROADMAP](REAL_COMMERCE_ROADMAP.md).
> Các plan cũ đã làm xong (R1, R2, R3, Supabase) nằm trong lịch sử git, thư mục `docs/` tại commit `6d0045e`.
> Repo này công khai: không ghi mật khẩu, khóa, số tài khoản, email cá nhân hay giá nhập vào đây.

| Phần | Nội dung | Trạng thái |
| :--- | :--- | :--- |
| Mục 0 | Đã làm xong những gì | Đang chạy trên website |
| **Mục 1–10** | **Hoàn thiện đồ án,** chia sáu đợt ở Mục 6. Đợt 1: đơn hàng, giao hàng mô phỏng, quản trị | **Đã làm xong phần code và tài liệu;** còn việc cần người làm, xem [REPORT](do-an/REPORT.md), Mục 4. Đợt 1 đã phát hành 28/12/2026 lúc 23:08; đợt 2 (email, đánh giá) đã phát hành lúc 23:41; đợt 3 (bìa mẫu, Hero, trang chủ) và đợt 4 (24 cuốn, bìa, cửa hàng, chi tiết sách), đợt 5 (câu lạc bộ dùng chung, năm trang mới), đợt 6 (khóa ebook, lỗi thiết bị) phát hành 29/12/2026 |
| Mục 11 | Quy tắc chung phải giữ khi sửa code | Đang áp dụng |

## 0. Hiện trạng

Website: https://techcommerce.id.vn, chạy bằng Docker trên máy này, dữ liệu trên Supabase gói miễn phí.

| Bản | Nội dung | Trạng thái |
| :--- | :--- | :--- |
| R1 | Trang chủ, cửa hàng, giỏ, đặt hàng minh họa | Xong |
| R2 | Tài khoản, bốn gói thành viên, điểm | Xong |
| Supabase | Đăng ký và đăng nhập OTP, Google, giỏ và đơn theo tài khoản, kho chung | Xong |
| R3 | Ebook, Nghe sách, Sổ đọc, Trợ lý tìm sách, Câu lạc bộ | Xong |
| Đồ án, đợt 1 | Đơn hàng, giao hàng mô phỏng, trang quản trị | Xong |
| Đồ án, đợt 2–6 | Mục 6 | Xong, trừ thử trên điện thoại thật |
| Tài liệu T1–T4 | [docs/do-an](do-an/README.md) | Xong bản đầu, chờ điền thông tin sinh viên và mẫu của trường |

**Khác với đặc tả ban đầu:** Nghe sách dùng giọng của trình duyệt thay vì trình phát mô phỏng, nên không có thanh sóng, tua theo giây và yêu thích. Trợ lý không lưu lịch sử tìm kiếm.

**Chưa kiểm tra:** điện thoại thật (kể cả Safari trên iPhone); quên mật khẩu với Gmail thật; Trợ lý trên website thật khi đã đăng nhập; website tự chạy lại sau khi khởi động lại máy.

## 1. Mục tiêu và phạm vi

**Tên đề tài:** Xây dựng website bán sách trực tuyến (BookWorld).

Nộp được một đồ án trọn vẹn, gồm ba thứ:

1. **Phần mềm chạy được trọn quy trình bán hàng:** khách đặt đơn, admin duyệt và giao, khách nhận điểm; hủy đơn thì hoàn kho; admin tự quản lý sách, kho và mã giảm giá.
2. **Tài liệu:** use case, ERD, sơ đồ, báo cáo, slide.
3. **Buổi trình diễn không phụ thuộc mạng.**

Chi phí 0đ, giữ hạ tầng hiện có: website chạy trên máy của bạn, dữ liệu trên Supabase.

**Mô hình: chỉ bán online, giao tận nơi.** Không có cửa hàng, không bán tại quầy, không nhận sách tại chỗ. Vì vậy:

- Mọi đơn đều đặt trên website và đều có địa chỉ giao hàng.
- Admin chỉ xử lý đơn từ website. Không có màn hình tạo đơn tại quầy, in hóa đơn bán lẻ hay quét mã vạch.
- Chỉ có một kho.
- Thanh toán: COD (trả khi nhận hàng) hoặc chuyển khoản QR.
- **Mô phỏng đầy đủ quy trình của một shop online:** phí giao theo khu vực, ngày dự kiến nhận, mã vận đơn, từng bước giao hàng, email báo đơn. Chỉ khác shop thật ở chỗ không thu tiền và không gửi hàng, và trang ghi rõ điều đó.
- Khách theo dõi đơn, hủy đơn và xem điểm ngay trên website, ở mọi thiết bị.

**Giữ nguyên:** bảng màu, chữ, logo, đăng ký và đăng nhập OTP, Google, gói thành viên, Ebook, Nghe sách, Sổ đọc, Trợ lý tìm sách, Câu lạc bộ, bản thử trong trình duyệt (chỉ để chạy test).

| Nhóm | Gồm | Mức |
| :--- | :--- | :--- |
| **D1–D4** | Đơn hàng, giao hàng mô phỏng, quản trị, phát hành | Bắt buộc, làm trước |
| **T1–T4** | Tài liệu nộp và chuẩn bị trình diễn, làm song song | Bắt buộc |
| **E1** | Email báo đơn hàng | Bạn chọn |
| **M2** | Đánh giá sách | Bạn chọn |
| **M4–M5** | 24 cuốn, 8 thể loại, ảnh bìa minh họa | Bạn chọn |
| **C1** | Câu lạc bộ dùng chung | Bạn chọn |
| **G1–G5** | Thiết kế lại **cả website** theo cảm hứng landonorris.com, giữ bảng màu | Bạn chọn |
| **M1** | Sửa lỗi giao diện trên thiết bị thật | Lỗi Chặn và Cao là bắt buộc |
| **M3** | Khóa Ebook ở máy chủ | Nên làm |
| **M6** | Giọng đọc thu sẵn | Làm, từ 02/01/2027 |

**Không làm:** bán tại quầy, nhận tại cửa hàng, thanh toán thật, giao hàng thật, giấy tờ kinh doanh, thuế, trả hàng sau khi đã giao, nhiều kho, phân quyền nhiều cấp, lấy ảnh bìa có bản quyền của nhà xuất bản.

**Đổi ngày 02/01/2027:** chủ website chốt làm M6 và tải ảnh bìa từ `/admin`, hai việc trước đó ghi là không làm. Lý do: giọng của thiết bị không có trên nhiều máy (Chrome trên Windows thường không có giọng Việt), và sách thêm từ `/admin` chỉ có bìa chữ.

**Vẫn là website minh họa.** Giữ mọi nhãn "minh họa" và câu nhắc đừng nhập thông tin thật.

### 1.1. Cổng phải qua trước D1

| # | Cần chốt | Vì sao | Mặc định nếu chưa có câu trả lời |
| :-: | :--- | :--- | :--- |
| 1 | Công nghệ | Tài liệu ý tưởng gốc đề xuất Spring Boot và SQL Server | **Đã chốt 28/12/2026: không giới hạn công nghệ.** Giữ React và Supabase, giải thích lý do trong báo cáo |
| 2 | Tiêu chí chấm, mẫu báo cáo | Quyết định T1–T4 và phần nào của M đáng làm | Theo Mục 1.2 |
| 3 | Ngày nộp và ngày bảo vệ | Quyết định phần bị cắt | Chưa có |

Câu 2 và 3 chưa có thì vẫn làm được D1, nhưng nên có trước khi bắt đầu đợt 3.

### 1.2. Đối chiếu với yêu cầu gốc

Mức ưu tiên lấy từ Mục 14 của tài liệu ý tưởng. Khi có tiêu chí chấm chính thức thì sửa bảng này trước.

| Mức | Yêu cầu | Hiện tại | Sẽ làm ở |
| :-: | :--- | :--- | :--- |
| P0 | Đăng ký, đăng nhập, quên mật khẩu, hồ sơ | Có | |
| P0 | Phân quyền | Có | D1, D3: hai vai trò, khách và admin. Không làm vai trò nhân viên |
| P0 | Tìm, lọc, xem chi tiết sách | Có, trừ lọc theo đánh giá và nhà xuất bản | |
| P0 | Quản lý sách và kho | Có | D1, D3 |
| P0 | Giỏ hàng, đặt hàng, chọn cách trả | Có | D2 |
| P0 | Theo dõi, hủy, hoàn tiền | Có | D1, D2. Hoàn tiền là mô phỏng |
| P0 | Quản lý đơn, tổng quan doanh thu | Có | D3 |
| P0 | Thành viên bốn gói, tự hết hạn, lịch sử gói | Có | |
| P1 | Mã giảm giá, điểm thưởng | Có | D1, D3 |
| P1 | Ebook, dấu trang, ghi chú, tiến độ | Có | |
| P1 | Kiểm tra quyền Ebook ở máy chủ | Có | M3 |
| P1 | Trợ lý tìm sách | Có, theo từ khóa, không phải AI | |
| P1 | Sổ đọc, mục tiêu, biểu đồ | Có | |
| P1 | Đánh giá sách sau khi mua | Có | M2 |
| P2 | Nghe sách | Có, bằng giọng của trình duyệt | |
| P2 | Câu lạc bộ, sự kiện | Có, dùng chung | C1: dùng chung, có kiểm duyệt |
| | Thông báo về đơn hàng | Có | E1, qua email |
| | Theo dõi vận chuyển | Có | D1, D2, D3, mô phỏng |
| | Hỗ trợ khách, quản lý tài khoản, cấu hình gói, nhà xuất bản | Chưa | **Không làm.** Nêu trong phần hướng phát triển của báo cáo |

## 2. Vấn đề cần sửa

| # | Hiện tại | Sửa thành |
| :-: | :--- | :--- |
| 1 | `books` trong cơ sở dữ liệu chỉ có tên, giá, kho. Phần còn lại nằm trong `src/data/books.ts` | Cơ sở dữ liệu là nguồn duy nhất khi chạy với Supabase |
| 2 | Đơn không có trạng thái, không hủy được | Có vòng đời đơn, lịch sử và hủy hoàn kho |
| 3 | Xóa tài khoản xóa luôn đơn | Giữ đơn, xóa thông tin cá nhân trong đơn |
| 4 | Điểm được cộng ngay khi đặt | Chỉ cộng khi đơn đã giao |
| 5 | `BOOK10`, `NEWMEMBER` viết cứng ở SQL và `src/services/pricing.ts` | Bảng `promo_codes` |
| 6 | Không có quản trị | Trang `/admin`, quyền kiểm tra trong cơ sở dữ liệu |
| 7 | Dòng hàng nằm trong cột JSON `orders.lines`, không có khóa ngoại tới sách | Bảng `order_items` |

## 3. Quy tắc nghiệp vụ

### 3.1. Trạng thái đơn

| Từ | Sang | Ai làm | Điều kiện |
| :--- | :--- | :--- | :--- |
| *(đặt đơn)* | `pending` | Khách | Đủ kho, đúng giá |
| `pending` | `confirmed` | Admin | Đơn QR phải `paid` trước |
| `pending` | `cancelled` | Khách hoặc admin | |
| `confirmed` | `shipping` | Admin | |
| `confirmed` | `cancelled` | Admin | |
| `shipping` | `delivered` | Admin | |
| `shipping` | `cancelled` | Admin | Giao không thành |

`delivered` và `cancelled` là trạng thái cuối. Mọi bước khác bị từ chối.

### 3.2. Trạng thái tiền

Tách riêng khỏi trạng thái đơn, chỉ có `unpaid`, `paid`, `refunded`.

- **COD:** thành `paid` khi đơn `delivered`.
- **QR mô phỏng:** thành `paid` khi khách bấm xác nhận. Đơn **vẫn `pending`**, chờ admin duyệt. Nhờ vậy khách đã trả vẫn tự hủy được, và admin luôn là người duyệt.
- **Hủy đơn đã `paid`:** thành `refunded`.
- Ghi `paid_at` khi thành `paid`.
- **Đơn QR chưa trả vẫn giữ kho,** không tự hết hạn. Admin lọc "QR chưa trả" rồi hủy tay. Không làm hủy tự động vì cần thêm tác vụ chạy ngầm.

### 3.3. Kho, điểm, mã

| Việc | Đặt đơn | Hủy đơn | Đã giao |
| :--- | :--- | :--- | :--- |
| `books.sold` | Tăng | Giảm lại | Giữ |
| Điểm khách dùng | Trừ | Trả lại | Giữ |
| Điểm khách nhận | Chưa cộng | Không cộng | Cộng một lần |
| `promo_codes.used_count` | Tăng | Giảm lại | Giữ |

- `points_earned` tính theo gói lúc đặt và lưu trong đơn. Đổi gói sau đó không làm thay đổi.
- "Đơn đầu tiên" nghĩa là khách chưa có đơn nào **khác `cancelled`**. Trình duyệt và SQL phải dùng cùng quy tắc.
- Mỗi đơn dùng tối đa một mã.

**Quy ước tồn kho của bản minh họa:**

- `books.stock` là tổng số bản có thể bán đã nhập hoặc điều chỉnh, trước khi trừ số đã giữ/bán. `books.sold` là số bản đang được giữ hoặc đã giao của các đơn khác `cancelled`. Số còn bán = `stock - sold`, không âm.
- Đặt đơn tăng `sold`; hủy giảm `sold` đúng một lần. Giao thành công giữ nguyên `sold`. Nhập thêm tăng `stock`. Điều chỉnh giảm chỉ được nếu `stock` mới vẫn ≥ `sold`. Bản minh họa giả định đơn giao không thành công có thể bán lại.
- Ví dụ nghiệm thu: nhập 10 bản (`stock=10, sold=0, còn=10`), đặt hai đơn mỗi đơn 1 bản (`10,2,8`), hủy một đơn (`10,1,9`), nhập thêm 3 bản (`13,1,12`). Hủy lại đơn cũ không đổi số lượng. Giao đơn còn lại vẫn là `13,1,12`.
- Số bán thực cho bảng xếp hạng có thể lấy từ dòng đơn `delivered`; không dùng `sold` làm số đã giao. Nhãn tồn trên giao diện luôn là số còn bán.

### 3.4. Doanh thu

Tổng tiền đã thu mô phỏng là tổng `total` của đơn có `payment_status = 'paid'`, tính theo ngày `paid_at`, giờ Việt Nam. Đơn chưa trả tiền **không tính**; hiện riêng ở ô "Chờ thu". Sách bán chạy tính theo số bản của đơn `delivered`.

Đây là chỉ số **tiền đã thu mô phỏng**, có thể gồm đơn QR còn chờ duyệt. Ghi nhãn này trên bảng tổng quan để phân biệt với số đơn đã giao. Đơn `refunded` không nằm trong tổng; khi hoàn, tổng của ngày thu ban đầu giảm. Bảng sách bán chạy hiển thị số lượng của đơn `delivered` theo quy ước tại Mục 3.3.

### 3.5. Xóa tài khoản

Trang Quyền riêng tư hứa xóa toàn bộ dữ liệu, nên không được giữ tên, số điện thoại và địa chỉ. Khi xóa:

1. Đơn chưa xong (`pending`, `confirmed`, `shipping`) chuyển `cancelled`, trả sách về kho và trả lượt dùng mã.
2. Mọi đơn: `user_id = null`, `recipient` thành `'{}'::jsonb` (giữ nguyên ràng buộc `not null`), xóa `note` trong `order_events` thành `''` để chắc chắn không sót thông tin cá nhân admin có thể đã ghi tay.
3. Giữ mã đơn, ngày, sách, số tiền để thống kê.

Làm bằng trigger `before delete` trên `profiles`, để xóa người dùng từ Supabase cũng đúng. Ba điểm phải giữ:

- **Không trả điểm.** Tài khoản sắp bị xóa, và sửa dòng đang xóa sẽ gây lỗi. Gọi `cancel_order` với `p_return_points = false`.
- **Khóa đơn trước.** Chuyển `delete_my_account` từ `language sql` sang `plpgsql`: khóa mọi đơn của `auth.uid()` theo `id asc for update` **trước** khi `delete from auth.users`, để đúng thứ tự khóa `orders → profiles` ở Mục 4.2. Nếu xóa thẳng trong Dashboard của Supabase đúng lúc admin đang sửa đơn đó, một bên có thể báo lỗi; thử lại là được.
- **Giao diện chịu được `recipient` rỗng.** Trang đơn và `/admin` phải kiểm tra trường rỗng trước khi hiển thị (hiện nhãn "Tài khoản đã xóa"), không in dòng trống hay crash.

Sửa câu chữ ở `PrivacyPage.tsx`: đơn được giữ dưới dạng ẩn danh để thống kê.

### 3.6. Giao hàng mô phỏng

Kho đặt ở Hà Nội (giả định). Mọi con số dưới đây là minh họa, không phải bảng giá của hãng nào.

| Khu vực | Phí | Miễn phí từ | Dự kiến |
| :--- | ---: | ---: | :--- |
| Hà Nội | 15.000đ | 300.000đ | 1–2 ngày |
| Miền Bắc | 25.000đ | 300.000đ | 2–3 ngày |
| Miền Trung và Tây Nguyên | 35.000đ | 500.000đ | 3–5 ngày |
| Miền Nam | 35.000đ | 500.000đ | 3–5 ngày |

- **Địa chỉ hai cấp** theo đơn vị hành chính từ 01/07/2025: chọn một trong 34 tỉnh, thành phố; tự gõ phường hoặc xã; tự gõ số nhà và đường. Không làm danh sách hơn 3.300 phường, xã.
- Mức miễn phí xét trên **tiền sách sau mọi giảm giá**.
- Phí giao cộng sau cùng. Mã giảm giá, giá thành viên và điểm **không** áp dụng cho phí giao; điểm nhận cũng chỉ tính trên tiền sách.
- Trang sách và giỏ hàng ghi "Chưa gồm phí giao". Trang đặt hàng hiện phí và ngày dự kiến ngay khi chọn tỉnh.
- **Mã vận đơn** tự sinh khi admin chuyển đơn sang Đang giao, dạng `BWX` và 9 chữ số, có ghi "mã mô phỏng". Không dùng tên hãng giao hàng thật.
- Khi Đang giao, admin thêm được từng mốc: đã lấy hàng, tới kho tỉnh, đang phát, phát không thành. Khách thấy các mốc này trong lịch sử đơn.
- Giao không thành thì admin hủy đơn, hàng về kho.
- Tổng quan của admin tách riêng tiền sách và phí giao.

## 4. Cơ sở dữ liệu

`004` và `005` đã dùng cho Sổ đọc và Trợ lý. Tạo hai file mới, không sửa file cũ:

- `supabase/migrations/006_commerce_schema.sql`
- `supabase/migrations/007_commerce_functions.sql`

### 4.1. `006`: bảng và quyền

**`books`, thêm cột:**

| Cột | Quy định |
| :--- | :--- |
| `author`, `description` | Chữ, có giới hạn độ dài |
| `category` | `van-hoc`, `kinh-te`, `cong-nghe`, `ky-nang`, `lich-su`, `tam-ly`, `khoa-hoc`, `thieu-nhi`. Cho phép đủ 8 ngay từ `006` để M4 không phải đổi ràng buộc; giao diện chỉ hiện thể loại có sách |
| `mood` | `cham-lai`, `ngam-doi`, `cuoi-cho-nhe`, `bat-tay-lam` |
| `cover` | JSON gồm `background`, `foreground` (mã màu `#rrggbb`) và `layout` (`title`, `band`, `circle`, `lines`) — dùng làm fallback và cho sách mới thêm |
| `cover_image` | Tùy chọn (`text`, cho phép trống), đường dẫn nội bộ `/covers/<slug>.webp` (chặn URL ngoài) dành cho M5 |
| `fictional` | Đúng hoặc sai |
| `is_active` | Mặc định đúng |

- Điền dữ liệu cho 16 cuốn từ `src/data/books.ts`, rồi mới đặt `not null`.
- `id` phải khớp `^[a-z0-9-]{1,80}$`. Không cho sửa `id`, không cho xóa sách, chỉ ẩn.
- **Giữ quyền đọc hiện tại: ai cũng đọc được mọi sách, kể cả sách ẩn.** Giao diện lọc sách ẩn khỏi cửa hàng. Nếu chặn đọc, Sổ đọc và đơn cũ sẽ không tìm thấy sách.

**`orders`, thêm cột:** `status`, `payment_method` (`cod`, `qr`), `payment_status`, `paid_at`. Đổi `user_id` thành cho phép trống và `on delete set null`.

**`order_items`, bảng mới thay cho cột `orders.lines`:** `order_id`, `book_id`, `title`, `unit_price`, `quantity`; khóa chính `(order_id, book_id)`, khóa ngoại tới `orders` và `books`.

- `title` và `unit_price` là bản chụp lúc đặt, nên đổi giá sau đó không làm sai đơn cũ.
- `order_json` vẫn trả mảng `lines` như cũ, nên giao diện không phải đổi.
- Hủy đơn, top sách bán chạy và điều kiện đánh giá sách (M2) đều đọc từ bảng này.

**Giao hàng (D1b):**

- Bảng `shipping_zones`: `id`, `name`, `fee`, `free_from`, `days_min`, `days_max`. Bảng `provinces`: `id`, `name`, `zone_id`; đủ 34 dòng, đối chiếu với Nghị quyết 202/2025/QH15. Ai cũng đọc được hai bảng này.
- `profiles` thêm `province_id`, để lần sau điền sẵn. `orders` thêm `shipping_fee` (mặc định 0), `province_id`, `tracking_code`. `total` gồm cả phí giao.
- `order_events` thêm loại mốc giao hàng (`kind`), để thêm mốc mà không đổi trạng thái đơn.
- `place_order` nhận thêm `p_province_id default null`. **Trống thì phí bằng 0:** đây là cách trang bản cũ vẫn đặt được trong lúc chuyển bản. Khi bản mới đã chạy ổn, một migration kế tiếp bắt buộc chọn tỉnh, để không ai bỏ trống mà được miễn phí giao. **Đã làm 29/12/2026: `014_require_province.sql`.**
- Hàm mới `admin_add_tracking(p_order_id, p_step, p_note)`, chỉ khi đơn đang giao.

`006` và `007` **chưa áp dụng lên Supabase thật**, nên sửa thẳng trong hai file này, không cần thêm file mới.

**`006` chỉ thêm, không xóa và không đổi hàm nào,** nên trang bản cũ vẫn chạy bình thường sau `006`.

**Chuyển đơn cũ nằm ở đầu `007`,** không ở `006`, vì khách vẫn có thể đặt đơn bằng hàm cũ trong khoảng giữa hai file. Làm trong cùng một giao dịch, sau khi khóa bảng `orders`:

1. Chép `lines` của mọi đơn sang `order_items`. Tổng `unit_price × quantity` phải bằng `subtotal`; lệch một đơn thì dừng cả file.
2. Đặt mọi đơn đang có thành `delivered` và `paid`, `paid_at = created_at`. Các đơn này đã được cộng điểm bằng hàm cũ; nếu để `pending` thì khi giao sẽ cộng lần hai.
3. Thay các hàm, rồi xóa cột `lines`.

**Bảng mới, đều bật RLS và không cấp quyền trực tiếp cho trình duyệt:**

| Bảng | Cột |
| :--- | :--- |
| `order_events` | `id`, `order_id`, `status`, `payment_status`, `note`, `actor` (`customer`, `admin`, `system`), `created_at` |
| `promo_codes` | `code`, `kind` (`percent`, `fixed`), `value`, `max_discount`, `min_order`, `first_order_only`, `usage_limit`, `used_count`, `active`, `expires_at` |
| `admin_users` | `user_id`, `created_at` |

Nạp sẵn hai mã, giữ đúng mức hiện tại:

| Mã | Kiểu | Mức | Tối đa | Đơn tối thiểu | Đơn đầu tiên |
| :--- | :--- | ---: | ---: | ---: | :--- |
| `BOOK10` | `percent` | 10 | 50.000 | 0 | Không |
| `NEWMEMBER` | `fixed` | 30.000 | Không | 150.000 | Có |

### 4.2. `007`: hàm

**Hàm nội bộ (`private`):**

| Hàm | Việc |
| :--- | :--- |
| `is_admin()` | Người gọi có trong `admin_users`, **và** phiên đăng nhập bằng OTP hoặc Google |
| `find_promo(code, subtotal, user)` | Kiểm tra mã: bật, còn hạn, còn lượt, đơn tối thiểu, đơn đầu tiên |
| `cancel_order(order, actor, note, p_return_points)` | Hoàn kho, lượt mã, tiền; trả điểm khi `p_return_points` đúng. Khách và admin gọi với giá trị đúng, trigger xóa tài khoản gọi với giá trị sai |
| `order_json(order)` | Thêm trạng thái, tiền, cách trả, lịch sử. Đổi từ `immutable` sang `stable` vì đọc thêm bảng |

**Vì sao `is_admin()` xét cách đăng nhập và giới hạn của nó:** bước OTP hiện chỉ do trình duyệt thực hiện (`src/services/auth.ts`). Kiểm tra mục `amr` (`otp` hoặc `oauth`/`google`) trong `auth.jwt()` giúp chặn người biết mật khẩu admin gọi thẳng `signInWithPassword` để bỏ qua OTP. Tuy nhiên, đây **không phải** 2FA đầy đủ phía server (vì `signInWithOtp` một bước cũng tạo `amr = otp`). Bắt buộc thử cấu trúc `amr` trên Supabase local cho cả 3 trường hợp (OTP, Google, mật khẩu thuần) và **sau khi refresh token** trước khi dựa vào nó.

**Hàm cho khách:**

| Hàm | Ghi chú |
| :--- | :--- |
| `place_order(…, p_payment_method default 'cod')` | **Xóa hàm 6 tham số cũ rồi mới tạo hàm mới**, trong cùng migration; cấp lại quyền. Giá trị mặc định giữ cho trang bản cũ vẫn đặt được, cần cho việc tự lùi bản ở D4. Bắt buộc thêm điều kiện **`b.is_active = true`** khi kiểm tra kho và tạo dòng đơn, không để sách đã ẩn bị đặt qua tab cũ hoặc gọi thẳng RPC |
| `check_promo(p_code, p_subtotal)` | Cho trang đặt hàng xem trước. Từ `018_accounts_only.sql` chỉ tài khoản gọi được, khách bị từ chối. Mã công khai xem được qua `my_vouchers()`; không có cách liệt kê mã không công khai |
| `confirm_qr_demo(p_order_id)` | Chủ đơn, đơn QR, `pending`, `unpaid`. Gọi lại không đổi gì |
| `cancel_my_order(p_order_id)` | Chủ đơn, `pending`. Gọi lại trả về đơn đã hủy, không hoàn kho lần hai |
| `get_my_shop()` | Thêm `isAdmin` |

**Hàm cho admin,** dòng đầu tiên luôn kiểm tra `is_admin()`:

| Hàm | Ghi chú |
| :--- | :--- |
| `admin_dashboard()` | Mục 3.4, số đơn theo trạng thái, sách còn từ 3 cuốn trở xuống, 7 ngày, top 5 |
| `admin_orders(p_status, p_unpaid_qr, p_before_at, p_before_id)` | Mỗi lần 50 đơn, sắp theo `created_at DESC, id DESC`. Dùng cặp `(created_at, id)` của dòng cuối trang trước làm con trỏ để không sót đơn cùng giờ; phải có test ca trùng `created_at` |
| `admin_set_order_status(p_order_id, p_from, p_to, p_note)` | `p_from` là trạng thái đang thấy trên màn hình; khác thực tế thì từ chối và báo tải lại |
| `admin_save_book(…)` | Thêm mới hoặc sửa thông tin sách. Khi **tạo mới**: nhận `p_initial_stock` (mặc định `0`, không âm) để tạo sách và nhập kho đầu trong một bước. Khi **sửa**: không nhận số kho; mọi thay đổi kho phải qua `admin_add_stock` |
| `admin_add_stock(p_book_id, p_change)` | Cộng hoặc trừ kho. Không được thấp hơn số đã bán. Tách riêng để không ghi đè kho khi có người vừa mua |
| `admin_promos()` | Danh sách mã và số lượt đã dùng |
| `admin_save_promo(…)` | Thêm, sửa, bật, tắt. Không cho sửa `used_count` |

**Thứ tự khóa dòng, bắt buộc giống nhau ở mọi hàm:** đơn → hồ sơ khách → sách theo `id` → mã giảm giá. Trong `cancel_my_order`, không gọi `private.current_profile()` trước khi khóa đơn, vì hàm đó khóa hồ sơ. Sai thứ tự thì khách hủy đúng lúc admin duyệt sẽ khóa lẫn nhau.

**Quyền thực thi:** mọi hàm mới đều `revoke` khỏi `public` và `anon` rồi mới cấp cho `authenticated`. Hàm `admin_*` cũng cấp cho `authenticated` và tự kiểm tra `is_admin()` bên trong. Test duyệt danh sách hàm trong schema `public` để không sót hàm nào hở quyền.

Lỗi dành cho người dùng dùng mã `BW001` và câu tiếng Việt, như hiện nay.

### 4.3. Thử với dữ liệu cũ

`npm run supabase:dev` đang chạy mọi migration trên cơ sở dữ liệu trống, nên không phát hiện được lỗi với đơn đã có. Sửa `supabase/dev/start.mjs`: chạy từng file; sau file nào có `supabase/tests/fixtures/after_00N.sql` thì chèn dữ liệu đó, để có đơn cũ trước `006` và một đơn nữa giữa `006` và `007`.

Dữ liệu chèn vào gồm: một tài khoản có điểm và hai đơn, một đơn của khách ẩn danh, một đơn dùng `NEWMEMBER`, một đơn nhiều sách. Thêm một đơn đặt bằng hàm cũ **sau `006` và trước `007`**. Test kiểm tra sau migration: đơn thành `delivered` và `paid`, điểm không đổi, kho không đổi, dòng hàng đủ và khớp tiền.

## 5. Giao diện

### 5.1. Danh mục sách: phần rộng nhất

20 file trong `src/` đang import từ `src/data/books.ts`, trong đó nhiều hàm thuần gọi thẳng `findBook`. Để sửa gọn mà không dính lỗi không render lại hoặc lây nhiễm trạng thái giữa các test:

- Giữ `src/data/books.ts` với 16 cuốn làm dữ liệu ban đầu và cho bản thử.
- Thêm `setCatalogue(list)` và `resetCatalogue()` trong chính file đó. `books` chỉ chứa sách đang bán (`is_active = true`); `findBook` tìm trong **mọi** sách, kể cả sách ẩn. Unit test nào gọi `setCatalogue` bắt buộc gọi `resetCatalogue()` trong `afterEach`.
- **Thứ tự hiển thị:** 16 cuốn ban đầu giữ thứ tự như hiện nay, sách admin thêm xếp sau theo tên.
- Tên thể loại: khai báo đủ 8 thể loại ngay ở D2, vì admin có thể thêm sách vào thể loại mới từ D3. Thể loại chưa có sách thì ẩn.
- Thêm `catalogueVersion` (hoặc `catalogue`) vào `ShopContext` (`src/context/shop.ts`), tăng mỗi lần `setCatalogue` chạy trong `RemoteShopProvider`. Mọi component/trang đọc `books` phải subscribe `useShop()` (và đưa `catalogueVersion` vào dependency của `useMemo` nếu có) để tự vẽ lại ngay khi danh mục từ Supabase tải xong hoặc khi admin thêm/ẩn sách.
- `RemoteShopProvider` tải sách, gọi `setCatalogue`, rồi mới xử lý giỏ và Sổ đọc và cập nhật màn hình. `fetchSold` chỉ còn trả `sold` thật.

| File | Phải sửa |
| :--- | :--- |
| `services/tracker.ts` | `toTracker` đang **bỏ** sách không tìm thấy, rồi lần lưu sau ghi mất luôn. Đổi: giữ dữ liệu, chỉ lọc khi hiển thị |
| `services/storage.ts` | Giỏ của khách bị lọc trước khi danh mục tải xong. Với Supabase thì lọc sau khi tải, và khi lưu giỏ phải giữ lại cuốn chưa nhận ra, để không mất sách mới thêm |
| `components/home/FeaturedBooks.tsx` | Đang tính sẵn lúc nạp file. Chuyển vào trong component, đọc `useShop()`, bỏ sách ẩn |
| `GenreShelf`, `MoodPicker`, `StorePage`, `AssistantPage` | Đọc `useShop()` (`catalogueVersion`) để vẽ lại khi danh mục đổi; bỏ qua thể loại chưa có sách |
| `Hero`, `FeaturedBooks`, `HomePage` | Câu "16 cuốn" đang viết cứng ở cả ba. Đổi thành số sách đang bán, vì admin có thể thêm hoặc ẩn |
| `CartDrawer`, `CheckoutPage`, `services/orders.ts` | Sách ẩn trong giỏ: báo "không còn bán", không cho đặt |
| `BookDetailPage` | Sách ẩn vẫn mở được từ đường dẫn cũ, nhưng không mua được. Chờ `status !== 'loading'` mới báo `NotFoundPage` để sách admin mới thêm không bị chớp 404 |
| `TrackerPage`, `SessionForm` | Đọc `useShop()`, sách ẩn vẫn hiện nếu đã có trên kệ |
| `ClubPage`, `EbooksPage` | Không lỗi khi sách liên kết bị ẩn |
| `services/assistant.ts`, `services/books.ts` | Chỉ gợi ý và tìm trong sách đang bán. Trợ lý đang tính sẵn bảng từ khóa lúc nạp file, nên **sẽ lỗi khi gặp sách admin mới thêm**; phải tính theo danh mục hiện tại |

### 5.2. Đặt hàng

- Chọn COD (mặc định) hoặc "Chuyển khoản QR (mô phỏng)".
- Mọi đơn bắt buộc có người nhận, số điện thoại, tỉnh, phường hoặc xã, số nhà và đường. Không có lựa chọn nhận tại cửa hàng.
- Phí giao, ngày dự kiến và tổng tiền đổi ngay khi chọn tỉnh; còn thiếu bao nhiêu để được miễn phí giao cũng hiện ở đó (Mục 3.6).
- Hồ sơ trong trang Tài khoản lưu cả tỉnh, để lần sau điền sẵn.
- Bấm Áp dụng mã thì gọi `check_promo`. Người đặt luôn đã đăng nhập: từ `018_accounts_only.sql` khách không có giỏ hàng. `calculatePrice` nhận thông tin mã thay vì viết cứng. Đặt đơn vẫn được cơ sở dữ liệu tính lại và so với tổng đang hiện.
- Đổi giỏ sau khi áp mã thì kiểm tra lại ngay trên màn hình (đơn tối thiểu, đơn đầu tiên), với câu báo giống câu của cơ sở dữ liệu.
- Bỏ dòng gợi ý cứng "Thử BOOK10…", hoặc chỉ giữ ở bản thử.

### 5.3. Trang đơn `/order/:id`

- Bốn bước: Chờ xác nhận, Đã xác nhận, Đang giao, Đã giao; hoặc nhãn Đã hủy. Kèm lịch sử, giờ, mã vận đơn, các mốc giao hàng và ngày dự kiến.
- Đơn QR chưa trả: khối QR **vẽ minh họa, không quét được**, số tiền, mã đơn, nút "Xác nhận đã chuyển (mô phỏng)".
- Nút hủy khi `pending`, có hộp hỏi lại.
- Ghi: "Bạn nhận N điểm khi đơn giao thành công."
- Tải lại trạng thái khi quay lại tab, dùng cơ chế sẵn có.
- Nếu `recipient` rỗng (đơn của tài khoản đã xóa), hiển thị "Thông tin người nhận đã được ẩn danh", không in dòng trống hay lỗi.
- Trang tài khoản hiện trạng thái trong danh sách đơn.

### 5.4. Trang `/admin`

Tải riêng khi mở. Người không có quyền thấy lời báo, và cơ sở dữ liệu cũng từ chối. Liên kết "Quản trị" chỉ hiện với admin, đặt ở trang Tài khoản và cuối trang, vì menu trên đã đủ sáu mục.

| Tab | Nội dung |
| :--- | :--- |
| Tổng quan | Tiền đã thu mô phỏng và chờ thu theo Mục 3.4, đơn chờ duyệt, sách sắp hết; biểu đồ SVG 7 ngày kèm bảng số; top 5 theo số bản đã giao |
| Đơn hàng | Lọc theo trạng thái và "QR chưa trả", hiện đơn đã đặt bao lâu, xem chi tiết (xử lý gọn khi `recipient` rỗng với đơn đã ẩn danh), chuyển bước, thêm mốc giao hàng, ghi chú khách sẽ thấy, hủy có hỏi lại |
| Sách và kho | Tìm, thêm, sửa, ẩn hoặc hiện, cộng kho; xem trước bằng `BookCover` |
| Mã giảm giá | Thêm, sửa, bật hoặc tắt, số lượt đã dùng |

- Tab nằm trên địa chỉ (`/admin?tab=don-hang`) để tải lại không mất chỗ.
- Dùng được ở màn hình 375 px và bằng bàn phím. Dưới 768 px, bảng đơn và bảng sách chuyển thành thẻ dọc.
- Kết quả lưu, cộng kho, chuyển bước được báo qua `role="status"`.
- `id` sách tạo từ tên không dấu; trùng thì báo.
- Dùng lại `Dialog`, `.field`, `.button` và cách vẽ của `PagesChart`.

### 5.5. Bản online và bản thử trong trình duyệt

**Bản online (Supabase) là sản phẩm.** Mọi tính năng mới chỉ làm cho bản này.

Bản lưu trong trình duyệt chỉ giữ để chạy test nhanh, không thêm tính năng:

| Tính năng | Online | Bản thử |
| :--- | :-: | :--- |
| Danh mục từ cơ sở dữ liệu | Có | 16 cuốn trong `src/data/books.ts` |
| COD, QR, trạng thái, lịch sử, hủy đơn | Có | Không. Trang đơn giữ như hiện nay |
| Mã giảm giá | Bảng `promo_codes` | Hai mã trong `src/data/promos.ts` |
| Điểm | Cộng khi đã giao | Cộng ngay, như hiện nay |
| `/admin` | Có | Không |

Trong code, các trường trạng thái của đơn là tùy chọn: có thì hiện phần theo dõi đơn, không có thì bỏ qua. Nhờ vậy đơn cũ trong trình duyệt vẫn mở được.

### 5.6. M1: sửa lỗi giao diện

> **29/12/2026: phần đo được trên máy đã phát hành. Nhân Safari (WebKit) và Firefox đạt 83/83 test. Chưa thử trên điện thoại thật.** Đo bằng Chrome và Edge ở 320, 375, 768 px, gồm cả trang sau đăng nhập và `/admin`: không tràn ngang; mọi nút từ 44×44 px; Lighthouse Accessibility 100 ở 13 trang; LCP trang chủ khoảng 2,1 giây (giả lập mạng và máy chậm); CLS mọi trang từ 0,022 trở xuống. Đã sửa: chỗ đang đọc trong ebook tính theo `vh` nên có thể lùi một đoạn khi thanh địa chỉ điện thoại đang hiện (đổi sang `dvh`); nút hẹp ở trang đọc và quản trị; trang câu lạc bộ nhảy khi số người đăng ký tới; tên tác giả đè lên hình ở bìa nhỏ. Cải tiến đã thêm: giãn dòng, gợi ý sách khi không tìm thấy, mục cùng thể loại.

Làm theo hai bước, không sửa theo cảm tính:

1. **Tìm lỗi:** mở website trên điện thoại thật và máy Windows, đi hết các trang, ghi lại lỗi kèm ảnh, trang, thiết bị. Chia mức Chặn, Cao, Vừa.
2. **Sửa:** hết mức Chặn và Cao. Mức Vừa làm khi còn thời gian.

**Tiêu chí đo được:**

| Mục | Đạt khi |
| :--- | :--- |
| Tràn ngang | Không có ở 320, 375, 768 px trên mọi trang |
| Cuộn | Không nhảy khi thanh địa chỉ ẩn hoặc hiện; cuộn được trong hộp thoại và nền phía sau đứng yên |
| Vùng chạm | Từ 44×44 px |
| Trang chủ trên điện thoại | LCP từ 2,5 giây trở xuống, CLS từ 0,1 trở xuống |
| Truy cập | Lighthouse Accessibility từ 95; đi hết luồng đặt hàng bằng bàn phím |
| Giảm chuyển động | Nội dung hiện đủ, không ghim, không cuộn mượt |

**Cải tiến đã chọn,** làm sau khi hết lỗi Chặn và Cao:

- **Cửa hàng:** dải nút lọc thể loại, vuốt ngang trên điện thoại; hiện số kết quả; không có kết quả thì gợi ý vài cuốn.
- **Chi tiết sách:** nút đọc thử và nghe nếu sách có ebook; thêm mục cùng thể loại bên cạnh cùng tâm trạng.
- **Trình đọc:** thêm giãn dòng.

**Bỏ khỏi danh sách:** khung chờ (skeleton), vì cửa hàng đã có sẵn dữ liệu ban đầu để hiện ngay; Hero tĩnh trên điện thoại, vì đã có.

### 5.7. M2: đánh giá sách

Chỉ người đã nhận hàng mới được viết, nên đánh giá luôn gắn với một giao dịch thật trong hệ thống.

- **Bảng `reviews`:** `user_id`, `book_id`, `rating` (1–5), `body` (tối đa 1.000 ký tự), `is_hidden`, `created_at`, `updated_at`. Khóa chính `(user_id, book_id)`: mỗi người một đánh giá cho mỗi cuốn, sửa được.
- **`save_review(p_book_id, p_rating, p_body)`:** từ chối nếu không có đơn `delivered` chứa cuốn đó, hoặc là khách ẩn danh.
- **`book_reviews(p_book_id)`:** trả tên hiển thị, số sao, nội dung, ngày. **Không trả** email hay `user_id`. Tên trống thì ghi "Người đọc BookWorld".
- **`admin_hide_review(…)`:** ẩn hoặc hiện. Đặt trong tab Sách và kho.
- Xóa tài khoản thì xóa luôn đánh giá.
- Trang chi tiết: điểm trung bình kèm số lượt, danh sách, biểu mẫu nếu đủ điều kiện. Chưa có đánh giá thì ghi "Chưa có đánh giá", không bịa (Mục 11.1).
- Bản thử: không có, vì không có đơn nào đi tới `delivered`.
- **Chưa làm:** lọc và sắp xếp cửa hàng theo đánh giá, vì ít dữ liệu nên không có ý nghĩa.

### 5.8. M3: khóa Ebook ở máy chủ

> **29/12/2026: đã duyệt và phát hành.** `012_ebooks.sql` tạo bảng và hàm `get_ebook`, `013_ebook_texts.sql` nạp nội dung bốn cuốn trong **một** file (335 KB, sinh bằng `scripts/ebook-sql.mjs`). Gói hết hạn bị coi là Free ngay trong hàm, không cần ghi lại hồ sơ trước. File `src/data/ebooks/<id>.json` chỉ còn dùng cho bản thử và test.

**Hiện tại:** nội dung cả bốn ebook nằm trong file JavaScript công khai, chỉ có giao diện là khóa. Tài liệu gốc yêu cầu kiểm tra quyền ở máy chủ, nên đây là câu dễ bị hỏi khó.

- **Bảng `ebook_texts`:** `ebook_id`, `required_tier`, `chapters` (JSON). Bật RLS, không cấp quyền đọc.
- **`get_ebook(p_ebook_id)`:** đủ gói thì trả toàn văn; không đủ thì chỉ trả 12 đoạn đầu (bằng `SAMPLE_BLOCKS`). Khách chưa đăng nhập cũng gọi được và nhận phần đọc thử, riêng sách Free thì nhận đủ. Gói hết hạn phải bị hạ trước khi xét.
- **Giao diện:** bản online gọi `get_ebook`; bản thử vẫn đọc file JSON. Trình đọc và Nghe sách dùng chung dữ liệu này.
- **Kiểm tra bắt buộc:** bản build cho Supabase không còn chứa nội dung sách. Test tìm một câu ở cuối *Truyện Kiều* trong thư mục build; thấy là lỗi.
- **Nạp dữ liệu:** script tạo bốn file SQL từ JSON, bạn dán từng file vào SQL Editor. Thử file lớn nhất (khoảng 140 KB) trước.
- **Nói đúng mức khi bảo vệ:** đây là chứng minh cơ chế phân quyền. Bản thân các tác phẩm đã hết thời hạn bảo hộ, có trên Wikisource và trong repo công khai.

### 5.9. M4: 8 thể loại, 24 cuốn

> **29/12/2026: phát hành cùng đợt 4.** Tám cuốn thêm: *Việt Nam sử lược*, *Việt Nam phong tục* (hết bảo hộ) và sáu cuốn BookWorld biên soạn. Đã tra tên, không thấy trùng sách có thật. Migration `010_more_books.sql` đã chạy trên Supabase thật.

Thêm bốn thể loại, mỗi thể loại hai cuốn:

| Thể loại | Hiện có | Thêm | Nguồn |
| :--- | ---: | ---: | :--- |
| Văn học | 8 | 0 | |
| Kinh tế | 3 | 0 | |
| Công nghệ | 3 | 0 | |
| Kỹ năng | 2 | 0 | |
| Lịch sử `lich-su` | 0 | 2 | Tác phẩm hết thời hạn bảo hộ, ví dụ *Việt Nam sử lược* của Trần Trọng Kim (mất năm 1953) |
| Tâm lý `tam-ly` | 0 | 2 | BookWorld biên soạn |
| Khoa học `khoa-hoc` | 0 | 2 | BookWorld biên soạn |
| Thiếu nhi `thieu-nhi` | 0 | 2 | BookWorld biên soạn, hoặc truyện dân gian tự kể lại |

- Mỗi cuốn chỉ cần tên, tác giả, mô tả 40–70 chữ tự viết, tâm trạng, giá, kho, bìa vẽ bằng code. **Không** viết mục lục, chương mẫu hay thêm ebook.
- **Truyện cổ tích:** cốt truyện dân gian dùng được, nhưng bản kể của người sưu tầm có thể còn bản quyền. Chỉ tự kể lại, không chép.
- **Sách dịch** (ví dụ Tôn Tử, Đạo Đức Kinh): bản dịch có bản quyền riêng. Chỉ dùng khi người dịch mất đã hơn 50 năm và có nguồn.
- Sách BookWorld biên soạn phải có nhãn "Sách minh họa". Tìm nhanh tên trước; trùng sách có thật thì đổi.
- Thêm vào `src/data/books.ts` và một migration mới (số kế tiếp chưa dùng). Nếu admin đã tạo sách trùng `id` thì giữ bản của admin.
- Sửa ba nơi đang đếm cứng: `src/services/books.test.ts`, `e2e/assistant.spec.ts`, test so dữ liệu mẫu. Thêm từ khóa thể loại mới cho Trợ lý.
- Kệ sách ở trang chủ thành tám nhóm; kiểm tra vuốt ngang ở 375 px.

### 5.10. M5: ảnh bìa minh họa

> **29/12/2026: ba bìa mẫu đã vẽ và được duyệt; vẽ thêm sáu bìa, đủ chín, phủ hết kệ trang chủ (tổng 371 KB, mỗi ảnh 21–69 KB).** `gio-dau-mua` (69 KB), `kinh-te-hoc-o-cho` (33 KB), `may-tinh-nghi-gi` (22 KB). Tranh tự vẽ bằng SVG trong `design/covers/`, không dùng ảnh của bên khác; xuất ảnh bằng `node scripts/render-covers.mjs`. Danh sách bìa nằm ở `src/data/coverPictures.ts` thay cho cột `cover_image`: ảnh chỉ đi cùng bản phát hành, nên không cần migration.

> **29/12/2026: vẽ nốt 15 bìa, đủ cả 24 cuốn; đã duyệt và phát hành lúc 10:41.** Tổng khoảng 950 KB, mỗi ảnh 13–72 KB, chỉ tải khi cuộn tới. LCP trang cửa hàng trên điện thoại giả lập không đổi (khoảng 2,1 giây trước và sau, cùng một cách đo). Bìa CSS/SVG vẫn dùng cho sách admin mới thêm và khi ảnh lỗi.

**Vì sao cần:** Bìa vẽ hình khối CSS/SVG hiện tại quá đơn giản, chưa tạo cảm giác như hiệu sách thật khi trình bày đồ án. Tuy nhiên vẫn không được tải ảnh bìa xuất bản có bản quyền.

**Quy trình thiết kế và nghiệm thu:**

1. Làm thử 3 bìa thuộc các thể loại khác nhau. Mỗi bìa có một chủ thể rõ, khoảng trống cho tên và tác giả, cùng chất liệu minh họa giấy in. Duyệt trên thẻ nhỏ và trang chi tiết trước khi làm hàng loạt.
2. Lưu danh sách `book_id`, nguồn tranh, điều kiện sử dụng và tên file. Dùng tranh tự tạo hoặc có quyền sử dụng phù hợp; tránh sao chép bố cục bìa xuất bản. Ghép chữ tiếng Việt bằng code.
3. Sau khi duyệt mẫu, làm tiếp tới **tối đa 8 cuốn nổi bật** (phạm vi mặc định cho đồ án); sách còn lại dùng bìa CSS/SVG đã nâng cấp. Chỉ mở rộng lên 16 hoặc 24 cuốn nếu còn đủ thời gian và đã xong phần lõi. Danh sách file thực tế là nguồn kiểm tra nghiệm thu.
- **Tối ưu hiệu năng:** xuất `.webp` tỷ lệ `2:3` (khoảng `600×900 px`, mục tiêu 40–70 KB/ảnh), đặt trong `public/covers/`. Khi thay nội dung ảnh đã phát hành, đổi tên file theo phiên bản và cập nhật đường dẫn để tránh ảnh cũ trong cache.
- **Nâng cấp `BookCover.tsx`:**
  - Nếu sách có `cover_image`: hiển thị tranh `.webp` (`aspect-[2/3]`, `loading="lazy"` trừ bìa nằm trong màn hình đầu, `decoding="async"`) kèm **lớp nền phủ (scrim) đủ đậm ở vùng đặt chữ** (không chỉ chuyển sắc nhẹ, để nền tranh phức tạp không làm mờ chữ), hiệu ứng gáy sách/góc gấp `.bw-fold` và **tên sách + tác giả tiếng Việt render bằng font chuẩn** (`Be Vietnam Pro` + `Playfair Display`), đảm bảo độ tương phản chữ ≥ 4.5:1 ở mọi kích thước thẻ.
  - Nếu sách chưa có ảnh (ví dụ sách Admin mới thêm ở `/admin`) hoặc ảnh tải lỗi (`onError`): tự lùi về bìa đồ họa CSS/SVG đã nâng cấp (có chiều sâu gáy sách và bố cục rõ ràng hơn).
- **Kiểm tra:** đo lại Lighthouse trên điện thoại sau khi gắn ảnh (giữ LCP ≤ 2,5 giây, CLS ≤ 0,1) và kiểm tra thực tế trên Windows + điện thoại thật.

- `cover_image` chỉ trỏ tới file đã có trong bản phát hành. Nếu chưa có đường dẫn hoặc sách mới do admin thêm, dùng bìa dự phòng. Cập nhật đường dẫn bằng migration mới nếu cần, sau khi file đã sẵn sàng.
- Kiểm tra tên dài, dấu tiếng Việt, chữ trên vùng sáng/tối, tỷ lệ ở thẻ 375 px và ảnh thiếu. Ghi dung lượng thực từng ảnh và tổng dung lượng; đo cùng cấu hình trước/sau. Nếu vượt ngân sách hoặc LCP tăng đáng kể, giảm dung lượng hoặc phát hành 8 bìa trước.

### 5.11. M6: giọng đọc thu sẵn

Làm từ 02/01/2027, theo cách khác với phần bên dưới: AI chạy trên máy (VieNeu-TTS, giấy phép Apache-2.0) thay cho dịch vụ ngoài, bốn giọng, và sách khóa được kiểm tra quyền ở máy chủ. Phần bên dưới là phân tích cũ, giữ lại để so sánh.

Chỉ làm khi mọi phần khác đã xong. Giá trị cho đồ án thấp hơn M2 và M3, lại phụ thuộc tài khoản dịch vụ ngoài.

**Vì sao cần:** Nghe sách đang phụ thuộc giọng của thiết bị. Edge có sẵn hai giọng Hoài My và Nam Minh; Chrome trên Windows thường không có giọng Việt nên không nghe được. File thu sẵn giúp mọi trình duyệt nghe giống nhau. Trên Edge, giọng sẽ không khác nhiều.

**Nguồn giọng:**

| Cách | Đánh giá |
| :--- | :--- |
| Azure Speech, gói miễn phí F0 | **Chọn.** Dịch vụ chính thức, trang giá ghi 0,5 triệu ký tự mỗi tháng. Bốn ebook hiện có khoảng 255.000 ký tự, đủ cho một giọng trong một tháng. Bạn tự tạo tài khoản (lưu ý Azure thường yêu cầu thẻ thanh toán để xác minh kể cả gói miễn phí). Trước khi viết code phải kiểm tra: mở được tài khoản, có giọng `vi-VN`, và điều khoản cho phép đăng file |
| Piper, giọng `vi_VN-vais1000` | Dự phòng. Chạy trên máy, giọng ghi giấy phép CC BY 4.0 nên phải ghi nguồn. Cần nghe thử chất lượng |
| `edge-tts` | **Không dùng.** Không phải API chính thức, quyền đăng lại không rõ, có thể ngừng bất cứ lúc nào |

**Bước thử:** một truyện trong *Ba truyện ngắn* của Thạch Lam (gói Free, ai cũng nghe được), một giọng.

- Script `scripts/generate-audio.mjs` tạo **từng đoạn một**, ghép lại, và ghi mốc thời gian của mỗi đoạn vào file JSON. Có mốc thì trang vẫn sáng và cuộn theo đoạn đang đọc như hiện nay.
- Khóa Azure nằm trong biến môi trường ở máy, không vào repo và không vào website.
- MP3 64 kbps mono, khoảng 0,5 MB mỗi phút. File thử đặt trong `public/audio/`.
- Trình phát: phát, dừng, tua, lùi và tới 15 giây, tốc độ 1×, 1,25×, 1,5×, nhớ vị trí. Phím tắt chỉ chạy khi con trỏ đang ở trình phát, để không cướp phím cách dùng để cuộn trang.
- Không có file hoặc tải lỗi thì quay về giọng của thiết bị.
- Ghi rõ trên trang: "Giọng đọc máy".

**Quyết định sau khi thử:** bạn nghe trên điện thoại và Chrome. Đạt cả ba điều sau thì mới làm tiếp cho sách khác: giọng nghe rõ hơn hiện tại, chữ sáng đúng đoạn, điều khoản cho phép đăng.

**Nếu làm tiếp, phải giải quyết trước:** sách khóa theo gói không để ở nơi công khai, vì ai có đường dẫn cũng nghe được; dung lượng tải xuống miễn phí của Supabase; giọng thứ hai, yêu thích và thanh sóng chỉ làm khi còn thời gian.

### 5.12. G1–G5: thiết kế lại cả website

Cảm hứng: https://landonorris.com/ (xem ngày 28/12/2026). **Học cách làm, không lấy hình, họa tiết, câu chữ hay bố cục của trang đó.** Màu giữ đúng bảng ở Mục 11.4.

| Trang mẫu làm gì | BookWorld làm thành | Phần |
| :--- | :--- | :-: |
| Một chủ thể lớn chiếm màn hình đầu, rê chuột lộ ra lớp thứ hai | **Cuốn sách mở chiếm trọn màn hình đầu.** Rê chuột như rọi đèn: trang in lộ ra lớp ghi chú viết tay và vệt dạ quang của người đọc trước. Vẫn lật trang khi cuộn | G1 |
| Nền đổi màu liền mạch giữa các phần | Nền chuyển dần `paper` → `ink` → `paper` → `indigo` → `highlight` theo cuộn, thay cho các khối cắt ngang | G2 |
| Chữ có chân lẫn chữ đậm trong một tiêu đề, cỡ rất lớn | Đã có sẵn cặp `Be Vietnam Pro` và `Playfair Display`. Dùng cỡ lớn hơn, hiện từng dòng khi cuộn tới | G2 |
| Nét viết tay vẽ đè lên chữ | Vệt bút dạ quang và nét gạch chân tự vẽ lên câu Kiều; nét khoanh khi rê vào tâm trạng | G2 |
| Kệ ảnh cuộn ngang, kích cỡ lệch nhau | "Tám cuốn để bắt đầu" thành kệ cuộn ngang: bìa to nhỏ, cao thấp, trôi khác tốc độ | G2 |
| Hai nửa đối nhau, chọn một bên | "Đọc" và "Nghe": hai nửa màn hình dẫn tới Ebook, bên được chọn sáng lên | G2 |
| Chuyển trang liền mạch | Bấm bìa ở cửa hàng thì chính bìa đó phóng lên trang chi tiết | G3 |

> **29/12/2026: G1 đã làm ở local và được duyệt.** Ba trang in lấy nguyên văn từ Ebook của website (Thạch Lam, Nguyễn Du, Nam Cao). Lớp rọi đèn chỉ dùng CSS, không cần WebGL. Đo với CPU giảm 4 lần: lật trang 144, rọi đèn 80 khung hình/giây. LCP điện thoại giả lập 2,48 giây (Hero cũ 2,56), sát giới hạn 2,5.

> **29/12/2026: G2 đã được duyệt, phát hành cùng đợt 3.** Câu Kiều chuyển lên trước kệ gáy để đúng thứ tự màu. Chữ luôn đạt tương phản 4,5:1 khi nền đổi màu (`canvas.test.ts`). GSAP và Lenis tải sau khi trang đã hiện: script đầu trang còn 124 kB gzip, LCP điện thoại giả lập 2,31 giây (bản đang chạy 2,55). Cuộn cả trang với CPU giảm 4 lần: máy tính 140, điện thoại giả lập 132 khung hình/giây; khung chậm nhất 49 ms.

> **29/12/2026: G3 và G4 đã được duyệt, phát hành cùng đợt 4.** Bìa bay từ cửa hàng sang trang chi tiết và khi lọc, bằng View Transitions của trình duyệt (320 ms). LCP điện thoại giả lập: cửa hàng 2,47 giây, chi tiết sách 2,18 giây, trang chủ 2,44 giây.

> **29/12/2026: G5 đã duyệt và phát hành.** Ebook, Thành viên, Sổ đọc, Câu lạc bộ, Trợ lý. Quyền lợi bốn gói luôn hiện, không giấu sau thao tác rê chuột, để so sánh được và dùng được trên điện thoại. Chữ không còn nhảy khi phông tải xong (CLS mọi trang từ 0,055 trở xuống): phông tạm khớp số đo, bề rộng chữ tính bằng `em` thay cho `ch`.

**Các trang trong (G4, G5)** dùng chung một ngôn ngữ, mỗi trang một điểm nhấn:

| Trang | Hướng |
| :--- | :--- |
| Cửa hàng | Bìa là nhân vật chính: lưới cỡ lệch, chữ tiêu đề rất lớn, lọc bằng dải nút. Lọc thì bìa trượt về chỗ mới |
| Chi tiết sách | Bìa lớn, nền lấy màu của chính bìa trong bảng màu hiện có; mô tả, giá, nút mua luôn nằm trong màn hình đầu |
| Ebook, Nghe sách | Kệ ngang; mở sách như lật bìa. **Trang đọc giữ yên tĩnh như hiện nay** |
| Thành viên | Bốn gói thành bốn khối màu lớn, rê vào thì mở quyền lợi |
| Sổ đọc | Số liệu cỡ rất lớn, biểu đồ vẽ dần khi cuộn tới |
| Câu lạc bộ | Bài viết như mảnh giấy ghi chú, tên nhóm cỡ lớn |
| Trợ lý | Ô hỏi chiếm giữa màn hình, kết quả bay ra thành kệ |
| Giỏ, đặt hàng, đơn hàng, tài khoản, `/admin` | Theo cùng kiểu chữ và màu, nhưng **không hiệu ứng trang trí**: ưu tiên nhanh và rõ |

**Công nghệ:** dùng thứ đã cài trước.

- GSAP (ScrollTrigger, SplitText, DrawSVG) và Lenis cho cuộn và nét vẽ. View Transitions của trình duyệt cho chuyển trang; trình duyệt không hỗ trợ thì chuyển trang bình thường.
- Lớp rọi đèn ở G1 làm bằng mặt nạ CSS trước. Chỉ thêm WebGL khi bản CSS không đạt, tải riêng sau khi trang đã hiện, và phải được duyệt.

**Giới hạn bắt buộc:**

- Tiêu đề, nút và liên kết luôn đọc và bấm được trong mọi khoảnh khắc của hiệu ứng.
- Chữ luôn đủ tương phản **kể cả lúc nền đang chuyển màu**: đổi màu chữ cùng lúc, hoặc đổi nền ở đoạn không có chữ.
- Điện thoại: không ghim, không rọi đèn; có bản tĩnh thiết kế riêng, không phải bản cắt bớt. Kệ sách vuốt ngang tự nhiên.
- Giảm chuyển động: nội dung hiện đủ ngay. Bàn phím đi được hết.
- Cuộn từ 50 khung hình/giây khi CPU giảm 4 lần; LCP từ 2,5 giây trở xuống trên điện thoại; JavaScript tải lần đầu ở trang chủ từ 200 kB gzip trở xuống.
- Trang có việc phải làm (lọc, mua, đọc, quản trị): chuyển động không được làm chậm thao tác. Từ bấm tới phản hồi dưới 0,2 giây.

**Cách duyệt:** G1 làm bản thử một màn hình, quay video, bạn xem trên máy thật. Đạt mới làm G2. Không đạt sau hai lần chỉnh thì giữ Hero hiện tại. G4 và G5 cũng duyệt theo từng trang: đưa ảnh trước, sửa code sau.

### 5.13. E1: email báo đơn hàng

| Sự kiện | Gửi cho |
| :--- | :--- |
| Đặt đơn, bắt đầu giao (kèm mã vận đơn), đã giao, đã hủy | Khách có tài khoản |
| Có đơn mới | Admin |

- **Chỉ gửi tới email đã xác minh của tài khoản.** Khách không đăng nhập không nhận email: cho nhập email tùy ý thì người khác có thể dùng website để gửi thư rác. Trang đặt hàng ghi rõ điều này.
- **Cách chạy:** đơn đổi trạng thái thì cơ sở dữ liệu ghi một dòng vào bảng `email_outbox`, cùng giao dịch với đơn. Một container nhỏ `bookworld-mailer` trên máy bạn đọc bảng này và gửi qua Gmail đang dùng.
- Máy tắt thì thư chờ, bật lại thì gửi tiếp; thư quá 24 giờ thì bỏ. Gửi lỗi thử lại tối đa năm lần. Mỗi thư chỉ gửi một lần.
- Đặt hàng **không** chờ email: thư lỗi không làm hỏng đơn.
- Khóa Supabase và mật khẩu ứng dụng Gmail do bạn tự điền vào file trong `deploy/`, không vào repo hay chat.
- Mỗi thư ghi "Đơn minh họa, không giao hàng, không thu tiền". Có nút tắt nhận thư trong trang Tài khoản.
- Thử bằng hộp thư giả có sẵn trong bản Supabase thu nhỏ.

### 5.14. C1: câu lạc bộ dùng chung

> **29/12/2026: đã duyệt và phát hành.** Migration `011_clubs.sql`: sáu bảng, trình duyệt không đọc thẳng được bảng nào. Giới hạn 5 bài, 30 bình luận, 20 báo cáo mỗi ngày; xóa bài không lấy lại lượt. Tên giả làm cửa hàng (BookWorld, admin, quản trị) bị từ chối. Nội quy nằm ngay trong trang câu lạc bộ. **Giới hạn đã biết:** muốn mở khóa một người thì cần còn ít nhất một bài hay bình luận của họ trong tab quản trị.

- **Bảng:** `club_posts`, `club_comments`, `club_attendees`, `club_reports`. Ba câu lạc bộ và bài mẫu vẫn ở trong code, giữ nhãn mẫu.
- Ai cũng đọc được; có tài khoản mới viết. Chỉ hiện tên hiển thị, **không** hiện email.
- Sửa và xóa bài của mình; xóa tài khoản thì xóa bài.
- **Chống phá:** tối đa 5 bài và 30 bình luận mỗi ngày cho một tài khoản, tính ở cơ sở dữ liệu; chỉ chữ, không ảnh, không biến địa chỉ web thành liên kết.
- **Kiểm duyệt:** nút báo cáo; ba người báo cáo thì bài tự ẩn chờ xem; admin có tab Câu lạc bộ để ẩn, hiện lại, và khóa quyền viết của một tài khoản. Có trang nội quy ngắn.
- **Bài cũ trong trình duyệt:** trang hiện đang hứa bài chỉ nằm ở máy người viết, nên **không tự đăng lên**. Người viết thấy nút "Đăng lên câu lạc bộ" cho từng bài.
- Sửa trang Quyền riêng tư cho khớp.
- Buổi đọc hằng tuần vẫn là minh họa, có đếm số người đăng ký.

## 6. Các giai đoạn

| Đợt | Phần | Vì sao ở đây |
| :-: | :--- | :--- |
| **1** | D1 → D1b → D2 → D3 → **D4 phát hành** | Bạn chọn đơn hàng trước |
| **2** | E1 email, M2 đánh giá | Nối tiếp đơn hàng, dùng ngay trạng thái đã giao |
| **3** | M5 ba bìa mẫu → G1 Hero → G2 trang chủ | Giao diện mới dựa nhiều vào bìa, nên phải có bìa mẫu trước |
| **4** | M4 24 cuốn, M5 các bìa còn lại → G3 chuyển trang → G4 cửa hàng, chi tiết sách | Thiết kế trang sách khi đã có đủ sách, bìa và đánh giá |
| **5** | C1 câu lạc bộ → G5 các trang còn lại | Thiết kế trang câu lạc bộ một lần, khi đã có bài thật |
| **6** | M1 lỗi trên thiết bị thật, M3 khóa Ebook, tập bảo vệ | Soát cuối, sau khi giao diện đã ổn |

Mỗi đợt kết thúc bằng một lần bạn duyệt và phát hành lên website. T1–T4 làm song song từ đợt 1. M6 làm sau cùng, từ 02/01/2027.

D1–D4 làm trong worktree riêng, nhánh `feat/admin-ecommerce`. Sau D1, D2, D3 đều dừng để duyệt.

**D1, D2, D3 không phát hành riêng; chỉ phát hành chung ở D4.** Nếu đưa phần khách lên trước phần admin thì không ai duyệt được đơn và không ai nhận được điểm. Vì vậy không áp dụng migration lên Supabase thật trước D4.

### D1. Cơ sở dữ liệu

- [x] Chốt công nghệ (Mục 1.1).
- [x] Viết `006`, `007`, gồm bảng `order_items`.
- [x] Sửa `start.mjs` để thử với dữ liệu cũ (Mục 4.3).
- [x] Sửa test cũ: "deleting an account removes everything it owned" và test điểm khi đặt đơn.
- [x] Mở rộng test so 16 cuốn với `src/data/books.ts` cho mọi cột mới.
- [x] Viết test ở Mục 7.1 (trừ M2, M3).

**Xong khi:** `npm run test:db` đạt; `006`, `007` chạy đúng trên dữ liệu cũ ở Mục 4.3; hàm `place_order` chỉ có một bản, và lời gọi 6 tham số của trang bản cũ vẫn đặt được đơn.

### D1b. Giao hàng trong cơ sở dữ liệu

- [x] Bảng khu vực và 34 tỉnh, phí giao, mã vận đơn, mốc giao hàng (Mục 3.6 và 4.1).
- [x] Test: từng khu vực; ngay dưới và đúng mức miễn phí; phí không bị giảm giá, không sinh điểm; lời gọi của trang bản cũ vẫn đặt được; thêm mốc khi đơn chưa giao bị từ chối.

**Xong khi:** `npm run test:db` đạt, gồm cả test cũ của D1.

### D2. Phần khách (bản online)

Làm theo thứ tự, mỗi bước chạy test trước khi sang bước sau:

- [x] **Danh mục** từ cơ sở dữ liệu (Mục 5.1).
- [x] **Đặt hàng:** mã giảm giá từ máy chủ (cả với khách chưa đăng nhập), chọn COD hoặc QR, địa chỉ hai cấp, phí giao và ngày dự kiến.
- [x] **Trang đơn:** bốn bước trạng thái, lịch sử, mã vận đơn và mốc giao hàng, trả QR mô phỏng, hủy đơn; trạng thái trong trang Tài khoản.
- [x] Sửa trang Quyền riêng tư, và câu về xóa tài khoản trong `SUPABASE_SETUP.md`.
- [x] Xem bằng ảnh ở máy tính và 375 px.

Chưa đụng tới hình ảnh của Hero và trang chủ; phần đó thuộc đợt 3.

**Xong khi:** đặt rồi hủy thì kho trở lại đúng số cũ; sách thêm bằng SQL đi được hết: tìm, hỏi trợ lý, mở, thêm giỏ, đặt, ghi Sổ đọc, tải lại trang; khách chưa đăng nhập áp mã và theo dõi được đơn trên trình duyệt đã đặt.

### D3. Trang quản trị

- [x] Bốn tab ở Mục 5.4.
- [x] Xem bằng ảnh ở máy tính và điện thoại.

**Xong khi:** thêm một cuốn ở `/admin` thì thấy trên cửa hàng; đơn đi từ `pending` tới `delivered` thì khách có thêm điểm và doanh thu tăng đúng số tiền.

### D4. Phát hành

**Điều kiện:** D1–D3 đã được duyệt trên dữ liệu thử. Chốt ai làm bước nào.

1. Chạy đủ `npm test`, `npm run test:e2e`, `npm run test:db`, `npm run test:e2e:supabase`.
2. Quét bí mật; xác nhận không ai push chen ngang.
3. Tạo file `deploy\PAUSE` để kiểm soát thời điểm cập nhật.
4. **Xuất bản sao các bảng trên Supabase thật,** vì gói miễn phí không có sao lưu. File để ngoài repo.
5. Áp dụng `006` rồi `007` ngay sau đó, mỗi file trong một giao dịch, để lỗi giữa chừng thì file đó không để lại gì.
6. **Đặt thử một đơn trên trang bản cũ,** đang chạy với cơ sở dữ liệu mới. Đạt thì mới đi tiếp.
7. Push `main`, chờ CI build xong. Xóa `deploy\PAUSE`, chạy `deploy\deploy.ps1`.
8. **Bạn** cấp quyền admin trong SQL Editor, thay bằng email của bạn:

   ```sql
   insert into public.admin_users (user_id)
   select id from auth.users where email = 'EMAIL_CUA_BAN';
   ```

9. Dùng hai đơn thử, một đơn giao và một đơn hủy. Đối chiếu kho, điểm, tiền mô phỏng, lịch sử theo Mục 3. Kiểm tra trên máy Windows và điện thoại thật theo Mục 7.2.

**Khi gặp sự cố:**

| Tình huống | Cách làm |
| :--- | :--- |
| Sao lưu, `006` hoặc `007` lỗi | Dừng, bỏ `PAUSE`. Website bản cũ vẫn chạy và đặt hàng bình thường. Sửa file lỗi rồi thử lại sau |
| Bước 6 không đặt được đơn | Giữ `PAUSE`, không push. Sửa bằng một migration mới, thử lại |
| Bản mới không khởi động | `deploy.ps1` **tự lùi về bản cũ**. Bản cũ chạy được với cơ sở dữ liệu mới, đã thử ở bước 6 |
| Bản mới chạy nhưng sai nghiệp vụ | Tạo `PAUSE`, lùi tay theo README, sửa rồi phát hành lại |

Khi website đang ở bản cũ với cơ sở dữ liệu mới, đơn mới dừng ở `pending` và chưa được cộng điểm. Không mất dữ liệu: phát hành lại xong thì admin duyệt tiếp.

### T1–T4. Tài liệu nộp

> **29/12/2026: đã viết xong bản đầu** trong [docs/do-an](do-an/README.md). Bản Word và slide ở `output/` trên máy.

Đặt trong `docs/do-an/`. Sơ đồ viết bằng Mermaid để sửa được và GitHub hiển thị được; xuất ảnh khi đưa vào báo cáo.

| Phần | Nội dung | Làm khi |
| :--- | :--- | :--- |
| **T1. Yêu cầu** | Tác nhân (khách, thành viên, admin), use case tổng quát, đặc tả năm use case: đặt hàng, hủy đơn, duyệt đơn, quản lý sách và kho, đổi gói. Quy tắc nghiệp vụ lấy từ Mục 3 | Cùng D1 |
| **T2. Thiết kế** | ERD và từ điển dữ liệu **lấy từ cơ sở dữ liệu thật sau D1**, không vẽ theo trí nhớ. Sơ đồ trạng thái đơn, sơ đồ tuần tự khi đặt và hủy đơn, sơ đồ kiến trúc và phát hành | Sau D1, cập nhật sau D3 |
| **T3. Báo cáo** | Theo mẫu của trường. Khung mặc định: mô hình kinh doanh; phân tích; thiết kế; cài đặt; kiểm thử, có bảng kết quả thật; hạn chế và hướng phát triển | Bắt đầu cùng D2, xong sau D4 |
| **T4. Trình diễn** | Slide, kịch bản, bộ dữ liệu trình diễn, video dự phòng (Mục 8) | Sau D4 |

**Phần báo cáo phải giải thích được:**

- Vì sao chọn React và Supabase thay cho công nghệ đề xuất ban đầu, được gì và mất gì.
- Vì sao giá và kho tính trong cơ sở dữ liệu, có khóa dòng.
- Cái gì là thật, cái gì là mô phỏng: thanh toán, giao hàng, đổi gói, buổi đọc của câu lạc bộ, trợ lý không phải AI.

**Bạn phải nắm được nội dung,** không chỉ nộp file. Sau mỗi giai đoạn, tôi viết phần giải thích ngắn cho các đoạn quan trọng; bạn đọc và tự nói lại. Nếu trường có quy định về dùng công cụ AI thì làm theo và khai báo.

**Xong khi:** mọi bảng, trạng thái và hàm trong tài liệu khớp với code đã phát hành.

### Đợt 2–6. Tiêu chí xong

Riêng lỗi giao diện mức Chặn và Cao thì sửa ngay khi thấy. Mỗi phần một nhánh.

| Đợt | Phần | Xong khi |
| :-: | :--- | :--- |
| 2 | **E1** (Mục 5.13) | Bạn nhận được đủ bốn loại thư của một đơn thử; tắt container rồi bật lại không mất và không trùng thư |
| 2 | **M2** (Mục 5.7) | Người đã nhận hàng viết được, người khác bị cơ sở dữ liệu từ chối |
| 3 | **M5 mẫu** (Mục 5.10) | Bạn duyệt 3 bìa ở thẻ nhỏ và trang chi tiết |
| 3 | **G1** (Mục 5.12) | Bạn duyệt trên máy thật; đạt giới hạn ở Mục 5.12 |
| 3 | **G2** | Cuộn hết trang chủ mượt ở máy tính và điện thoại; không còn vết cắt giữa các phần |
| 4 | **M4, M5** (Mục 5.9, 5.10) | 24 cuốn, 8 thể loại; ít nhất 8 bìa minh họa; ảnh dự phòng và hiệu năng đạt |
| 4 | **G3, G4** | Đi và quay lại đúng vị trí cuộn; mua một cuốn không chậm hơn giao diện cũ |
| 5 | **C1** (Mục 5.14) | Hai tài khoản thấy bài của nhau; báo cáo và ẩn bài chạy; vượt hạn mức bị từ chối |
| 5 | **G5** | Mọi trang cùng một ngôn ngữ; bạn duyệt từng trang |
| 6 | **M1** (Mục 5.6) | Hết lỗi Chặn và Cao; đạt bảng tiêu chí |
| 6 | **M3** (Mục 5.8) | Tài khoản Free gọi thẳng API chỉ nhận phần đọc thử; bản build không chứa toàn văn |

### Lịch và phần cắt

**Ngày nộp và ngày bảo vệ: chưa có.** Có ngày thì chọn phạm vi theo bảng dưới.

Ước lượng **nếu một người tự làm,** mỗi ngày 4–6 giờ tập trung. Đây là phỏng đoán, chỉnh lại sau D1. Nếu giao Claude viết code thì thời gian chủ yếu nằm ở việc bạn duyệt, thử trên điện thoại và học để trình bày.

| Phần | Ngày |
| :--- | :-: |
| Đợt 1: D1–D4, D1b | 8–14 |
| T1–T4, song song | 4–7 |
| **Cộng phần bắt buộc** | **12–21** |
| Đợt 2: E1, M2 | 2–4 |
| Đợt 3: bìa mẫu, G1, G2 | 4–8 |
| Đợt 4: M4, M5, G3, G4 | 6–11 |
| Đợt 5: C1, G5 | 5–9 |
| Đợt 6: M1, M3 | 2–5 |
| Dự phòng cuối, chỉ sửa lỗi và tập | ≥ 3 |
| **Tất cả** | **34–61** |

**Đây là phạm vi lớn.** Chưa có ngày bảo vệ nên cứ làm theo đợt: dừng ở cuối đợt nào thì website cũng chạy trọn vẹn ở mức đó.

| Từ nay tới ngày bảo vệ | Phạm vi |
| :--- | :--- |
| Dưới 3 tuần | Đợt 1, T1–T4, lỗi Chặn |
| 3–6 tuần | Thêm đợt 2 và 3, M1 |
| 6–9 tuần | Thêm đợt 4, M3 |
| Trên 9 tuần | Tất cả |

**Cắt theo thứ tự:** G5 → C1 → G3 → bìa ngoài 8 cuốn → M3 → G4 → M4 → E1 → M2 → G2 → G1.

**Không cắt:** trạng thái đơn, hủy đơn hoàn kho, phân quyền, tab Đơn hàng, tab Sách và kho, lỗi Chặn và Cao, tài liệu T1–T4.

## 7. Kiểm tra bắt buộc

### 7.1. Cơ sở dữ liệu

| Nhóm | Ca kiểm tra |
| :--- | :--- |
| Dữ liệu cũ | Theo Mục 4.3: đơn, điểm, kho, dòng hàng đúng sau migration |
| Tương thích | Lời gọi `place_order` 6 tham số vẫn đặt được, thành đơn COD |
| Hủy | Hủy hai lần, hai yêu cầu hủy cùng lúc: kho, điểm, lượt mã chỉ hoàn một lần |
| Tranh chấp | Khách hủy đúng lúc admin duyệt: một bên thắng, không treo |
| Trạng thái | Mọi bước không có trong Mục 3.1 đều bị từ chối; QR chưa trả thì không duyệt được |
| Điểm | Chỉ cộng khi `delivered`, đúng một lần; đơn cũ không được cộng lại |
| Mã | Hết lượt khi nhiều người dùng cùng lúc; tắt; hết hạn; đơn hủy không tính là đơn đầu |
| Kho và sách ẩn | Admin trừ kho dưới số đã bán bị từ chối; cộng kho cùng lúc có người mua vẫn đúng; đặt sách có `is_active = false` bị `place_order` từ chối; `admin_save_book` tạo mới nhận kho ban đầu, sửa không đổi kho |
| Quyền | Khách và tài khoản thường gọi từng hàm `admin_*` bị từ chối; không đọc được `admin_users`, `promo_codes`, đơn người khác |
| Đăng nhập admin | Phiên chỉ dùng mật khẩu bị từ chối; phiên OTP và Google được nhận (kiểm tra cả sau khi refresh token) |
| Phân trang admin | `admin_orders` không bỏ sót hoặc lặp đơn khi hai đơn có cùng `created_at` |
| Xóa tài khoản | Đơn còn, không còn tên, số điện thoại, địa chỉ, ghi chú; đơn dở được hủy và hoàn kho; đơn có dùng điểm không gây lỗi; xóa cùng lúc admin duyệt không treo |
| Quyền thực thi | Không hàm nào trong `public` cho `anon` gọi, trừ danh sách cho phép |
| Giao hàng (D1b) | Phí theo khu vực; mức miễn phí; không giảm giá, không sinh điểm trên phí; tổng tiền khớp trang đặt hàng |
| Email (E1) | Một sự kiện một thư; không gửi cho khách ẩn danh; người dùng không đọc được bảng thư chờ |
| Câu lạc bộ (C1) | Khách không viết được; không sửa bài người khác; vượt hạn mức; bài bị ẩn không lộ qua API; tài khoản bị khóa không viết được |
| Đánh giá (M2) | Chưa mua, chưa nhận, khách ẩn danh đều bị từ chối; không lộ email hay `user_id` |
| Ebook (M3) | Free, hết hạn, chưa đăng nhập chỉ nhận phần đọc thử; đủ gói nhận toàn văn |
| Doanh thu | Không tính đơn chưa trả và đã hoàn; đúng ngày ở 23:30 và 00:30 giờ Việt Nam |

### 7.2. Trình duyệt

- Với Supabase: khách đặt COD, admin duyệt tới lúc giao, khách thấy điểm.
- Với Supabase: khách trả QR mô phỏng, tự hủy, trạng thái tiền là đã hoàn.
- Với Supabase: admin thêm sách, khách mua; admin ẩn sách, cửa hàng không còn nhưng Sổ đọc còn.
- Với Supabase: tài khoản thường mở `/admin` bị từ chối.
- Với Supabase: khách chưa đăng nhập không thêm giỏ, không áp mã và không đặt được đơn; đăng nhập xong thì về đúng trang đang xem.
- Bản thử: đặt hàng như hiện nay; dữ liệu đơn cũ vẫn mở được.
- **Kiểm thử trực tiếp trên thiết bị thật (bắt buộc ở cuối mỗi đợt, không chỉ dùng giả lập DevTools). Bạn làm trên điện thoại, tôi làm trên máy Windows:**
  - Mở trực tiếp website (`https://techcommerce.id.vn` hoặc bản preview qua mạng LAN) trên **trình duyệt desktop Windows** (Chrome/Edge) và trên **điện thoại thật** (Android Chrome và/hoặc iPhone Safari).
  - Kiểm tra kỹ chuyển động trên điện thoại: cuộn trang mượt không giật khi thanh địa chỉ ẩn/hiện, không kẹt cuộn trong `<dialog>`, vuốt ngang kệ sách và chip thể loại không bị tràn ngang, vùng chạm dễ bấm, chuyển đổi giữa chế độ bình thường và giảm chuyển động ổn định.
  - Kiểm tra thao tác thật: đặt hàng COD/QR, hủy đơn, mở `/admin`, đọc Ebook và nghe sách trên cả Windows và điện thoại; ghi lại tên thiết bị, trình duyệt và kết quả vào báo cáo nghiệm thu.

## 8. Chuẩn bị ngày bảo vệ

### 8.1. Ba lớp dự phòng

| Lớp | Dùng khi | Có `/admin` |
| :--- | :--- | :-: |
| 1. Website thật | Mạng tốt | Có |
| 2. **Bản đầy đủ trên máy,** dùng Supabase thu nhỏ | Mất mạng, Supabase hoặc Cloudflare lỗi | **Có** |
| 3. Video quay sẵn kịch bản | Máy hỏng | Có |

Bản thử lưu trong trình duyệt **không** dùng để dự phòng, vì không có `/admin`.

> **29/12/2026: đã làm.** Cách dùng ở [04-trinh-dien.md](do-an/04-trinh-dien.md).

**Lớp 2:** lệnh `npm run demo:local`, gồm bật Supabase thu nhỏ, nạp dữ liệu trình diễn, build và mở website. Lưu ý:

- `npm run supabase:dev` **xóa dữ liệu mỗi lần chạy,** nên dữ liệu trình diễn phải nạp bằng script.
- Mã OTP xem ở `http://localhost:14324`. Đăng nhập Google không dùng được ở lớp này.
- Tải sẵn mọi image Docker và font. **Tập ít nhất một lần khi đã ngắt mạng.**

### 8.2. Dữ liệu trình diễn

- Một tài khoản khách gói Gold, một tài khoản admin riêng, vài đơn ở mỗi trạng thái, một sách sắp hết, một mã sắp hết lượt.
- Chỉ dùng tên, số điện thoại và địa chỉ bịa, vì trang quản trị sẽ được chiếu lên màn hình.
- Không ghi mật khẩu vào repo.

### 8.3. Trước ngày bảo vệ

| Khi nào | Việc |
| :--- | :--- |
| 3 ngày trước | Khởi động lại máy, xem Docker Desktop, tunnel và tác vụ `BookWorld deploy` có tự chạy lại không. Ngừng thêm tính năng |
| 1 ngày trước | Mở website thật, vì Supabase miễn phí có thể tự dừng sau khoảng một tuần không dùng. Tạo `deploy\PAUSE`. Quay video dự phòng |
| 1 giờ trước | Đăng nhập sẵn khách và admin ở **hai trình duyệt khác nhau,** vì mã OTP qua Gmail có thể tới chậm. Tắt chế độ ngủ của máy |
| Sau khi xong | Xóa `deploy\PAUSE` |

### 8.4. Kịch bản 5 phút

1. Khách tìm sách, áp mã, đặt QR, trả mô phỏng.
2. Admin thấy đơn mới, duyệt, giao.
3. Khách thấy trạng thái và điểm tăng.
4. Khách đặt đơn khác rồi hủy; kho trở lại số cũ.
5. Admin xem tổng quan, thêm một sách; khách thấy sách mới.

### 8.5. Câu hay bị hỏi

| Câu hỏi | Trả lời bằng |
| :--- | :--- |
| Hai người mua cuốn cuối cùng lúc? | Khóa dòng khi đặt; test nhiều người cùng đặt |
| Hủy hai lần thì kho sao? | Đơn đã hủy không xử lý lại; test ở Mục 7.1 |
| Sửa giá bằng DevTools? | Máy chủ tự tính lại, lệch thì từ chối |
| Người thường gọi API quản trị? | `is_admin()` ở đầu mỗi hàm; test từng hàm |
| Vì sao không dùng Spring Boot? | Phần giải thích trong T3 |
| Thanh toán có thật không? | Không, và trang ghi rõ. Nêu cách nối cổng thật trong hướng phát triển |
| Gọi thẳng API để có gói mà không trả tiền? | Được, vì không có tiền thật để kiểm tra. Mã giao dịch chỉ chống tính hai lần. Cổng thật sẽ gọi về máy chủ kèm chữ ký, và chỉ lời gọi đó mới mở gói |
| Trợ lý có phải AI không? | Không, dò từ khóa trên danh mục |

## 9. Giới hạn đã biết

- Chỉ tài khoản có giỏ hàng và đặt được đơn (`018_accounts_only.sql`). Mỗi đơn tối đa 30 cuốn, mỗi tài khoản tối đa 10 đơn chờ xác nhận. Lập nhiều tài khoản bằng nhiều email thì vẫn giữ được kho; admin hủy tay được.
- Trong 24 giờ, mỗi admin nhận tối đa 50 thư báo đơn mới, mỗi khách tối đa 20 thư. Quá số đó thì đơn vẫn đặt được, chỉ không có thư.
- Bước OTP với khách thường vẫn do trình duyệt thực hiện. Quyền admin có kiểm tra thêm `amr` (`otp` hoặc Google) để chặn gọi trực tiếp bằng mật khẩu thuần, nhưng đây chưa phải 2FA đầy đủ phía server.
- `check_promo` cần tài khoản nhưng không giới hạn số lần thử, nên người có tài khoản vẫn dò mã được.
- Ebook trả phí khóa ở máy chủ từ đợt 6, nhưng văn bản vẫn có trong repo công khai và trên Wikisource vì đã hết thời hạn bảo hộ.
- Phí giao, mã vận đơn và mốc giao hàng là mô phỏng, không nối hãng vận chuyển nào.
- Thanh toán gói thành viên là mô phỏng: website bắt đi qua trang thanh toán, nhưng ai gọi thẳng hàm `buy_tier` cũng có gói, giống `confirm_qr_demo` của đơn hàng. Với cổng thanh toán thật, chỉ máy chủ của cổng mới được báo đã trả tiền.

## 10. Cần bạn chốt

| Câu hỏi | Mặc định |
| :--- | :--- |
| Khách tự hủy được tới bước nào? | Chỉ khi `pending` |
| Xóa tài khoản thì đơn thế nào? | Giữ, ẩn danh |
| Đơn cũ trên website? | Xem như đã giao, đã trả |
| Email nào làm admin? | Bạn tự điền ở bước D4, không cần gửi vào chat |
| Công nghệ? | Đã chốt: không giới hạn, giữ React và Supabase |
| Cách bán? | Đã chốt: chỉ bán online, giao tận nơi, mô phỏng đầy đủ, không thu tiền |
| Giao diện? | Đã chốt: thiết kế lại cả website, giữ bảng màu |
| Tính năng thêm? | Đã chốt: đánh giá, email, thêm sách và bìa, câu lạc bộ dùng chung |
| Thứ tự? | Đã chốt: đơn hàng trước |
| Bảng phí giao và kho ở Hà Nội? | Theo Mục 3.6, bạn đổi được |
| Chạy ở đâu? | Đã chốt: máy của bạn, qua Cloudflare Tunnel như hiện nay |
| **Tiêu chí chấm, mẫu báo cáo?** | Theo Mục 1.2 và khung ở T3 |
| **Ngày nộp, ngày bảo vệ?** | Chưa có. Cần trước D1 |
| Ai được sửa file plan này? | Một người tại một thời điểm; sửa xong thì commit ngay |

## 11. Quy tắc chung

### 11.1. Trung thực

- Giữ nhãn "Website minh họa. Không bán hàng thật, không giao hàng, không thu tiền." ở đầu trang và cuối trang.
- Không có ô nhập thẻ ngân hàng. Không bịa đánh giá, số sao, lượt bán hay lời khen.
- Không dùng tên hoặc logo nhà xuất bản. Bìa sách dùng tranh minh họa tự tạo riêng cho BookWorld (ghép chữ tiếng Việt bằng code, xem D5d) hoặc bìa vẽ bằng code; không sao chép ảnh bìa xuất bản có bản quyền.
- Sách tự biên soạn ghi tác giả "BookWorld biên soạn" và nhãn "Sách minh họa" theo từng bản ghi.
- Bài viết, bình luận, sự kiện mẫu phải ghi là mẫu. Trợ lý tìm sách không phải AI nên không gắn nhãn AI.
- Ebook chỉ lấy tác phẩm hết thời hạn bảo hộ (tác giả mất đã hơn 50 năm) hoặc tự viết, có ghi nguồn. Kiểm tra cả bản dịch và chú giải.
- Gắn nhãn "Sách minh họa" theo trường `fictional` của từng cuốn, kể cả sách bổ sung ở M4. Không dựa vào số lượng cố định.
- Toàn website đặt `noindex`.

### 11.2. Quyền lợi theo gói

| Gói | Giá minh họa/30 ngày | Giảm giá | Mức miễn phí giao so với khu vực | Điểm cho mỗi 10.000đ | Lượt hỏi/ngày | Ebook |
| :--- | ---: | ---: | ---: | ---: | ---: | :--- |
| Free | 0đ | 0% | 100% | 10 | 3 | Nhóm `free`, đọc thử phần còn lại |
| Silver | 29.000đ | 5% | 70% | 12 | 10 | Thêm nhóm `silver` |
| Gold | 59.000đ | 10% | 40% | 15 | 25 | Thêm nhóm `gold` |
| Platinum | 99.000đ | 15% | 0%, mọi đơn | 20 | Không giới hạn | Tất cả |

- Gói trả phí kéo dài 30 ngày, hết hạn thì về Free. Mua gói khác bắt đầu chu kỳ mới, không bù trừ; mua lại cùng gói thì cộng thêm 30 ngày. Dấu trang và ghi chú được giữ.
- Khách vẫn đặt hàng được nhưng không có giá thành viên và điểm.

### 11.3. Tính tiền

Số nguyên đồng, làm tròn xuống ở mỗi bước. Thứ tự: tổng tiền hàng → giảm theo gói → một mã giảm giá → đổi điểm. 100 điểm đổi 1.000đ, theo bội số 100, tối đa 20% số tiền còn lại. Điểm nhận tính trên số tiền phải trả cuối cùng.

| Gói | Tiền hàng | Mã | Giảm gói | Giảm mã | Phải trả | Điểm nhận |
| :--- | ---: | :--- | ---: | ---: | ---: | ---: |
| Khách | 160.000 | `NEWMEMBER` | 0 | 30.000 | 130.000 | 0 |
| Free | 100.000 | Không | 0 | 0 | 100.000 | 100 |
| Free | 600.000 | `BOOK10` | 0 | 50.000 | 550.000 | 550 |
| Gold | 200.000 | `BOOK10` | 20.000 | 18.000 | 162.000 | 243 |
| Platinum | 1.000.000 | `BOOK10` | 150.000 | 50.000 | 800.000 | 1.600 |

Từ Mục 3.3, điểm nhận chỉ được cộng khi đơn đã giao. Phí giao cộng sau cùng, không giảm giá và không sinh điểm (Mục 3.6).

### 11.4. Thiết kế

Ý tưởng: **bút dạ quang trên trang sách**.

| Màu | Mã | Dùng cho |
| :--- | :--- | :--- |
| `paper` | `#F3F4F8` | Nền sáng, chữ trên nền tối |
| `ink` | `#14162B` | Chữ chính, nền tối |
| `indigo` | `#262B63` | Nền tối phụ, liên kết trên nền sáng |
| `highlight` | `#E3FF3B` | Vệt dạ quang, chữ nhấn trên nền tối |
| `muted`, `soft` | `#565A70`, `#B4B8D0` | Chữ phụ trên nền sáng, trên nền tối |
| `error` | `#B3261E` | Lỗi trên nền sáng |

- **Cấm** chữ hoặc biểu tượng `highlight` trên `paper`, và `indigo` trên `ink`: không đủ tương phản.
- Chữ `Be Vietnam Pro`; từ nhấn `Playfair Display` nghiêng; `Playwrite VN` chỉ cho cụm "đọc chậm thôi". Tiêu đề có `line-height` từ 1.1 để không cắt dấu.
- Khung nội dung tối đa 1280 px, lề 20 px. Vùng chạm tối thiểu 44×44 px. Góc gấp `.bw-fold` đặt ở phần tử bên trong nút, không đặt trên nút, vì sẽ cắt viền focus.
- Mỗi phần của trang chủ có tối đa một hiệu ứng lớn (Mục 5.12). Mỗi phần tử chỉ do một công cụ điều khiển. Bật giảm chuyển động thì nội dung hiện đủ ngay.
- Đi hết mọi luồng được bằng bàn phím; không tràn ngang ở 375 px.
- Mục tiêu Lighthouse trên điện thoại: LCP từ 2,5 giây trở xuống, CLS từ 0,1 trở xuống, Accessibility từ 95.

**Logo chính thức**

- Dùng `public/branding/bookworld-logo.svg` trên thanh điều hướng. Logo có hai nét tách hở, nét rộng 32 đơn vị SVG, màu chính `#D49B88`, màu nhấn `#E6B9A3`. `public/favicon.svg` dùng cùng hình.
- Giữ nguyên tỷ lệ và khoảng hở khi thu nhỏ. Kiểm tra ở kích thước thanh điều hướng trên desktop và 375 px. Nếu khó nhìn trên nền sáng, thử nền hoặc phiên bản tương phản trước khi đổi màu thương hiệu.
- Màu Peach dành cho logo. Các màu `ink`, `indigo`, `highlight` vẫn phục vụ nội dung và trạng thái giao diện theo bảng trên.

### 11.5. Kỹ thuật và an toàn

- Hai chế độ chọn lúc build: có biến `VITE_SUPABASE_*` thì dùng Supabase, không có thì lưu trong trình duyệt. Test offline phải luôn chạy được.
- Giá, kho, điểm, gói và quyền chỉ do cơ sở dữ liệu quyết định. Mọi bảng bật RLS.
- Không đưa khóa `service_role`, `sb_secret_`, mật khẩu ứng dụng Gmail, Client Secret của Google và token tunnel vào code, repo hay chat.
- Push `main` là phát hành. Việc mới làm trên nhánh riêng, chỉ đưa lên khi được duyệt.
- Migration mà code cần phải áp dụng trước khi website cập nhật. Không sửa file migration đã áp dụng.
- Có thể có người khác cùng sửa repo: `git fetch` trước khi push, không ghi đè, không ép push.
- Không đụng tới container, tunnel, cổng `18080` và `18081` của TechCommerce. Không chạy `docker system prune` hay `docker image prune`.

## Lộ trình bán sách thật (tạm gác)

Phần pháp lý, thuế, cổng QR và các giai đoạn mở bán thật đã tách sang [REAL_COMMERCE_ROADMAP.md](REAL_COMMERCE_ROADMAP.md).
