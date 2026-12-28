# BookWorld: Lộ trình bán sách thật (tạm gác)

> Tài liệu này được tách ra từ Phụ lục A của [BOOKWORLD_PLAN.md](BOOKWORLD_PLAN.md) để giữ plan đồ án gọn và tập trung. Chỉ dùng khi muốn chuyển BookWorld sang bán sách thật. Hiện đang vướng ở chỗ chưa có nguồn sách có hóa đơn.
>
> Phần pháp lý tổng hợp từ văn bản luật và bài phân tích tại ngày 28/12/2026, **không thay cho tư vấn của luật sư hay cơ quan thuế**. Điểm chưa chắc nằm ở Mục 3.5.

**Đồ án làm trước được gì:** sau giai đoạn D4 trong [BOOKWORLD_PLAN.md](BOOKWORLD_PLAN.md), các việc sau ở Mục 4 và Mục 6 đã xong hoặc gần xong: danh mục trong cơ sở dữ liệu, trạng thái và hủy đơn, giữ đơn khi xóa tài khoản, cộng điểm khi đã giao, bảng mã giảm giá, trang quản trị. Khi quay lại bán thật, đối chiếu lại với code. Tài liệu này đặt tên trạng thái và bảng khác phần đồ án (`pending_payment` so với `pending`, `staff` so với `admin_users`); lấy Mục 3.1 của `BOOKWORLD_PLAN.md` làm gốc rồi thêm `returned` và `refund_due`. Riêng thông tin người nhận: bán thật có thể phải giữ chứng từ, nên phải xem lại cách ẩn danh ở Mục 3.5 của plan đồ án.

**Chiết khấu cần đạt,** với sách 100.000đ bán đúng giá bìa và 19.000đ chi phí khác (số giả định): 20% lãi 1.000đ; 30% lãi 11.000đ; 35% lãi 16.000đ; 40% lãi 21.000đ. Dưới 30% thì chưa nên làm.

## 1. Kết quả cần đạt

Khách mua sách in thật, trả bằng tiền mặt khi nhận hàng (COD) hoặc chuyển khoản QR, nhận hàng tại nhà, theo dõi được đơn và đổi trả được. Bạn quản lý sách, kho và đơn trên một trang quản trị, không phải sửa code.

**Có trong lần mở bán đầu:** sách in; COD và QR chuyển khoản; một hãng vận chuyển; giao trong nước; một người quản trị.

**Để sau:** thẻ quốc tế và ví điện tử, gói thành viên trả phí, bán ebook, nhiều kho, nhiều người bán, app điện thoại, câu lạc bộ dùng chung.

## 2. Việc bạn phải quyết trước

| # | Câu hỏi | Mặc định | Vì sao |
| :-- | :--- | :--- | :--- |
| 1 | Bán dưới tên ai? | Hộ kinh doanh | Thủ tục và sổ sách nhẹ hơn công ty, hợp với giai đoạn thử |
| 2 | Sách lấy từ đâu? | Nhập từ nhà xuất bản hoặc nhà phát hành, có hóa đơn | Luật cấm bán sách không có chứng từ nguồn gốc |
| 3 | Mở bán bao nhiêu đầu sách? | 20–50 | Đủ để có đơn, vẫn tự đóng gói được |
| 4 | Thanh toán gì? | COD và QR chuyển khoản | Tiền QR về thẳng tài khoản của bạn, không cần hợp đồng cổng thẻ |
| 5 | Ai giao hàng? | GHN, tạo vận đơn bằng tay lúc đầu | Có API để tự động hóa sau |
| 6 | Gói Silver, Gold, Platinum? | Tắt trước khi mở bán | Hiện ai cũng tự lên Platinum miễn phí và được giảm 15% |
| 7 | Ebook? | Gỡ khỏi trang bán hàng | Có rủi ro pháp lý, xem Mục 3.3 |
| 8 | Giữ bản demo? | Có, ở một địa chỉ khác | Dùng để thử tính năng trước khi đưa ra bản bán thật |

