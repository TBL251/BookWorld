# Xây dựng website bán sách trực tuyến BookWorld

**Báo cáo đồ án môn Thương mại điện tử**

| | |
| :--- | :--- |
| Sinh viên thực hiện | *(điền họ tên, mã sinh viên, lớp)* |
| Giảng viên hướng dẫn | *(điền)* |
| Website | https://techcommerce.id.vn |
| Mã nguồn | https://github.com/TBL251/BookWorld |

## Tóm tắt

BookWorld là website bán sách trực tuyến, chỉ bán online và giao tận nơi. Người mua tìm sách theo tên, tác giả hoặc tâm trạng, đặt hàng, theo dõi từng bước giao và nhận điểm. Người quản trị duyệt đơn, quản lý sách, kho, mã giảm giá và flash sale ngay trên website. Thành viên có thêm ebook theo gói, sổ đọc, trợ lý tìm sách và câu lạc bộ.

Toàn bộ quy trình chạy thật trên dữ liệu thật trong cơ sở dữ liệu, riêng **thanh toán và giao hàng là mô phỏng**: website không thu tiền, không gửi hàng, và ghi rõ điều đó cho người dùng.

## 1. Mô hình kinh doanh

### 1.1. Bài toán

Người đọc thường không biết tên cuốn mình cần, chỉ biết mình đang muốn đọc để làm gì. Cửa hàng sách online thường sắp theo thể loại, nên người chưa có tên sách dễ bỏ cuộc. BookWorld cho tìm theo **tâm trạng** (chậm lại, ngẫm đời, cười cho nhẹ, bắt tay làm) bên cạnh tìm kiếm và thể loại thông thường.

### 1.2. Mô hình

| Yếu tố | BookWorld |
| :--- | :--- |
| Loại hình | B2C, một người bán, một kho |
| Kênh bán | Chỉ website |
| Khách hàng | Người đọc tiếng Việt, mua lẻ |
| Giá trị mang lại | Tìm sách theo tâm trạng; đọc thử ngay trên web; giá thành viên; biết đơn đang ở đâu |
| Nguồn thu (mô phỏng) | Bán sách; phí thành viên 30 ngày |
| Giữ chân khách | Điểm thưởng, voucher riêng theo gói, ebook theo gói, sổ đọc, câu lạc bộ, đánh giá của người đã mua |
| Chi phí vận hành | 0đ: máy cá nhân, gói miễn phí của Supabase, Cloudflare và GitHub. Tên miền là chi phí riêng |

### 1.3. Cái gì thật, cái gì mô phỏng

| Phần | Thật | Mô phỏng |
| :--- | :--- | :--- |
| Tài khoản | Đăng ký có mã OTP qua email, đăng nhập bằng mật khẩu hoặc Google | |
| Đơn hàng | Giữ kho, tính giá, lịch sử, hủy, phân quyền | |
| Thanh toán | | COD và QR; mã QR không quét được |
| Giao hàng | | Phí, ngày dự kiến, mã vận đơn, các mốc |
| Gói thành viên | Quyền lợi, hết hạn sau 30 ngày | Thu tiền |
| Email | Gửi thật qua Gmail | |
| Trợ lý tìm sách | Tìm theo từ khóa trên danh mục | **Không phải AI**, và trang ghi rõ |
| Câu lạc bộ | Bài viết, bình luận, kiểm duyệt | Buổi đọc hằng tuần, các bài ghi "bài mẫu" |
| Sách | Một phần là tác phẩm văn học có thật | Sách có nhãn "Sách minh họa" tự biên soạn cho đồ án |

## 2. Phân tích

Có bốn tác nhân: khách, thành viên, quản trị và chương trình gửi thư. Hai mươi use case, trong đó năm use case được đặc tả đầy đủ: đặt hàng, hủy đơn, duyệt và giao đơn, quản lý sách và kho, đổi gói thành viên. Chi tiết và quy tắc nghiệp vụ ở tài liệu **T1. Yêu cầu** (`01-yeu-cau.md`).

