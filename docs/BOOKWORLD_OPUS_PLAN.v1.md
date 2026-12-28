# BookWorld: Kế hoạch triển khai R1

> **File kế hoạch:** `E:\BookWorld\docs\BOOKWORLD_OPUS_PLAN.v1.md`
> **Đặc tả bản sau:** `docs/BOOKWORLD_R2_R3_SPEC.md`. Không đọc và không triển khai file đó khi đang làm R1.
> **Thư mục dự án:** `E:\BookWorld`
> **Địa chỉ triển khai:** `https://techcommerce.id.vn` (tên miền riêng của BookWorld; dự án TechCommerce dùng `techcommerce.store`)
> **Máy chạy website:** chính máy Windows này, dùng Docker Desktop
> **Môi trường:** Windows PowerShell 5.1 (dùng `;`, không dùng `&&`), Node 26

---

## 1. Mục tiêu và phạm vi

BookWorld là website tiếng Việt giúp người đọc tìm sách theo tâm trạng, xem chi tiết và đặt mua mô phỏng.

**Mục đích mặc định:** sản phẩm trình diễn (portfolio), không bán hàng thật. Thước đo thành công của R1:
1. Người mới vào hiểu trang làm gì trong màn hình đầu tiên.
2. Người dùng đi từ Hero đến xem lại đơn mà không cần hướng dẫn, kể cả khi hiệu ứng không chạy.
3. Hero đủ đẹp và riêng để người dùng nhớ.

| Bản | Nội dung | Điều kiện bắt đầu |
| :--- | :--- | :--- |
| **R1** | Trang chủ, cửa hàng, chi tiết sách, giỏ hàng, đặt hàng mô phỏng, phát hành | Plan được duyệt |
| **R2** | Tài khoản demo, Membership, điểm thưởng | R1 đã phát hành **và** người dùng xác nhận vẫn cần |
| **R3** | Ebook, BookAudio, Trợ lý tìm sách, BookTracker, BookClub | Duyệt riêng từng tính năng |

**Quy tắc phạm vi:** trong R1 không tạo type, service, context, trường dữ liệu, liên kết hay phần giới thiệu dành cho R2/R3. Ngoại lệ duy nhất là tham số phần trăm giảm giá của hàm tính tiền, mặc định `0`.

**Không có trong R1:** đăng nhập, thanh toán, backend, trang quản trị, đánh giá sao, preloader, menu toàn màn hình.

### Ranh giới bản demo
- Build, test và deploy thành công chỉ xác nhận phần kỹ thuật đã chạy. Nghiệm thu trải nghiệm cần một lượt thao tác thật trên trình duyệt, từ tìm sách đến xem lại đơn, gồm tình huống hết hàng, mã sai và tải lại trang.
- Báo cáo phát hành liệt kê chức năng chạy được, chức năng mô phỏng và phần còn thiếu.
- Trước khi mở bán thật, cần một kế hoạch riêng cho backend, vận hành đơn hàng, thanh toán, giao hàng, chăm sóc khách hàng và quyền sử dụng nội dung.

---

## 2. Hiện trạng và quyết định đã chốt

| Hạng mục | Hiện trạng | Quyết định |
| :--- | :--- | :--- |
| Khung dự án | React 19.3.1, TypeScript 6.0.3, Vite 8.4.6; lint và build pass | Không tạo lại dự án, không xóa `package-lock.json`, không đổi sang Next.js |
| Git | Chưa khởi tạo | `git init` là việc đầu tiên. Tạo repo GitHub và push phải hỏi người dùng |
| Thư viện đã cài | Tailwind 4.3.5, GSAP 3.15.1, Lenis 1.3.32, Motion 15.0.3, Lucide 1.96.0 | Giữ nguyên |
| Node | Máy đang dùng 26.13 | Dùng Node 26 ở local, CI (`setup-node`) và Docker (`node:26-alpine`); cả ba đã kiểm tra là có sẵn. Ghi vào `.nvmrc` và `engines` |
| Routing | Chưa có | `react-router-dom`, dùng `createBrowserRouter` và `<ScrollRestoration />` |
| Unit test | Chưa có | Vitest; đã kiểm tra không xung đột với Vite 8.4.6. Chỉ chạy `src/**/*.test.ts` |
| Test trình duyệt | Chưa có | Playwright, đặt trong `e2e/`, chạy cả trong CI |
| Hộp thoại | Chưa có | Thẻ `<dialog>` có sẵn, không dùng shadcn/ui |
| CSS | CSS mẫu của Vite | Xóa toàn bộ rồi mới thêm `@import "tailwindcss";`. CSS ngoài `@layer` luôn thắng utility của Tailwind |