**Câu quan trọng nhất là số 2.** Chưa có nguồn sách thì chưa nên làm phần sau Giai đoạn 1.

## 3. Pháp lý và thuế

### 3.1. Phải xong trước khi nhận đơn thật

| Việc | Nơi làm | Ghi chú |
| :--- | :--- | :--- |
| Đăng ký hộ kinh doanh, ngành bán lẻ sách | Cơ quan đăng ký kinh doanh địa phương | Lấy mã số thuế của hộ |
| Thủ tục phát hành sách | Xem ngay dưới bảng | Phụ thuộc ngày mở bán |
| Thông báo website bán hàng | Cổng Dịch vụ công quốc gia; UBND cấp tỉnh xác nhận | Phải làm **trước khi vận hành**. Các nguồn ghi 3 ngày làm việc khi hồ sơ đủ |
| Báo tài khoản ngân hàng kinh doanh cho cơ quan thuế | Cơ quan thuế | Một nguồn ghi mẫu 01/BK-STK; cần hỏi lại |
| Tên miền đứng tên người bán | Nhà đăng ký tên miền | Kiểm tra `techcommerce.id.vn` đang đứng tên ai |

**Thủ tục phát hành sách sắp đổi.** Từ **01/03/2027**, Luật 17/2026/QH16 cho hộ kinh doanh *thông báo* với UBND cấp xã trước khi hoạt động (Điều 36). Mở bán trước ngày đó thì phải theo thủ tục *đăng ký* của luật cũ. Người đứng đầu phải thường trú tại Việt Nam và có địa điểm kinh doanh hợp pháp.

Khuyên: chuẩn bị ngay, nhắm mở bán **sau 01/03/2027** để chỉ làm thủ tục mới. Muốn bán sớm hơn thì hỏi cơ quan quản lý xuất bản của tỉnh trước.

Các nguồn cho biết vận hành website có đặt hàng mà chưa thông báo có thể bị phạt 10–20 triệu đồng với cá nhân. Con số này chỉ có một nguồn thứ cấp.

### 3.2. Nội dung bắt buộc trên website

Theo Nghị định 248/2026/NĐ-CP, Điều 4–14, phải hiện hoặc có đường dẫn từ trang chủ:

- Tên, địa chỉ, mã số thuế của người bán (Điều 4).
- Chính sách dữ liệu cá nhân (Điều 5).
- Quyền và nghĩa vụ hai bên (Điều 6).
- Cách khiếu nại: ít nhất một kênh online, các bước, thời hạn trả lời (Điều 7).
- Giá đã gồm thuế và phí giao hàng hay chưa (Điều 8).
- Giới hạn bán, nếu có (Điều 9).
- Cách thanh toán và hoàn tiền (Điều 10).
- Tiêu chí xếp hạng sách, nếu trang tự xếp hạng (Điều 11).
- Đơn vị giao, thời gian, khu vực, cho kiểm hàng hay không (Điều 13).
- Đổi trả: hàng nào, bao lâu, ai trả phí (Điều 14).

### 3.3. Ebook và bài tự viết

Trang hiện có bốn ebook, trong đó ba cuốn khóa theo gói. Luật sửa đổi yêu cầu bên phát hành ebook có tên miền `.vn`, thông báo với Bộ Văn hóa, Thể thao và Du lịch, và chứng minh nguồn gốc. Luật cũng cấm đăng sản phẩm có tính chất xuất bản phẩm trên mạng "dưới dạng sách" nếu không qua xuất bản hợp pháp (Điều 10). Văn bản không nói riêng về tác phẩm hết thời hạn bảo hộ.

**Mặc định an toàn:** gỡ Ebook và Nghe sách khỏi trang bán hàng, giữ ở bản demo, hỏi ý kiến chuyên môn trước khi thu tiền.

### 3.4. Thuế