Ba yêu cầu định hình toàn bộ thiết kế:

1. **Không bán quá số sách có trong kho,** kể cả khi nhiều người đặt cuốn cuối cùng một lúc.
2. **Người mua không tự sửa được giá, điểm hay quyền,** dù trình duyệt nằm trong tay họ.
3. **Hủy đơn phải trả lại mọi thứ đúng một lần:** sách, suất flash sale, điểm, lượt mã giảm giá.

## 3. Thiết kế

### 3.1. Kiến trúc

```mermaid
flowchart LR
  R[Trình duyệt: React] -- HTTPS --> C[Cloudflare Tunnel] --> N[nginx trong Docker]
  R -- gọi hàm, kèm JWT --> S[API Supabase] --> P[(PostgreSQL)]
  M[Mailer] --> S
  M --> G[Gmail]
```

Trình duyệt gọi thẳng cơ sở dữ liệu qua API, không qua máy chủ ứng dụng riêng. Vì vậy mọi quy tắc quan trọng nằm trong hàm của cơ sở dữ liệu.

### 3.2. Vì sao chọn React và Supabase

Tài liệu ý tưởng ban đầu đề xuất Spring Boot và SQL Server. Đồ án chọn React và Supabase (PostgreSQL).

| | React + Supabase | Spring Boot + SQL Server |
| :--- | :--- | :--- |
| **Được** | Có sẵn đăng nhập, OTP, Google và API; ít thành phần phải vận hành; quy tắc nằm sát dữ liệu; chạy miễn phí | Nghiệp vụ viết bằng Java, dễ chia lớp và viết unit test; quen thuộc trong doanh nghiệp |
| **Mất** | Nghiệp vụ viết bằng PL/pgSQL, khó gỡ lỗi hơn; phụ thuộc dịch vụ ngoài; gói miễn phí tự dừng khi lâu không dùng | Phải tự viết đăng nhập, phân quyền, API; cần máy chủ chạy liên tục |

Điểm quyết định là yêu cầu số 1 và 2. Dù dùng công nghệ nào, chống bán quá kho vẫn cần khóa dòng trong cơ sở dữ liệu. Khi đã đặt quy tắc ở đó, một tầng máy chủ nữa chỉ chuyển tiếp lời gọi.

### 3.3. Cơ sở dữ liệu

25 bảng, chia năm nhóm: danh mục và giao hàng, đơn hàng, tài khoản, đọc sách, câu lạc bộ. ERD, từ điển dữ liệu và 40 hàm API ở tài liệu **T2. Thiết kế** (`02-thiet-ke.md`).

Vài quyết định đáng chú ý:

- `order_items` chép lại tên và giá lúc mua. Sửa giá sách sau này không làm đổi đơn cũ.
- Kho lưu hai số `stock` (đã nhập) và `sold` (đang giữ hoặc đã bán). Hủy đơn chỉ giảm `sold`, nên luôn đối chiếu được với số nhập.
- `order_events` chỉ thêm, không sửa, để có lịch sử đầy đủ. Ngoại lệ duy nhất: khi xóa tài khoản, ghi chú trong lịch sử bị xóa trắng vì có thể chứa thông tin cá nhân.
- Giá flash sale nằm ở bảng riêng, không ghi đè giá sách. Đợt sale hết giờ thì giá tự trở về, không cần tác vụ nào chạy.
- Mã đơn do trình duyệt tạo. Gửi lại vì mất mạng thì máy chủ nhận ra đơn cũ thay vì tạo đơn mới.

### 3.4. Vòng đời đơn

```mermaid
stateDiagram-v2
  direction LR
  [*] --> pending
  pending --> confirmed
  confirmed --> shipping
  shipping --> delivered
  pending --> cancelled
  confirmed --> cancelled
  shipping --> cancelled
```