---

## 3. Thiết kế

`https://landonorris.com/` chỉ là chuẩn tham khảo về độ mượt, cỡ chữ lớn và nhịp sáng/tối. Không dùng lại màu, họa tiết, hiệu ứng hay bố cục từng phần của trang đó.

Ý tưởng của BookWorld là **bút dạ quang trên trang sách**: nền giấy, mực xanh đậm và vệt vàng chanh đánh dấu câu hay.

### 3.1. Màu

| Token | Mã | Dùng cho |
| :--- | :--- | :--- |
| `paper` | `#F3F4F8` | Nền sáng, chữ trên nền tối |
| `ink` | `#14162B` | Chữ chính, nền tối |
| `indigo` | `#262B63` | Nền tối phụ, liên kết trên nền sáng |
| `highlight` | `#E3FF3B` | Vệt dạ quang, nền nút chính, chữ nhấn trên nền tối |
| `muted` | `#565A70` | Chữ phụ trên `paper` |
| `soft` | `#B4B8D0` | Chữ phụ trên `ink` và `indigo` |
| `error` | `#B3261E` | Lỗi trên `paper` |

| Cặp màu | Tương phản | Kết luận |
| :--- | ---: | :--- |
| `ink` / `paper` | 16.20 | Đạt, cả hai chiều |
| `muted` / `paper` | 6.18 | Đạt |
| `indigo` / `paper` | 11.88 | Đạt, cả hai chiều |
| `soft` / `ink` | 9.08 | Đạt |
| `soft` / `indigo` | 6.66 | Đạt |
| `highlight` / `ink` | 15.80 | Đạt, cả hai chiều |
| `highlight` / `indigo` | 11.59 | Đạt |
| `error` / `paper` | 5.95 | Đạt |
| `highlight` / `paper` | 1.03 | **Cấm** dùng làm chữ, icon hoặc viền mang nghĩa |
| `indigo` / `ink` | 1.36 | **Cấm** dùng làm chữ hoặc icon |

**Viền focus:** `outline` 3px, cách 3px, màu `ink` trên nền sáng và `highlight` trên nền tối.

### 3.2. Chữ
- **Tiêu đề và giao diện:** `Be Vietnam Pro` 400, 500, 700, 800.
- **Từ nhấn trong tiêu đề:** `Playfair Display` nghiêng.
- **Ghi chú viết tay:** `Playwrite VN`, chỉ dùng cho cụm "đọc chậm thôi" ở Hero. Tải bằng tham số `text=` của Google Fonts, còn khoảng 4 kB thay vì 43 kB. Đổi câu chữ thì phải đổi tham số.
- Tiêu đề đặt `line-height` từ `1.1` trở lên. Khung che không được cắt dấu ở `Ậ`, `Ễ`, `Ộ`.
- Cỡ chữ Hero: `clamp(2.75rem, 8vw, 7rem)`; tiêu đề phần: `clamp(2rem, 4.5vw, 4rem)`; nội dung `1rem`, dòng cao 1.6, rộng tối đa 65 ký tự.

### 3.3. Hình khối
- **Dòng kẻ trang sách:** nền CSS mờ, chỉ dùng ở Hero và footer.
- **Góc trang gấp (`.bw-fold`):** cắt góc trên phải của bìa sách và khối màu. Đặt `clip-path` trên phần tử bọc nội dung bên trong (gồm cả bìa), không đặt trên nút hay liên kết, vì `clip-path` cắt mất viền focus.
- **Vệt dạ quang (`<Highlight>`):** nền `highlight` tô từ trái sang phải sau chữ `ink`. Chỉ dùng trên nền sáng, để chữ đọc được ở mọi thời điểm của hiệu ứng.
- Khung nội dung rộng tối đa 1280px, lề ngang 20px trên điện thoại. Vùng chạm tối thiểu 44×44px.

### 3.4. Điểm nhấn chính: "Lật trang"
Cuốn sách mở ở Hero, lật theo cuộn. Đây là hiệu ứng lớn duy nhất của trang chủ.