- Hộ kinh doanh có doanh thu từ **1 tỷ đồng/năm trở xuống** không phải nộp thuế GTGT và TNCN, áp dụng từ 01/01/2026 (Nghị định 141/2026). Doanh thu mọi kênh được cộng gộp.
- Vẫn phải thông báo doanh thu và ghi sổ.
- Trên 1 tỷ: các nguồn ghi 1% GTGT và 0,5% TNCN cho bán lẻ hàng hóa, và bắt buộc hóa đơn điện tử.
- Trang quản trị phải xuất được doanh thu theo ngày, đã trừ đơn hủy và đơn trả, và cảnh báo khi gần 1 tỷ.

### 3.5. Chưa xác minh, phải hỏi

1. Sách văn học tính GTGT theo mức nào khi hộ nộp thuế theo doanh thu.
2. Thời hạn trả hàng và hoàn tiền theo Luật Bảo vệ quyền lợi người tiêu dùng 2023, Điều 37–38.
3. Lưu dữ liệu khách ở Supabase Seoul có phải làm hồ sơ chuyển dữ liệu ra nước ngoài không. Hộ kinh doanh được miễn vài nghĩa vụ của Luật 91/2025, nhưng chưa xác nhận được phần này.
4. Mức phạt áp dụng sau 01/07/2026.
5. Phải giữ chứng từ đơn hàng bao lâu.

## 4. Những gì hiện chưa dùng để bán thật được

Đã đối chiếu với code ngày 28/12/2026.

| Mức | Vấn đề | Hậu quả nếu mở bán ngay |
| :--- | :--- | :--- |
| **Chặn** | `change_tier` cho mọi người lên Platinum với giá 0đ | Ai cũng được giảm 15% |
| **Chặn** | 8 trong 16 cuốn là sách không có thật | Bán hàng không tồn tại |
| **Chặn** | Xóa tài khoản là xóa luôn đơn hàng | Mất chứng từ bán hàng |
| **Chặn** | Đơn không có trạng thái, không hủy được, không trả kho | Không xử lý được đơn |
| **Chặn** | Không có trang quản trị, không có email xác nhận | Không biết có đơn mới |
| **Chặn** | Website chạy trên máy tính cá nhân | Tắt máy hoặc mất mạng là ngừng bán |
| **Chặn** | Gói Supabase miễn phí không có sao lưu | Mất dữ liệu là mất hẳn |
| Cao | `NEWMEMBER` xét theo tài khoản, mà mỗi phiên khách là một tài khoản mới | Dùng mã không giới hạn |
| Cao | Giảm giá cộng dồn tới khoảng 39% (gói 15%, mã 10%, điểm 20%) | Có thể bán lỗ |
| Cao | Đặt đơn là trừ kho ngay, không có giới hạn hay chặn bot | Một người có thể khóa hết kho |
| Cao | Điểm được cộng ngay lúc đặt | Đặt rồi hủy vẫn có điểm |
| Cao | Khách không có tài khoản chỉ xem được đơn trên trình duyệt đã đặt | Mất dấu đơn |
| Vừa | Giá và tên sách nằm ở hai nơi: code và cơ sở dữ liệu | Sửa một nơi là lệch giá |
| Vừa | Địa chỉ là một ô chữ; sách không có cân nặng | Không tính được phí giao |

## 5. Kiến trúc

Giữ React và Supabase. Không thêm Spring Boot, vì Supabase đã lo đăng nhập, dữ liệu và quyền; thêm backend riêng là thêm một thứ phải vận hành.

| Phần | Hiện tại | Khi bán thật |
| :--- | :--- | :--- |
| Website | Docker trên máy này | Hosting tĩnh, ưu tiên Cloudflare Pages vì tên miền đã ở Cloudflare |
| Cơ sở dữ liệu | Supabase miễn phí | Supabase Pro, **project mới** cho bán thật |
| Bản demo | Chính là website | Project Supabase hiện tại, địa chỉ khác |
| Xử lý ngầm | Không có | Supabase Edge Functions: nhận báo thanh toán, gửi email, gọi hãng giao |
| Ảnh sách | Bìa vẽ bằng code | Supabase Storage, ảnh thật do nhà phát hành cho phép dùng |
| Email | Gmail | Dịch vụ gửi thư riêng, tên miền đã xác thực SPF, DKIM, DMARC |
| Báo lỗi | Không có | Theo dõi website và lỗi, báo về email của bạn |