Khách tự hủy được khi đơn còn `pending`. Từ `confirmed` trở đi chỉ quản trị hủy được, trừ khi khách xóa tài khoản: lúc đó hệ thống tự hủy mọi đơn chưa giao xong.

### 3.5. Giao diện

Bảng màu gồm xanh đen, vàng chanh, san hô và tím nhạt; chữ Be Vietnam Pro và Playfair Display. Bố cục lấy cảm hứng từ cách dàn trang bằng chữ lớn của landonorris.com. Bìa sách là tranh tự vẽ hoặc bìa vẽ bằng code, không dùng ảnh bìa của nhà xuất bản. Trên điện thoại và iPad, các trang chính giữ bố cục và hiệu ứng của bản máy tính ở cỡ nhỏ hơn; hiệu ứng rê chuột đổi thành chạm hoặc cuộn.

![Trang chủ](anh/trang-chu.jpg)

![Cửa hàng](anh/cua-hang.jpg)

![Trang chi tiết sách, đang có flash sale](anh/chi-tiet.jpg)

## 4. Cài đặt

### 4.1. Tính năng đã làm

| Nhóm | Tính năng |
| :--- | :--- |
| Mua hàng | Tìm kiếm không dấu theo tên, tác giả, thể loại; lọc theo tâm trạng, thể loại, giá; sách yêu thích; giỏ hàng, dùng được cả khi chưa đăng nhập, báo sẵn voucher dùng được; mã giảm giá và voucher (công khai, hoặc riêng theo gói và dùng lại được sau 30 ngày); flash sale có giờ, số suất và giới hạn mỗi người, Gold và Platinum vào sớm; điểm; COD và QR mô phỏng; phí giao theo 34 tỉnh, gói cao hơn được miễn phí giao sớm hơn |
| Sau mua | Trang đơn, mã vận đơn, các mốc giao hàng, hủy và mua lại đơn, email khi đơn được nhận, bắt đầu giao, đã giao hoặc bị hủy, đánh giá sách đã nhận |
| Thành viên | Đăng ký có mã OTP, đăng nhập bằng mật khẩu hoặc Google, quên mật khẩu, bốn gói, phần tính gói nào lợi nhất theo cách mua, thanh toán gói mô phỏng, gia hạn, lên gói chỉ trả phần chênh, lịch sử gói và điểm, xóa tài khoản |
| Đọc sách | Bốn ebook, dấu trang, ghi chú, cỡ chữ, giãn dòng, nền tối, nghe bằng giọng của trình duyệt, sổ đọc, trợ lý tìm sách theo từ khóa |
| Cộng đồng | Ba câu lạc bộ, bài viết, bình luận, đăng ký buổi đọc, báo cáo, hạn mức ngày |
| Quản trị | Tổng quan; đơn hàng, xác nhận nhiều đơn một lần và in phiếu giao; sách và kho; mã giảm giá có giờ; flash sale; đánh giá; câu lạc bộ |

![Flash sale trên trang chủ](anh/flash-sale.jpg)

![Bốn gói thành viên](anh/thanh-vien.jpg)

![Đặt hàng với giá flash sale và voucher của gói](anh/dat-hang.jpg)

![Đơn đang giao](anh/don-hang.jpg)

![Tổng quan của quản trị](anh/quan-tri.jpg)

*Ảnh chụp trên bản trình diễn, dữ liệu và tên người đều bịa.*

### 4.2. Đặt hàng an toàn

Hàm `place_order` làm mọi việc trong một giao dịch:

1. Khóa hồ sơ người mua; gói đã hết hạn thì hạ về Free trước khi tính giá.
2. Nếu mã đơn đã có và là của người này, trả lại đơn đó. Chưa đăng nhập bằng tài khoản thì từ chối.
3. Khóa các dòng sách **theo thứ tự mã** rồi mới kiểm tra kho.
4. Khóa rồi trừ suất flash sale: còn suất nhưng ít hơn số muốn mua thì từ chối, hết suất thì tính giá thường. Trong giờ mở sớm chỉ Gold và Platinum được giá sale, với nửa số suất. Khóa mã giảm giá và tăng lượt dùng.
5. Tính lại toàn bộ giá. Tổng khác số người mua đã thấy thì từ chối.
6. Tăng `sold`, ghi đơn, trừ điểm, bỏ sách đã đặt khỏi giỏ.

Lỗi ở bất kỳ bước nào thì không có gì được ghi.

### 4.3. Phân quyền

Mọi bảng bật Row Level Security. Trình duyệt không đọc thẳng được bảng quản trị, mã giảm giá, flash sale hay nội dung ebook; hàm chỉ trả ra phần được phép, ví dụ các voucher công khai. Không hàm nào cho biết ai viết đánh giá. Mỗi hàm quản trị kiểm tra quyền ở dòng đầu, và không chấp nhận phiên chỉ đăng nhập bằng mật khẩu.

Ebook trả phí được khóa ở máy chủ: `get_ebook` xét gói rồi trả trọn cuốn hoặc tối đa 12 đoạn đọc thử. Website không mang theo nội dung sách. Phần này chứng minh cơ chế phân quyền; bản thân các tác phẩm đã hết thời hạn bảo hộ và có công khai trên Wikisource.

![Đọc ebook](anh/ebook.jpg)

### 4.4. Email

Trigger ghi thư chờ vào bảng `email_outbox` trong cùng giao dịch với đơn hàng. Một chương trình riêng lấy thư rồi gửi. Gmail lỗi thì đơn vẫn đặt được, thư được thử lại sau. Ràng buộc duy nhất trên đơn, người nhận và loại thư giúp không ghi trùng thư.

### 4.5. Phát hành

Mỗi lần đưa code lên nhánh `main`, GitHub Actions chạy toàn bộ test, đóng gói Docker image. Máy chạy website tự kéo bản mới về; bản mới không khỏe thì tự quay lại bản cũ. Máy không phải mở cổng nào nhờ Cloudflare Tunnel.

## 5. Kiểm thử

### 5.1. Kết quả

Chạy ngày 02/01/2027 trên bản đang phát hành:

| Bộ test | Số ca | Đạt | Kiểm tra gì |
| :--- | ---: | ---: | :--- |
| Unit test | 197 | 197 | Giá, kho, tìm kiếm, đọc sách, sổ đọc, trợ lý, gói thành viên, voucher, flash sale |
| Cơ sở dữ liệu, qua API thật | 100 | 100 | Quyền, tranh chấp, đơn, điểm, gói thành viên, sách yêu thích, voucher, flash sale, giới hạn, email, đánh giá, câu lạc bộ, ebook, tài liệu khớp thiết kế |
| Trình duyệt, bản lưu tại máy | 131 | 131 | Giao diện, bàn phím, chuyển động, tràn ngang, bố cục điện thoại |
| Trình duyệt, nối cơ sở dữ liệu | 99 | 99 | Trọn quy trình khách và quản trị |
| **Tổng** | **527** | **527** | |

Hai bộ test trình duyệt (230 ca, một ca chỉ đo được trên Chrome) còn được chạy lại trên nhân WebKit của Safari và trên Firefox, đều trên Linux: **229/229 ở cả hai.** Firefox giúp tìm ra hai lỗi thật, đã sửa: rời trang khi đang tải có thể bị hủy (11/40 lần, sau khi sửa 0/40); đăng nhập ở một tab thì tab khác có lúc vẫn hiện là khách.

### 5.2. Những ca quan trọng