| Mục | Đặc tả |
| :--- | :--- |
| Cấu tạo | 2 bìa và 4 tờ dựng bằng HTML/CSS 3D. Mỗi tờ ứng với một tâm trạng ở Mục 4.2: tên lớn, một dòng mô tả, họa tiết riêng |
| Chuyển động | Mỗi tờ xoay `rotateY` từ `0` đến `-180deg` quanh gáy, lần lượt, gắn với tiến độ cuộn. Chỉ thay đổi `transform` và `opacity` |
| Cuộn | Ghim Hero trong quãng cuộn bằng 150% chiều cao màn hình |
| Khi nào chạy | Rộng từ 1024px, có chuột, không bật giảm chuyển động |
| Trường hợp khác | Sách mở sẵn ở tờ "Chậm lại", đứng yên, không ghim |
| Nội dung chính | Tiêu đề và nút nằm ngoài cuốn sách, luôn hiện và bấm được trong suốt quãng ghim |
| Truy cập | Cuốn sách là trang trí, đặt `aria-hidden="true"`; bốn tâm trạng có liên kết thật ở phần riêng |

**Giới hạn thử nghiệm:** làm tối đa trong một phiên. Đo bằng DevTools với CPU giảm 4 lần. Giữ hiệu ứng khi cuộn đạt từ 50 khung hình/giây, không có tác vụ dài hơn 50ms và người dùng thấy đẹp. Nếu không đạt, dùng sách mở tĩnh và đi tiếp, không thay bằng hiệu ứng lớn khác.

### 3.5. Quy tắc chuyển động
- **CSS:** hover, focus, mở và đóng giỏ hàng.
- **GSAP + ScrollTrigger:** "Lật trang" và vệt dạ quang.
- **Lenis:** cuộn mượt, chạy chung `gsap.ticker`. Dừng khi mở `<dialog>`; vùng cuộn trong hộp thoại gắn `data-lenis-prevent`.
- **Motion:** chỉ dùng nếu cần hiệu ứng thẻ đổi chỗ khi lọc sách. Không cần thì không import.
- Mỗi phần tử chỉ do một công cụ điều khiển.
- Mọi hiệu ứng GSAP nằm trong `gsap.context()` và được `revert()` khi unmount, kể cả khi Strict Mode chạy effect hai lần.
- Khi đổi trang: sau khi `<ScrollRestoration />` đặt vị trí, gọi `lenis.scrollTo(window.scrollY, { immediate: true })` rồi `ScrollTrigger.refresh()`.
- Bật `prefers-reduced-motion`: không khởi tạo Lenis, không ghim, nội dung hiện đủ ngay. Theo dõi cả khi người dùng đổi thiết lập lúc trang đang mở.

---

## 4. Nội dung

### 4.1. Nguyên tắc trung thực
- **Nhãn demo toàn site**, ở thanh trên cùng và footer: "Website minh họa. Không bán hàng thật, không giao hàng, không thu tiền."
- Trang đặt hàng nhắc lại và khuyên không nhập thông tin cá nhân thật. Không có ô nhập thẻ ngân hàng hay mật khẩu.
- Không có đánh giá, số sao, lượt bán hay lời khen bịa. R1 bỏ hẳn phần đánh giá vì chưa có người dùng thật.
- Không dùng tên hoặc logo nhà xuất bản, không dùng chữ "đối tác".
- Bìa sách dựng bằng CSS/SVG. Không tải ảnh bìa thật và không gọi ảnh từ tên miền ngoài.
- **`noindex` toàn site** bằng thẻ meta và header `X-Robots-Tag`, để không ai tìm thấy cửa hàng demo trên Google. Không chặn trong `robots.txt`, vì công cụ tìm kiếm cần đọc trang mới thấy `noindex`.

### 4.2. Bốn tâm trạng

| Mã | Tên | Mô tả |
| :--- | :--- | :--- |
| `cham-lai` | Chậm lại | Vài trang nhẹ cho buổi tối yên |
| `ngam-doi` | Ngẫm đời | Những phận người còn ở lại sau trang cuối |
| `cuoi-cho-nhe` | Cười cho nhẹ | Châm biếm, tò mò và một chút tinh quái |
| `bat-tay-lam` | Bắt tay làm | Đọc xong là có việc để thử ngay |

### 4.3. Danh mục 16 sách
Sách 1–8 là tác phẩm của tác giả mất trước năm 1976, đã hết thời hạn bảo hộ tại Việt Nam. Sách 9–16 là sách hư cấu, tác giả ghi "BookWorld biên soạn" và có nhãn "Sách minh họa". Trước khi phát hành, tìm nhanh tên sách 9–16; nếu trùng sách có thật thì đổi tên.