**Nguyên tắc tiền bạc:** giá, phí giao, giảm giá, kho và trạng thái đơn chỉ do cơ sở dữ liệu quyết định. Trình duyệt chỉ gửi lựa chọn của khách.

### 5.1. Trạng thái đơn

| Trạng thái | Nghĩa | Đi tiếp được tới |
| :--- | :--- | :--- |
| `pending_payment` | Chờ chuyển khoản, giữ hàng 30 phút | `confirmed`, `cancelled` |
| `awaiting_confirm` | Đơn COD chờ bạn xác nhận | `confirmed`, `cancelled` |
| `confirmed` | Đang đóng gói | `shipping`, `cancelled` |
| `shipping` | Đã giao cho hãng | `delivered`, `returned` |
| `delivered` | Khách đã nhận | `returned` |
| `cancelled` | Hủy, hàng về kho | Kết thúc |
| `returned` | Hàng quay về | Kết thúc |

Trạng thái tiền tách riêng: `unpaid`, `paid`, `refund_due`, `refunded`. Mọi lần đổi đều ghi ai đổi và lúc nào.

- Hủy: trả hàng về kho đúng một lần.
- Hàng trả về: bạn kiểm rồi mới nhập kho.
- Điểm: chỉ cộng khi `delivered`; đơn trả thì trừ lại.
- Tiền tới sau khi đơn đã hủy: chuyển thành `refund_due` và báo bạn, không tự mở lại đơn.

### 5.2. Thay đổi dữ liệu

| Bảng | Thay đổi |
| :--- | :--- |
| `books` | Thêm tác giả, mô tả, ISBN, nhà xuất bản, năm, số trang, cân nặng, giá bìa, giá bán, ảnh, đang bán hay ẩn. Đây là nguồn duy nhất, bỏ `src/data/books.ts` |
| `stock_moves` | Mới. Mỗi lần nhập, bán, hủy, trả, chỉnh tay là một dòng |
| `purchase_docs` | Mới, chỉ quản trị xem. Hóa đơn nhập và giá nhập |
| `orders` | Thêm trạng thái, tiền, phí giao, cách trả, email, mã vận đơn. Xóa tài khoản không xóa đơn mà gỡ liên kết với tài khoản |
| `order_events` | Mới. Lịch sử đổi trạng thái |
| `payments` | Mới. Mã giao dịch ngân hàng là duy nhất để không ghi nhận hai lần |
| `promo_codes` | Mới. Mã, mức giảm, hạn dùng, số lượt. Thay cho mã viết cứng trong hàm SQL |
| `staff` | Mới. Ai là quản trị, chỉ sửa được từ Supabase |
| `email_outbox` | Mới. Thư chờ gửi, gửi lỗi thì thử lại |

## 6. Các giai đoạn

Mỗi giai đoạn làm trên nhánh riêng, test xong thì dừng để bạn duyệt.

### Giai đoạn 0: Giấy tờ và nguồn hàng (bạn làm)

- [ ] Chốt bảng quyết định ở Mục 2.
- [ ] Có ít nhất một nguồn sách, biết mức chiết khấu và điều kiện trả hàng.
- [ ] Đăng ký hộ kinh doanh; mở tài khoản ngân hàng riêng cho việc bán.
- [ ] Hỏi năm điểm ở Mục 3.5.
- [ ] Chốt thời hạn đổi trả, khu vực giao, giờ trả lời khách.
- [ ] Tính lãi thử một đơn theo Mục 8.

**Xong khi:** có nguồn hàng hợp pháp và một đơn mẫu tính ra có lãi.

### Giai đoạn 1: Nền an toàn

- Tạo project Supabase mới, gói Pro. Project cũ thành bản demo.
- Chuyển website sang hosting tĩnh, giữ header bảo mật và cách phát hành qua GitHub.
- Tắt đổi gói, tắt cộng dồn giảm giá, tách đơn hàng khỏi việc xóa tài khoản.
- Tự động sao lưu, kèm một lần **khôi phục thử thật**.
- Theo dõi website và báo lỗi. Bật xác thực hai lớp cho GitHub, Supabase, Cloudflare, ngân hàng và email.