| Tình huống | Kết quả |
| :--- | :--- |
| Sáu người cùng đặt cuốn cuối cùng | Đúng một người mua được |
| Sáu người đặt cùng hai cuốn theo thứ tự ngược nhau | Tất cả đặt được, không khóa vòng tròn |
| Gửi cùng một đơn ba lần cùng lúc | Một đơn, trừ kho và điểm một lần |
| Đổi tổng tiền gửi lên máy chủ | Bị từ chối |
| Giá máy chủ so với giá trên màn hình, 72 tổ hợp gói, mã, điểm | Khớp cả 72: cùng giá, hoặc cùng lý do không dùng được mã |
| Tám người cùng mua ba suất flash sale | Đúng ba người được giá sale; người còn lại được báo giá đã đổi và vẫn mua được giá thường |
| Tám người gói Platinum tranh năm suất trong giờ mở sớm | Đúng hai người được giá sale; ba suất còn lại chờ giờ mở chung |
| Free và Silver gọi thẳng API trong giờ mở sớm | Chỉ được giá thường |
| Vào sớm đúng 30 phút và đúng 2 giờ | Đúng giờ thì được; sớm hơn một phần triệu giây thì chưa |
| Mua nhiều đơn để vượt giới hạn mỗi người của flash sale | Không vượt được; hủy một đơn ba lần cùng lúc chỉ trả suất một lần |
| Quản trị lưu đợt sale đúng lúc khách đặt đơn | Cả hai xong, không khóa vòng tròn |
| Gửi hai đơn cùng lúc khi voucher chỉ còn một lượt cho người đó | Một đơn dùng được, đơn kia bị từ chối kèm lý do |
| Dùng lại voucher của gói sau 30 ngày | Đúng 30 ngày thì dùng được, trước đó 20 giây thì chưa; mua hay đổi gói không sinh thêm lượt |
| Giá lên gói ở mọi cặp gói, còn từ 1 đến 365 ngày | Máy chủ và trang ra cùng giá, cùng ngày hết hạn |
| Gửi một lần trả tiền gói ba lần cùng lúc | Tính một lần, kể cả khi phải trả 0đ |
| Khách chưa có tài khoản gọi thẳng API để thêm giỏ, đặt đơn, mua gói | Bị từ chối |
| Tài khoản thường gọi từng hàm quản trị | Bị từ chối |
| Tài khoản Free gọi thẳng API lấy ebook Platinum | Chỉ nhận 12 đoạn đầu |
| Xóa tài khoản khi còn đơn dở | Đơn được hủy, sách về kho, không còn thông tin cá nhân |

### 5.3. Giao diện

| Mục | Kết quả đo |
| :--- | :--- |
| Tràn ngang ở sáu bề rộng từ 320 đến 1440 px | Không có, trên mọi trang đã đo |
| Vùng chạm | Mọi nút đo được từ 44×44 px |
| Lighthouse Accessibility | 100 ở cả 27 trang đã đo, gồm bảy tab quản trị, ở cỡ điện thoại và máy tính |
| LCP trang chủ, giả lập điện thoại với mạng và máy chậm | 1,8 giây khi chạy tại máy, đang có flash sale; 2,0 giây trên website thật, số giữa của 9 lượt ngày 02/01/2027 (1,9 đến 3,1). Mức đặt ra là 2,5 giây |
| CLS | Cao nhất 0,070 ở trang sách đang có flash sale; các trang khác từ 0,021 trở xuống. Mức tốt là dưới 0,1 |

**Trên máy thật:** giao diện đã được xem trên iPhone bằng Safari, ở bản mở trong mạng nhà. **Chưa kiểm thử:** trọn quy trình đặt hàng trên điện thoại thật, và điện thoại Android thật. Các số trong bảng trên đo bằng Chrome và Edge trên Windows, có giả lập cỡ màn hình điện thoại.

## 6. Hạn chế và hướng phát triển

### 6.1. Hạn chế