| # | Tên | Tác giả | Thể loại | Tâm trạng | Giá | Tồn |
| ---: | :--- | :--- | :--- | :--- | ---: | ---: |
| 1 | Truyện Kiều | Nguyễn Du | Văn học | `ngam-doi` | 98.000 | 12 |
| 2 | Số đỏ | Vũ Trọng Phụng | Văn học | `cuoi-cho-nhe` | 89.000 | 8 |
| 3 | Chí Phèo | Nam Cao | Văn học | `ngam-doi` | 65.000 | 10 |
| 4 | Tắt đèn | Ngô Tất Tố | Văn học | `ngam-doi` | 72.000 | 0 |
| 5 | Gió đầu mùa | Thạch Lam | Văn học | `cham-lai` | 68.000 | 7 |
| 6 | Hà Nội băm sáu phố phường | Thạch Lam | Văn học | `cham-lai` | 79.000 | 5 |
| 7 | Giông tố | Vũ Trọng Phụng | Văn học | `ngam-doi` | 99.000 | 6 |
| 8 | Lục Vân Tiên | Nguyễn Đình Chiểu | Văn học | `cham-lai` | 75.000 | 9 |
| 9 | Tiền đi đâu hết | BookWorld biên soạn | Kinh tế | `bat-tay-lam` | 129.000 | 10 |
| 10 | Quán nhỏ có lãi | BookWorld biên soạn | Kinh tế | `bat-tay-lam` | 149.000 | 4 |
| 11 | Kinh tế học ở chợ | BookWorld biên soạn | Kinh tế | `cuoi-cho-nhe` | 135.000 | 8 |
| 12 | Lập trình từ con số không | BookWorld biên soạn | Công nghệ | `bat-tay-lam` | 189.000 | 10 |
| 13 | Máy tính nghĩ gì | BookWorld biên soạn | Công nghệ | `cuoi-cho-nhe` | 159.000 | 1 |
| 14 | Dữ liệu biết kể chuyện | BookWorld biên soạn | Công nghệ | `bat-tay-lam` | 219.000 | 6 |
| 15 | Một việc mỗi sáng | BookWorld biên soạn | Kỹ năng | `cham-lai` | 95.000 | 12 |
| 16 | Nói ít hơn | BookWorld biên soạn | Kỹ năng | `cham-lai` | 109.000 | 9 |

Sách 4 dùng để thử trạng thái hết hàng, sách 13 để thử giới hạn tồn kho. Mỗi sách cần thêm mô tả 40–70 chữ, tự viết, không chép từ bìa sách hoặc trang bán hàng.

### 4.4. Trang chủ
Thứ tự hiển thị cũng là thứ tự ưu tiên khi xây dựng:

| # | Phần | Nền | Nội dung |
| ---: | :--- | :--- | :--- |
| 1 | **Hero** | `paper` | Tiêu đề `MỞ MỘT TRANG,` *đi thật xa.* Câu phụ: "16 cuốn sách để bạn chọn theo tâm trạng, không cần biết trước tên." Nút `KHÁM PHÁ CỬA HÀNG`. Cuốn sách "Lật trang" |
| 2 | **Tuyển chọn** | `ink` | 8 thẻ sách kích thước khác nhau, có tên, tác giả, giá và liên kết chi tiết: 1, 2, 5, 6, 9, 12, 13, 15 |
| 3 | **Chọn theo tâm trạng** | `paper` | 4 liên kết tới `/store?mood=...` |
| 4 | **Kệ sách** | `indigo` | Gáy của 16 sách, nhóm theo thể loại. Desktop có hover, mobile vuốt ngang |
| 5 | **Câu được đánh dấu** | `paper` | "Trăm năm trong cõi người ta, / Chữ tài chữ mệnh khéo là ghét nhau." Nguồn: Nguyễn Du, *Truyện Kiều*. Vệt dạ quang tô câu thứ hai |
| 6 | **Lời kết và footer** | `ink` | "Đọc chậm một trang. *Nhớ lâu một đời.*" Liên kết, nhãn demo, nút đặt lại dữ liệu demo |

---

## 5. Trang và hành vi

| Route | Trang | Mô tả |
| :--- | :--- | :--- |
| `/` | `HomePage` | Mục 4.4 |
| `/store` | `StorePage` | Tìm kiếm, lọc, sắp xếp; trạng thái lọc nằm trên URL |
| `/store/:slug` | `BookDetailPage` | Mô tả, giá, tồn kho, thêm giỏ, sách cùng tâm trạng |
| `/checkout` | `CheckoutPage` | Thông tin nhận hàng, mã giảm giá, xác nhận |
| `/order/:id` | `OrderPage` | Xác nhận và xem lại đơn |
| `*` | `NotFoundPage` | Dùng cả khi slug hoặc mã đơn không tồn tại |