**Xong khi:** tắt máy này website vẫn chạy; khôi phục được dữ liệu từ bản sao lưu; không tài khoản nào tự lấy được giá Platinum.

### Giai đoạn 2: Sách thật và trang quản trị

- Chuyển danh mục vào cơ sở dữ liệu. Xóa 8 cuốn không có thật khỏi bản bán.
- Trang `/admin`: thêm, sửa, ẩn sách; tải ảnh; nhập kho kèm chứng từ; xem lịch sử kho.
- Quản trị phải đăng nhập hai lớp. Quyền kiểm tra ở cơ sở dữ liệu, không chỉ ẩn nút.
- Trang sách có dữ liệu cho Google: tên, giá, còn hàng, ISBN, sơ đồ trang.
- Sửa lại các tính năng đang đọc danh mục từ code: Trợ lý tìm sách, Sổ đọc, trang chủ.

**Xong khi:** bạn tự thêm một cuốn từ điện thoại và thấy nó trên cửa hàng; tài khoản thường gọi thẳng API quản trị thì bị từ chối.

### Giai đoạn 3: Đặt hàng thật với COD

- Địa chỉ chọn theo tỉnh và xã, lấy từ danh mục của hãng giao. Số điện thoại và email bắt buộc.
- Phí giao: bảng giá đơn giản do bạn đặt, tính trong cơ sở dữ liệu.
- Đủ trạng thái đơn, hủy, trả hàng, ghi lịch sử như Mục 5.1.
- Trang tra đơn cho khách không có tài khoản: mã đơn và số điện thoại, giới hạn số lần thử.
- Email khi đặt, xác nhận, giao, hủy. Email và báo ngay cho bạn khi có đơn mới.
- Quản trị đơn: lọc, đổi trạng thái, in phiếu gửi, ghi chú, xuất CSV.
- Chống phá: chặn bot, giới hạn số cuốn và số đơn COD đang mở theo số điện thoại.
- Viết các trang bắt buộc ở Mục 3.2. Thay mọi câu "minh họa", nhất là câu "Đừng nhập thông tin cá nhân thật".

**Xong khi:** một đơn đi hết vòng từ đặt tới nhận; hủy hai lần chỉ trả kho một lần; hai người mua cuốn cuối thì chỉ một người được.

### Giai đoạn 4: QR chuyển khoản

- Mỗi đơn một mã QR có sẵn số tiền và nội dung. Trang tự báo khi tiền vào.
- Edge Function nhận thông báo: kiểm tra chữ ký, đối chiếu mã đơn và số tiền, bỏ qua thông báo trùng.
- Xử lý thiếu tiền, thừa tiền, sai nội dung, tiền tới muộn: đưa vào danh sách bạn xử lý tay.
- Hoàn tiền do bạn chuyển từ app ngân hàng rồi đánh dấu trong quản trị. Website không bao giờ tự chuyển tiền đi.
- Đối soát mỗi ngày: tổng tiền ngân hàng khớp tổng đơn đã trả.

| Dịch vụ | Trang chính thức ghi ngày 28/12/2026 |
| :--- | :--- |
| SePay | 0đ/tháng cho 50 giao dịch; gói Startup từ 120.000đ/tháng; hai gói này có webhook. Gói Shop không có API nên không dùng được |
| payOS | Có gói miễn phí cho cá nhân và hộ kinh doanh; mỗi đơn một liên kết riêng; webhook có chữ ký HMAC-SHA256. Không tìm thấy bảng giá đầy đủ |

**Khuyên payOS,** vì mỗi đơn có liên kết riêng nên ít nhầm hơn. Hỏi giá và hạn mức trước khi ký. SePay là phương án dự phòng.

**Xong khi:** chuyển khoản thật số tiền nhỏ thì đơn tự xác nhận; gửi lại cùng thông báo không ghi nhận lần hai; thông báo giả bị từ chối.