- Website chạy trên máy cá nhân: máy tắt hoặc mất mạng thì website dừng.
- Đơn chưa trả tiền vẫn giữ suất flash sale cho tới khi khách hoặc quản trị hủy; với mỗi cuốn trong đợt, mỗi tài khoản giữ nhiều nhất bằng giới hạn mỗi người của cuốn đó.
- Voucher của gói cộng với miễn phí giao mọi đơn có thể làm cửa hàng lỗ với khách Platinum ở xa đặt nhiều đơn nhỏ. Tiền là mô phỏng nên chấp nhận; bán thật thì cần mức đơn tối thiểu.
- Giới hạn mỗi người của voucher và flash sale tính theo tài khoản, nên người lập thêm tài khoản dùng được thêm.
- Một người có thể giữ kho bằng tối đa 10 đơn chờ xác nhận, mỗi đơn 30 cuốn; lập thêm tài khoản thì giữ được nhiều hơn. Quản trị phải hủy tay; đơn QR chưa trả không tự hết hạn.
- Khách đăng nhập chỉ bằng mật khẩu, nên ai biết mật khẩu thì vào được tài khoản đó. Riêng trang quản trị đòi thêm mã OTP qua email, và máy chủ kiểm tra điều này.
- Trợ lý chỉ dò từ khóa, không hiểu câu phức tạp.
- Giọng đọc phụ thuộc trình duyệt; máy không có giọng tiếng Việt thì không nghe được.

### 6.2. Hướng phát triển

- **Thanh toán thật:** nối cổng QR ngân hàng. Khi đó máy chủ nhận thông báo có chữ ký từ ngân hàng, thay cho nút xác nhận mô phỏng.
- **Giao hàng thật:** nối API của hãng vận chuyển để lấy phí, mã vận đơn và mốc giao.
- Trả hàng sau khi giao, nhiều kho, vai trò nhân viên, hỗ trợ khách.
- Đơn chưa trả tự hết hạn, trả lại kho và suất flash sale; chặn đặt giữ kho.
- Gia hạn gói tự động và hoàn tiền gói, khi đã có thanh toán thật.
- Trước khi bán thật cần đăng ký kinh doanh, thông báo website với cơ quan quản lý và xử lý thuế.

## 7. Công cụ hỗ trợ

Đồ án dùng công cụ AI Claude Code của Anthropic để hỗ trợ lập kế hoạch, viết mã, viết test và soạn tài liệu. Sinh viên chọn phạm vi, duyệt sáu đợt làm website trước khi phát hành, giao cho công cụ tự quyết các chi tiết của phần cuối (ghi lại trong `REPORT.md`), sau đó chọn và duyệt thêm bảy đợt bổ sung (thanh toán và quyền lợi gói; giỏ hàng cần tài khoản và sách yêu thích; voucher và flash sale; giá mới và cách tính lợi ích của gói; vào flash sale sớm theo gói; bố cục điện thoại cho trang chủ; bố cục điện thoại cho các trang khác), cùng sáu đợt sửa 34 lỗi tìm được khi rà soát lại website, và chịu trách nhiệm về nội dung. *(Sửa đoạn này cho đúng quy định khai báo của trường.)*

Nguồn dùng trong đồ án: văn bản ebook từ Wikisource tiếng Việt, các tác giả mất trên 50 năm; phông chữ lấy từ Google Fonts, giấy phép SIL OFL kèm trong `src/fonts`; thư viện mã nguồn mở ghi trong `package.json`.

## 8. Kết luận

Đồ án hoàn thành một quy trình bán hàng online trọn vẹn, từ tìm sách tới nhận hàng và tích điểm, có trang quản trị và phân quyền ở máy chủ. Phần khó nhất là giữ kho, tiền và điểm luôn đúng khi nhiều người thao tác cùng lúc; phần này đã được kiểm chứng bằng test chạy trên PostgreSQL tại máy, với đúng các migration của bản thật. Để thành cửa hàng thật, website còn cần thanh toán, giao hàng và thủ tục pháp lý.