- **Navbar:** logo, `Cửa hàng`, `Giỏ hàng` kèm số lượng. Hiện trực tiếp ở mọi kích thước. Tự đổi màu theo nền sáng hoặc tối của phần bên dưới. Có liên kết bỏ qua tới nội dung chính.
- **Đổi trang:** về đầu trang, đưa focus vào `h1`, cập nhật title và description. Back/Forward khôi phục vị trí cuộn.
- **Cửa hàng:** tìm theo tên và tác giả, không phân biệt dấu, hoa thường và `đ`/`d`. Lọc theo thể loại, tâm trạng, còn hàng và giá (dưới 100.000đ, 100.000–150.000đ, trên 150.000đ). Sắp xếp theo tên hoặc giá. Không có kết quả thì nêu rõ và cho nút xóa bộ lọc.
- **Giỏ hàng (`CartDrawer`):** `<dialog>` trượt từ phải, toàn màn hình trên điện thoại. Tăng, giảm, xóa, tạm tính, nút sang `/checkout`. `Escape` đóng và trả focus về nút mở. Thay đổi giỏ được báo qua `aria-live`.
- **Đặt hàng:** họ tên, số điện thoại Việt Nam, địa chỉ, ghi chú. Lỗi hiện dưới từng ô. Giỏ trống thì dẫn về cửa hàng.

---

## 6. Dữ liệu và nghiệp vụ

### 6.1. Tính tiền
Mọi số tiền là số nguyên đồng, làm tròn xuống ở mỗi bước. Thứ tự: tổng tiền hàng → giảm giá thành viên (R1 luôn 0%) → một mã giảm giá. Kết quả không âm. Miễn phí giao hàng.

| Mã | Mức giảm | Điều kiện |
| :--- | :--- | :--- |
| `BOOK10` | 10% số tiền còn lại sau giảm giá thành viên, tối đa 50.000đ | Không có |
| `NEWMEMBER` | 30.000đ | Chưa có đơn nào trên trình duyệt này, tổng tiền hàng từ 150.000đ |

Mã không phân biệt hoa thường. Ví dụ dùng làm unit test:

| Tổng tiền hàng | Giảm thành viên | Mã | Giảm mã | Còn phải trả |
| ---: | ---: | :--- | ---: | ---: |
| 100.000 | 0% | Không | 0 | 100.000 |
| 160.000 | 0% | `NEWMEMBER` | 30.000 | 130.000 |
| 149.999 | 0% | `NEWMEMBER` | Từ chối | 149.999 |
| 600.000 | 0% | `BOOK10` | 50.000 | 550.000 |
| 200.000 | 10% | `BOOK10` | 18.000 | 162.000 |

### 6.2. Giỏ, tồn kho và đơn
- Số lượng mỗi sách từ 1 đến số còn lại trong kho.
- Khi xác nhận, đọc lại dữ liệu mới nhất từ `localStorage`, kiểm tra tồn kho và mã. Có thay đổi thì giữ giỏ và báo cho người dùng.
- Nếu hợp lệ: tạo đơn, trừ kho và xóa giỏ trong một lần ghi. Bấm xác nhận nhiều lần chỉ tạo một đơn.
- Đơn lưu mã đơn, thời gian, thông tin nhận hàng, bản sao tên sách, đơn giá, số lượng, mã và mức giảm. Không có trường hạng hay điểm trong R1.

### 6.3. Lưu trữ
- Toàn bộ trạng thái mua hàng (giỏ, tồn kho, đơn) nằm trong một khóa `bookworld:shop:v1`, để ghi cùng lúc. Danh mục sách không lưu, luôn đọc từ `data/books.ts`.
- JSON hỏng hoặc sai phiên bản thì dùng dữ liệu ban đầu và thông báo. Không ghi được `localStorage` thì trang vẫn chạy và báo dữ liệu sẽ không được lưu.
- **Nhiều tab:** lắng nghe sự kiện `storage` để cập nhật giỏ và tồn kho. Mọi thao tác ghi đều đọc lại dữ liệu trước khi sửa. Giới hạn chấp nhận: hai tab ghi đúng cùng lúc vẫn có thể đè nhau; backend sẽ giải quyết.
- **Đặt lại dữ liệu demo:** nút ở footer, có hộp xác nhận nói rõ giỏ và đơn sẽ mất. Chỉ xóa khóa bắt đầu bằng `bookworld:`, rồi khôi phục tồn kho ban đầu. Thông báo hết hàng có nhắc tới nút này.