### Giai đoạn 5: Bán thử kín

- 10–20 đơn thật từ người quen, trả tiền thật, giao thật, có ít nhất một đơn hủy, một đơn trả và một đơn giao không thành.
- Thử trên iPhone Safari, Android Chrome và Firefox.
- Rà bảo mật: quyền từng bảng, API quản trị, webhook, khóa bí mật.
- Hoàn tất thông báo website và phát hành sách; gắn dấu xác nhận nếu được cấp.

**Xong khi:** mọi đơn khớp tiền và kho; có giấy xác nhận; không còn lỗi mức Chặn hoặc Cao.

### Giai đoạn 6: Mở bán

- Mở với số đầu sách đã chọn. Theo dõi hằng ngày trong hai tuần đầu.
- Có nút **tạm ngừng nhận đơn** trong quản trị.
- Chỉ quảng cáo sau khi 50 đơn đầu ổn.

### Giai đoạn 7: Khi đã có đơn đều

Làm theo nhu cầu thật, theo thứ tự khuyên:

1. Nối API của GHN: tính phí, tạo vận đơn, tự cập nhật trạng thái. Đáng làm khi tạo tay trên khoảng 10 đơn mỗi ngày.
2. Hóa đơn điện tử, khi doanh thu gần 1 tỷ.
3. Đánh giá sách từ người đã mua, có duyệt.
4. Gói thành viên thu tiền thật, chỉ khi số liệu cho thấy có người mua lại.
5. Ebook, khi đã rõ pháp lý.

## 7. Kiểm tra bắt buộc

| Nhóm | Phải có test |
| :--- | :--- |
| Tiền | Trình duyệt gửi giá giả; giảm giá vượt trần; phí giao; làm tròn |
| Kho | Hai người mua cuốn cuối; hủy hai lần; đơn hết 30 phút đúng lúc tiền vào |
| Thanh toán | Thông báo trùng, giả, sai số tiền, tới muộn, tới trước khi đơn lưu xong |
| Quyền | Khách đọc đơn người khác; người thường gọi hàm quản trị; dò mã đơn |
| Xóa tài khoản | Đơn vẫn còn, tài khoản mất, dữ liệu cá nhân không cần giữ được xóa |
| Sự cố | Supabase ngừng, email lỗi, hãng giao lỗi: đơn không mất, khách thấy hướng dẫn |

Test không được chạy trên dữ liệu bán thật.

## 8. Chi phí và lãi

### Chi phí cố định

| Khoản | Mức | Trạng thái |
| :--- | :--- | :--- |
| Supabase Pro | 25 USD/tháng | Theo trang giá |
| Cổng QR | 0đ lúc đầu | SePay miễn phí 50 giao dịch; payOS cần hỏi |
| Hosting website | Dự kiến 0đ | Cần kiểm tra điều khoản gói miễn phí |
| Gửi email | Dự kiến 0đ lúc đầu | Chưa chọn dịch vụ |
| Tên miền | Phí gia hạn hằng năm | Đã có |
| Tư vấn pháp lý, thuế | Tùy nơi | Nên có một buổi trước khi mở bán |

### Tính lãi một đơn

`Lãi = tiền khách trả cho sách − giá nhập − phần phí giao bạn chịu − đóng gói − phí thanh toán − dự phòng hàng hoàn`

**Ví dụ với số giả định:** sách bán 100.000đ, nhập 65.000đ, đóng gói 4.000đ, bù phí giao 10.000đ, dự phòng hoàn 5.000đ thì còn 16.000đ. Chỉ cần giảm 15% là còn 1.000đ. Vì vậy:

- Mỗi đơn chỉ dùng một loại giảm giá.
- Giảm tối đa 10% cho tới khi có số liệu thật.
- Đặt mức đơn tối thiểu để được giảm phí giao.

## 9. Rủi ro chính