### 6.4. Ranh giới mã
- `services/` là các hàm `async` đơn giản, giao diện chỉ gọi qua đó. Không viết interface, adapter hay kiểu request/response cho API chưa tồn tại. Khi có backend Spring Boot thì sửa bên trong các hàm này.
- Hàm tính tiền, tồn kho và tìm kiếm là hàm thuần, có unit test.

### 6.5. Cấu trúc thư mục
```text
.github/workflows/ci-cd.yml
docker/nginx.conf                  # Giai đoạn 5
Dockerfile, .dockerignore          # Giai đoạn 5
docker-compose.yml                 # Giai đoạn 5
scripts/deploy.ps1                 # Giai đoạn 5
e2e/
src/
├── main.tsx                       # Router, xử lý vite:preloadError
├── index.css                      # Tailwind, token, .bw-fold, dòng kẻ, focus
├── types.ts
├── data/books.ts                  # 16 sách và 4 tâm trạng
├── services/
│   ├── storage.ts                 # Đọc, ghi, đặt lại, nghe sự kiện storage
│   ├── books.ts                   # Tìm, lọc, sắp xếp
│   ├── pricing.ts                 # Tính tiền và mã giảm giá
│   ├── orders.ts                  # Kiểm tra và tạo đơn
│   └── *.test.ts
├── context/ShopContext.tsx
├── hooks/                         # useSmoothScroll, useHeaderTheme
├── components/
│   ├── layout/                    # RootLayout, DemoBanner, Navbar, CartDrawer, Footer
│   ├── home/                      # Mỗi phần trang chủ một file, gồm BookFlip
│   └── ui/                        # BookCover, BookCard, Highlight
└── pages/                         # Sáu trang ở Mục 5
```

---

## 7. Phát hành

### 7.1. Docker và Nginx
- **`Dockerfile`:** build bằng `node:26-alpine` (`npm ci`, `npm run build`), chạy bằng `nginx:stable-alpine`. `HEALTHCHECK` dùng `wget -qO- http://127.0.0.1/healthz`.
- **`docker/nginx.conf`:**
  - `/healthz` trả `200`.
  - Route của ứng dụng rơi về `/index.html` với `Cache-Control: no-cache`.
  - `/assets/` dùng `Cache-Control: public, max-age=31536000, immutable`; file không tồn tại trả `404`, không trả `index.html`.
  - Bật gzip. Gửi `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Robots-Tag: noindex`.
  - `location` nào có `add_header` riêng sẽ **mất** header khai báo ở `server` (đã thử thực tế). Gom header bảo mật vào một file và `include` trong từng `location`.
- **`.dockerignore`:** `node_modules`, `dist`, `.git`, `docs`, `e2e`, `.env*`, `tunnel.env`.
- **`docker-compose.yml`:**
  - `name: bookworld`, network riêng, không có `build`.
  - `bookworld-web`: `image: ${IMAGE_NAME}:${IMAGE_TAG}`, cổng `127.0.0.1:${APP_PORT:-18090}:80`, `restart: unless-stopped`.
  - `bookworld-tunnel`: `cloudflare/cloudflared`, profile `public`, đọc token từ `env_file` với `path: tunnel.env`, `required: false`. Không đặt `HEALTHCHECK` kiểu `wget`/`sh` vì image này không có shell.
  - Thử ở local: `docker build -t bookworld:local .`, rồi chạy với `IMAGE_NAME=bookworld`, `IMAGE_TAG=local`.

### 7.2. GitHub Actions
- **Job `ci`** (pull request và push vào `main`): `npm ci` → lint → unit test → build → Playwright với Chromium trên bản build. Unit test bật từ Giai đoạn 2, Playwright từ Giai đoạn 3, khi đã có file test.
- **Job `publish`** (thêm ở Giai đoạn 5): chỉ chạy khi push vào `main` và `ci` pass, quyền `packages: write`, có `concurrency`. Bỏ qua commit chỉ sửa `docs/`.
- `docker/metadata-action` phải khai báo rõ `type=sha,format=long,prefix=` và `type=raw,value=latest`. Mặc định của action là `sha-` cộng mã ngắn, không khớp với SHA mà script deploy tìm.
- GitHub không kết nối vào máy này: không SSH, không mở cổng, không self-hosted runner, không secret deploy.
- Từ khi có `publish`, push vào `main` là phát hành. Việc mới làm trên nhánh riêng, chỉ merge khi người dùng duyệt.

### 7.3. Deploy trên máy này
Thư mục `E:\BookWorld\deploy`, git và Docker đều bỏ qua:

| File | Nội dung |
| :--- | :--- |
| `docker-compose.yml`, `deploy.ps1` | Chép từ repo, chép lại khi thay đổi |
| `.env` | `IMAGE_NAME`, `IMAGE_TAG`, `APP_PORT`, `COMPOSE_PROFILES=public`. Script được phép sửa |
| `tunnel.env` | Chỉ có `TUNNEL_TOKEN`. Người dùng tự điền; script không đọc, không ghi, không in ra |
| `failed.txt` | SHA của bản lỗi gần nhất |
| `PAUSE` | Có file này thì script không làm gì |
| `deploy.log` | Thời gian, SHA, kết quả; giữ 500 dòng gần nhất |

`deploy.ps1` chạy bằng Task Scheduler mỗi 5 phút khi người dùng đã đăng nhập, không chạy chồng nhau, và chạy tay được:

1. Thoát êm nếu có file `PAUSE` hoặc `docker info` lỗi.
2. Pull `latest`, đọc SHA từ label `org.opencontainers.image.revision`. Thoát nếu trùng bản đang chạy hoặc trùng `failed.txt`.
3. Pull image theo tag SHA. Pull lỗi thì ghi log và dừng, **không sửa `.env`**.
4. Ghi tag mới vào `.env`: ghi file tạm dạng ASCII rồi thay thế, để không bao giờ có `.env` dở dang. Compose không đọc được `.env` dạng UTF-16 (đã thử thực tế).
5. Chạy `docker compose up -d --wait --wait-timeout 60`. Kiểm tra `http://127.0.0.1:18090/healthz` trả `200` và trang chủ có `id="root"`.
6. Nếu bước 5 lỗi: trả tag cũ vào `.env`, chạy lại `up`, ghi SHA vào `failed.txt`. Lần đầu không có bản cũ thì chỉ báo lỗi.
7. Nếu thành công: chỉ xóa image của BookWorld, giữ 3 bản gần nhất.

**Lùi về bản cũ bằng tay:** tạo file `PAUSE`, sửa `IMAGE_TAG` trong `.env`, chạy `docker compose up -d --wait`. Xóa `PAUSE` khi muốn tự cập nhật lại. Không có `PAUSE`, script sẽ kéo bản mới nhất sau tối đa 5 phút.

**Tab đang mở khi có bản mới:** file JS theo route của bản cũ đã bị xóa, nên chuyển trang có thể lỗi. Bắt sự kiện `vite:preloadError` và tải lại trang một lần, dùng cờ trong `sessionStorage` để không lặp vô hạn.

**Tách khỏi TechCommerce:** không sửa, dừng hoặc xóa container, tunnel, DNS và image của TechCommerce. Không dùng cổng `18080`, `18081`. Không chạy `docker image prune` hay `docker system prune`.

**Giới hạn:** website ngừng khi máy tắt, ngủ, mất mạng hoặc Docker Desktop chưa chạy.

### 7.4. Việc người dùng phải tự làm
- Làm cho `techcommerce.id.vn` phân giải được và do Cloudflare quản lý. Ngày 27/12/2026 domain còn báo `Non-existent domain`.
- Tạo tunnel riêng và hostname `techcommerce.id.vn`, trỏ tới `http://bookworld-web:80`; điền token vào `tunnel.env`. (Đã tạo `bookworld-tunnel` và lưu `E:\BookWorld\deploy\tunnel.env`).
- Nếu image để private: tự chạy `docker login ghcr.io` bằng token chỉ có quyền `read:packages`.

---

## 8. Lộ trình

**Cổng chung:** lint, build và mọi test đã có đều pass; mở trình duyệt kiểm tra, không có lỗi console; commit; báo cáo ngắn, nêu cả phần chưa kiểm tra.

### Giai đoạn 0: Nền
- Thêm `.env*` và `tunnel.env` vào `.gitignore`. Chạy `git init`, nhánh `main`, commit trạng thái gốc.
- Hỏi tên repo và chế độ public/private trước khi tạo hoặc push. Chưa có câu trả lời thì làm tiếp ở local.
- Cài `react-router-dom`, `vitest`. Bật `tailwindcss()` trong `vite.config.ts`, giữ cấu hình `devtools`.
- Xóa CSS, ảnh và icon mẫu. Cập nhật `index.html`: `lang="vi"`, title, description, `noindex`, font có `preconnect` và `display=swap`.
- Tạo job `ci` với lint và build.
- **Đạt khi:** trang thử hiển thị đúng ba font; `Be Vietnam Pro` và `Playfair Display` hiện đúng chuỗi `Ậ Ễ Ộ ữ ợ đ`.