| Rủi ro | Cách giảm |
| :--- | :--- |
| Khách COD không nhận hàng | Gọi xác nhận đơn đầu tiên; giới hạn đơn COD đang mở; ưu đãi nhỏ cho QR |
| Không cạnh tranh được giá với sàn lớn | Chọn ngách, ví dụ văn học Việt; dùng Trợ lý và tâm trạng làm điểm khác |
| Nhập phải sách lậu | Chỉ nhập nơi có hóa đơn; lưu chứng từ theo từng lần nhập |
| Lộ dữ liệu khách | Chỉ thu thứ cần để giao; hai lớp cho quản trị; không ghi thông tin khách vào log |
| Bạn là người duy nhất xử lý | Nút tạm ngừng nhận đơn; ghi rõ giờ làm việc |
| Hai người cùng sửa code | Mỗi việc một nhánh; không sửa thẳng trên `main` |

## 10. Thứ tự bắt đầu

1. **Bạn:** tìm nguồn sách và hỏi năm điểm ở Mục 3.5.
2. **Code làm ngay được:** phần code của Giai đoạn 1, gồm tắt đổi gói và giữ đơn khi xóa tài khoản. Chỉ cần trả tiền Supabase Pro khi sắp bán thử; việc đăng ký và thanh toán do bạn tự làm.
3. Có nguồn sách thì làm Giai đoạn 2 và 3.
4. Có tài khoản ngân hàng kinh doanh thì làm Giai đoạn 4.
5. Có đủ xác nhận mới sang Giai đoạn 5 và 6.

**Cho tới lúc đó, giữ nguyên nhãn "website minh họa" và không nhận tiền.**

## 11. Nguồn

- [Luật Thương mại điện tử 122/2025/QH15](https://luatvietnam.vn/thuong-mai/luat-thuong-mai-dien-tu-cua-quoc-hoi-so-122-2025-qh15-423356-d1.html) (đọc nguyên văn Điều 1–7)
- [Nghị định 248/2026/NĐ-CP](https://dulieuphapluat.vn/van-ban/thuong-mai-van-ban/nghi-dinh-2482026nd-cp-huong-dan-luat-thuong-mai-dien-tu-1389723.html) (đọc nguyên văn Điều 1–22; thủ tục ở Điều 23–24 lấy từ bản tóm tắt)
- [Thông báo website, hồ sơ và mức phạt](https://vutruso.com/website-ban-hang-co-phai-thong-bao-bo-cong-thuong/), [ai phải làm](https://digotech.vn/thong-bao-website-voi-bo-cong-thuong-ai-phai-lam/), [thủ tục](https://ltvlaw.com/tin-tuc/thong-bao-website-bo-cong-thuong)
- [Luật 17/2026/QH16 sửa Luật Xuất bản](https://luatnguyen.vn/van-ban-phap-luat/luat-so-17-2026-qh16-sua-doi-bo-sung-mot-so-dieu-cua-luat-xuat-ban-4356.html), [tóm tắt điểm mới](https://luatvietnam.vn/linh-vuc-khac/luat-xuat-ban-sua-doi-2026-8-diem-dang-chu-y-883-114416-article.html)
- Thuế hộ kinh doanh 2026: [TAF](https://taf.vn/thue-ho-kinh-doanh-2026.html), [Luật Dân Việt](https://luatdanviet.com.vn/thue-ho-kinh-doanh-2026/), [ACAC](https://acac.vn/chinh-sach-thue-ho-kinh-doanh-2026-nghi-dinh-141/)
- Dữ liệu cá nhân: [miễn trừ theo Nghị định 356/2025](https://cdlaf.vn/nghi-dinh-356-2025-nd-cp-doanh-nghiep-nao-duoc-mien-tru-thuc-hien-thu-tuc-ve-du-lieu-ca-nhan/)
- Dịch vụ: [payOS](https://payos.vn/thu-ho/), [chữ ký webhook payOS](https://payos.vn/docs/tich-hop-webhook/kiem-tra-du-lieu-voi-signature/), [giá SePay](https://sepay.vn/bang-gia.html), [GHN cho lập trình viên](https://developer.ghn.vn/), [giá Supabase](https://supabase.com/pricing)