### Giai đoạn 1: Thử Hero
- Khai báo token ở Mục 3. Làm Navbar, nhãn demo, Hero, "Lật trang" và cuộn mượt.
- Chưa viết logic mua hàng. `/store` tạm là trang trống ở local.
- **Đạt khi:** đúng Mục 3.4 và 3.5; bản tĩnh đẹp ở `390px` và khi giảm chuyển động; dùng được bằng bàn phím; không tràn ngang.
- **ĐIỂM DỪNG 1:** người dùng duyệt Hero trên trình duyệt và quyết định giữ "Lật trang" hay dùng bản tĩnh.

### Giai đoạn 2: Dữ liệu và logic
- Viết `types.ts`, `data/books.ts` với đủ mô tả, `services/`, `ShopContext`, `BookCover`.
- **Đạt khi:** unit test bao phủ bảng ở Mục 6.1, mã sai, giới hạn tồn kho, bấm đặt hàng hai lần, dữ liệu hỏng, dữ liệu đổi từ tab khác, đặt lại dữ liệu và tìm không dấu.

### Giai đoạn 3: Mua hàng
- Làm cửa hàng, chi tiết sách, giỏ hàng, đặt hàng, xem đơn, trang 404, footer có nút đặt lại dữ liệu.
- Cài Playwright, thêm vào CI. Các ca kiểm thử:
  1. Tìm sách → chi tiết → giỏ → áp mã → đặt hàng → tải lại đơn.
  2. Sách hết hàng và vượt tồn kho.
  3. Mã sai và mã không đủ điều kiện.
  4. Back/Forward giữ bộ lọc và vị trí cuộn.
  5. Hai tab cùng giỏ hàng.
  6. Đặt lại dữ liệu demo.
- **Đạt khi:** mọi ca pass; nút ở Hero dẫn đúng tới cửa hàng; đi hết luồng chỉ bằng bàn phím.

### Giai đoạn 4: Hoàn thiện trang chủ
- Làm các phần 2–6 theo đúng thứ tự ở Mục 4.4.
- **Đạt khi:** đi từ Tuyển chọn tới chi tiết và giỏ hàng được, cả khi tắt hiệu ứng; không tràn ngang ở `390px`; đổi trang nhiều lần không còn ScrollTrigger cũ.
- **ĐIỂM DỪNG 2:** người dùng duyệt toàn bộ R1.

### Giai đoạn 5: Kiểm tra và phát hành
- Kiểm tra ở `1440px`, `768px`, `390px`: bố cục, tương phản, bàn phím, giảm chuyển động, console.
- Lighthouse mobile trên bản build, trang chủ và trang chi tiết, lấy trung vị 3 lần: LCP ≤ 2,5 giây, CLS ≤ 0,1, Accessibility ≥ 95. JavaScript tải lần đầu ở trang chủ ≤ 200 kB gzip.
- Viết file Docker, Nginx và `deploy.ps1`. Kiểm tra header ở `/`, `/store` và `/assets/`, tải lại trực tiếp `/store/:slug`, và file asset không tồn tại trả `404`.
- Thử `deploy.ps1` ở local, chưa mở tunnel. Dùng một registry tạm trên máy (container `registry`, cổng chỉ mở ở `127.0.0.1`) thay cho GHCR, xong thì xóa đúng container đó:
  1. Bản tốt.
  2. Tag không tồn tại: `.env` không đổi, bản cũ vẫn chạy.
  3. Image có `/healthz` lỗi: tự quay về bản cũ.
  4. Chạy lại sau bản lỗi: không thử lại.
  5. Có file `PAUSE`: không làm gì.
- Khi Mục 7.4 đã xong và người dùng cho phép: thêm job `publish`, tạo tác vụ trong Task Scheduler, mở tunnel. Thiếu một mục thì dừng ở bản chạy local.
- **Đạt khi:** trang chạy qua HTTPS, có nhãn demo và `noindex`; tải lại route con không lỗi; các container `techcommerce-prod-*` vẫn chạy bình thường. Ghi hướng dẫn vận hành vào `README.md`.

---

## 9. Prompt bắt đầu

```text
Đọc docs/BOOKWORLD_OPUS_PLAN.v1.md. Kiểm tra dự án còn khớp Mục 2 không.
Làm Giai đoạn 0 và 1, chỉ trong phạm vi R1. Không mở file đặc tả R2/R3.
Hỏi tôi trước khi tạo repo GitHub hoặc push.
Qua cổng chung ở Mục 8 sau mỗi giai đoạn, báo cáo ngắn gồm cả phần chưa kiểm tra.
Xong Giai đoạn 1 thì DỪNG để tôi duyệt Hero trên trình duyệt.
```
