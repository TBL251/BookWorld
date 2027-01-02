# T1. Yêu cầu

**Đề tài:** Xây dựng website bán sách trực tuyến (BookWorld). Website chỉ bán online, giao tận nơi. Toàn bộ thanh toán và giao hàng là mô phỏng.

## 1. Tác nhân

| Tác nhân | Là ai | Làm được gì |
| :--- | :--- | :--- |
| **Khách** | Người chưa đăng nhập | Tìm và xem sách, đọc đánh giá, xem voucher và flash sale, đọc trọn ebook miễn phí, đọc thử ba cuốn còn lại, đọc câu lạc bộ, hỏi Trợ lý tìm sách, bỏ sách vào giỏ. Muốn đặt hàng hay lưu yêu thích thì được mời đăng nhập, xong quay lại đúng chỗ đang xem |
| **Thành viên** | Người có tài khoản (email và mật khẩu, hoặc Google) | Mọi việc của khách; giỏ hàng theo tài khoản ở mọi máy, sách yêu thích, áp mã, đặt đơn, theo dõi, hủy và mua lại đơn; giá theo gói, điểm, ebook theo gói, Sổ đọc, đánh giá sách đã nhận, viết trong câu lạc bộ |
| **Quản trị** | Thành viên có tên trong bảng `admin_users` | Duyệt và giao đơn, quản lý sách, kho, mã giảm giá, flash sale, ẩn đánh giá, kiểm duyệt câu lạc bộ, xem tổng quan |
| **Mailer** | Chương trình gửi thư, có khóa riêng | Lấy thư chờ và báo đã gửi |

Chỉ có hai vai trò người dùng là khách/thành viên và quản trị. Không có vai trò nhân viên.

## 2. Use case tổng quát

```mermaid
flowchart LR
  K([Khách])
  T([Thành viên])
  A([Quản trị])
  subgraph BookWorld
    U1(Tìm và xem sách)
    U2(Đặt hàng)
    U3(Theo dõi đơn)
    U4(Hủy đơn)
    U5(Đọc ebook miễn phí, đọc thử cuốn khác)
    U6(Đổi gói thành viên)
    U7(Đọc và nghe ebook theo gói)
    U8(Ghi Sổ đọc)
    U9(Hỏi Trợ lý tìm sách)
    U10(Đánh giá sách đã nhận)
    U11(Viết trong câu lạc bộ)
    U12(Duyệt và giao đơn)
    U13(Quản lý sách và kho)
    U14(Quản lý mã giảm giá)
    U15(Kiểm duyệt nội dung)
    U16(Xem tổng quan)
    U17(Lưu sách yêu thích)
    U18(Dùng voucher)
    U19(Xem voucher và flash sale)
    U20(Quản lý flash sale)
  end
  K --- U1 & U5 & U9 & U19
  T --- U2 & U3 & U4 & U6 & U7 & U8 & U10 & U11 & U17 & U18
  A --- U12 & U13 & U14 & U15 & U16 & U20
```

Thành viên làm được mọi việc của khách; quản trị làm được mọi việc của thành viên.

## 3. Đặc tả năm use case

### UC1. Đặt hàng

| Mục | Nội dung |
| :--- | :--- |
| Tác nhân | Thành viên |
| Điều kiện trước | Đã đăng nhập; giỏ có từ 1 đến 50 đầu sách còn bán, tối đa 30 cuốn; đang có dưới 10 đơn chờ xác nhận, và đã đặt dưới 20 đơn trong 24 giờ qua |
| Kết quả | Có đơn `pending`; kho giữ sách; suất flash sale và lượt mã tăng; điểm đã dùng bị trừ; sách đã đặt ra khỏi giỏ; thư chờ gửi được ghi nếu người mua nhận thư |

**Luồng chính**

1. Người mua mở trang Đặt hàng, nhập họ tên, số điện thoại, tỉnh, phường xã, địa chỉ.
2. Website hiện phí giao và ngày dự kiến theo tỉnh.
3. Người mua chọn một voucher trong danh sách, hoặc gõ mã; chọn dùng điểm, chọn COD hoặc QR.
4. Người mua bấm **Xác nhận đơn minh họa**.
5. Máy chủ khóa các dòng sách, kiểm tra kho, tự tính lại tổng tiền và so với số tiền website đã hiện.
6. Máy chủ ghi đơn, dòng hàng, lịch sử; trừ kho, suất flash sale, lượt mã và điểm trong cùng một giao dịch.
7. Website mở trang đơn. Đơn QR có thêm nút xác nhận đã chuyển (mô phỏng).

**Luồng khác**

| Khi | Xử lý |
| :--- | :--- |
| Chưa đăng nhập | Website mời đăng nhập, xong quay lại trang Đặt hàng. Gọi thẳng máy chủ thì bị từ chối, giỏ và kho không đổi |
| Giỏ có từ trước khi đăng nhập | Nằm trên trình duyệt đó; tự chuyển vào tài khoản khi đăng nhập, không mất và không bị cộng hai lần |
| Không đủ sách | Từ chối, không ghi gì. Người mua chỉnh giỏ |
| Tổng tiền lệch | Từ chối và báo giá vừa đổi, để người mua xem lại |
| Mã sai, chưa tới ngày, hết hạn, hết lượt (chung hoặc của riêng người đó), chưa đủ gói, không phải đơn đầu tiên, chưa đủ mức | Báo đúng lý do, giữ nguyên tổng |
| Chưa chọn tỉnh | Từ chối, để không ai được miễn phí giao do bỏ trống |
| Bấm hai lần hoặc mất mạng rồi gửi lại | Cùng mã đơn nên trả lại đơn đã có, không tạo đơn thứ hai |

### UC2. Hủy đơn

| Mục | Nội dung |
| :--- | :--- |
| Tác nhân | Người đặt đơn; quản trị |
| Điều kiện trước | Người đặt: đơn đang `pending`. Quản trị: đơn chưa `delivered` và chưa `cancelled` |
| Kết quả | Đơn `cancelled`; sách, suất flash sale, điểm đã dùng và lượt mã được trả lại đúng một lần; tiền đã trả thành `refunded` |

**Luồng chính:** mở đơn, bấm **Hủy đơn**, xác nhận trong hộp thoại; máy chủ khóa đơn rồi hoàn lại mọi thứ.

**Luồng khác:** hủy lần hai không làm gì thêm. Nếu quản trị vừa duyệt đơn, khách nhận thông báo không tự hủy được nữa. Đơn đã hủy hoặc đã giao có nút **Mua lại**: sách vào giỏ theo giá hôm nay, cuốn nào hết hàng hay không còn bán thì được nêu tên.

### UC3. Duyệt và giao đơn

| Mục | Nội dung |
| :--- | :--- |
| Tác nhân | Quản trị |
| Điều kiện trước | Đăng nhập bằng OTP hoặc Google; có tên trong `admin_users` |
| Kết quả | Đơn đi qua `confirmed`, `shipping`, `delivered`; khách thấy từng bước; khi giao xong khách được cộng điểm |

**Luồng chính**

1. Quản trị mở tab Đơn hàng, chọn đơn `pending`, bấm **Xác nhận đơn**; hoặc đánh dấu nhiều đơn rồi xác nhận một lần. Các đơn đã đánh dấu in được phiếu giao.
2. Bấm **Bắt đầu giao**: máy chủ sinh mã vận đơn mô phỏng `BWX` và 9 chữ số.
3. Thêm các mốc trên đường, có thể kèm ghi chú khách sẽ thấy.
4. Bấm **Đã giao xong**: đơn COD thành đã trả, điểm được cộng một lần.

**Luồng khác:** đơn QR chưa trả thì không duyệt được. Đơn vừa bị người khác thay đổi thì báo tải lại, không ghi đè. Giao không thành thì hủy, có thể ghi lý do cho khách, sách về kho. Khi xác nhận nhiều đơn mà một đơn lỗi, các đơn khác vẫn xong và trang nêu tên đơn chưa được.

### UC4. Quản lý sách và kho

| Mục | Nội dung |
| :--- | :--- |
| Tác nhân | Quản trị |
| Kết quả | Sách mới hoặc thay đổi hiện trên cửa hàng ngay lần tải tiếp theo, không cần phát hành lại website |

**Luồng chính:** thêm sách với tên, tác giả, mô tả, thể loại, tâm trạng, giá, bìa vẽ bằng code và số cuốn ban đầu; sửa; ẩn hoặc bán lại; nhập thêm hay giảm kho.

**Luồng khác:** thêm sách trùng tên thì từ chối. Không giảm kho xuống dưới số đã giữ hoặc đã bán. Sách ẩn không mua được nhưng đơn cũ và Sổ đọc vẫn còn.

### UC5. Đổi gói thành viên

| Mục | Nội dung |
| :--- | :--- |
| Tác nhân | Thành viên |
| Kết quả | Gói mới có hiệu lực 30 ngày kể từ lúc thanh toán; lịch sử gói có thêm một dòng kèm mã giao dịch |

**Luồng chính:** mở trang Thành viên, so bốn gói, chọn số cuốn và số đơn mỗi tháng để xem gói nào lợi nhất, bấm mua; trang thanh toán hiện giá phải trả, ngày hết hạn, quyền lợi được thêm và mã QR minh họa; bấm xác nhận đã chuyển. Thanh toán là mô phỏng, không thu tiền.

| Tình huống | Xử lý |
| :--- | :--- |
| Chưa đăng nhập | Đăng nhập hoặc tạo tài khoản, rồi quay lại đúng trang thanh toán |
| Đang dùng chính gói đó | Cộng thêm 30 ngày, không quá 365 ngày kể từ hôm nay |
| Lên gói cao hơn khi gói cũ còn hạn | Gói mới bắt đầu ngay, 30 ngày; trừ phần tiền chưa dùng của gói cũ, tính theo giá hiện hành và số ngày còn lại |
| Phần chưa dùng đủ trả gói mới | Trả 0đ, phần dư đổi thành thêm ngày |
| Chọn gói thấp hơn khi gói cao còn hạn | Không cho mua, báo ngày mua được |
| Bấm hai lần, hoặc mất mạng rồi gửi lại | Cùng mã giao dịch chỉ tính một kỳ |
| Về gói Free | Không thanh toán, chỉ hỏi lại |
| Quá 10 lần trong 24 giờ | Từ chối |

**Luồng khác:** gói hết hạn tự về Free ở lần thao tác tiếp theo, kể cả khi đang đặt hàng. Đơn cũ giữ quyền lợi của gói lúc đặt.

## 4. Quy tắc nghiệp vụ

### 4.1. Trạng thái đơn

| Từ | Sang | Ai làm | Điều kiện |
| :--- | :--- | :--- | :--- |
| *(đặt đơn)* | `pending` | Người mua | Đủ kho, đúng giá |
| `pending` | `confirmed` | Quản trị | Đơn QR phải `paid` trước |
| `pending` | `cancelled` | Người mua hoặc quản trị; hệ thống, khi người mua xóa tài khoản | |
| `confirmed` | `shipping` | Quản trị | |
| `confirmed` | `cancelled` | Quản trị; hệ thống, khi người mua xóa tài khoản | |
| `shipping` | `delivered` | Quản trị | |
| `shipping` | `cancelled` | Quản trị; hệ thống, khi người mua xóa tài khoản | Quản trị: giao không thành |

Trạng thái tiền tách riêng: `unpaid`, `paid`, `refunded`.

### 4.2. Kho, điểm, mã

| Việc | Đặt đơn | Hủy đơn | Đã giao |
| :--- | :--- | :--- | :--- |
| Số sách đã giữ (`books.sold`) | Tăng | Giảm lại | Giữ |
| Điểm đã dùng | Trừ | Trả lại | Giữ |
| Điểm được nhận | Chưa cộng | Không cộng | Cộng một lần |
| Lượt dùng mã | Tăng | Giảm lại | Giữ |
| Suất flash sale | Tăng | Giảm lại | Giữ |

Số còn bán = `stock - sold`, không bao giờ âm.

**Voucher** là mã giảm giá có thể kèm điều kiện: từ gói nào, từ ngày nào tới ngày nào, tổng số lượt, số lượt mỗi người (tính cả đời, hoặc chỉ trong một số ngày gần nhất), đơn tối thiểu, chỉ đơn đầu tiên. Mã công khai hiện ở trang Voucher cho mọi người, kể cả khách chưa đăng nhập; mã không công khai thì chỉ người biết mới dùng được. Danh sách và lúc đặt hàng dùng chung một bộ quy tắc, nên không nói khác nhau. Hủy đơn thì người mua được dùng lại lượt đó. Mỗi gói trả phí có voucher riêng, dùng lại được sau 30 ngày kể từ lần dùng trước, kể cả khi đổi gói:

| Mã | Giảm | Đơn từ | Dành cho |
| :--- | ---: | ---: | :--- |
| `BOOK10` | 10%, tối đa 10.000đ | 0đ | Mọi tài khoản |
| `SILVER25` | 25.000đ | 50.000đ | Silver trở lên |
| `GOLD40` | 40.000đ | 200.000đ | Gold trở lên |
| `PLATINUM60` | 60.000đ | 200.000đ | Platinum |

**Flash sale** là đợt giảm giá vài cuốn trong một khoảng giờ, mỗi cuốn có số suất và giới hạn mỗi người (mặc định 2). Mỗi lúc chỉ có một đợt, dài tối đa 7 ngày, chạy theo giờ máy chủ. Gói Gold vào sớm 30 phút, Platinum vào sớm 2 giờ; trong giờ sớm chỉ bán tối đa một nửa số suất của mỗi cuốn, làm tròn xuống.

| Khi | Xử lý |
| :--- | :--- |
| Còn suất cho người mua | Tính giá sale cho mọi cuốn cùng đầu sách, trừ suất; đơn giữ cả giá thường để hiện giá gạch |
| Người mua muốn nhiều hơn số suất còn được | Từ chối, báo còn mua được mấy cuốn |
| Hết suất, hoặc người đó đã mua đủ | Bán tiếp giá thường |
| Đợt kết thúc hoặc bị dừng lúc khách đang đặt | Từ chối vì tổng tiền lệch, trang tự cập nhật giá, khách xác nhận lại |
| Quản trị mở đợt có số suất quá kho, giá không thấp hơn giá thường, hoặc trùng giờ đợt khác | Từ chối, nói rõ cuốn nào hoặc lý do |
| Free, Silver hoặc khách đặt trong giờ mở sớm | Tính giá thường |
| Hội viên muốn nhiều hơn số suất vào sớm còn lại | Từ chối, báo số suất và giờ mở chung |
| Hết suất vào sớm | Bán giá thường tới giờ mở chung, rồi bán tiếp các suất còn lại |
| Đợt trước chưa kết thúc | Chưa ai vào được đợt sau |
| Từ 2 giờ trước giờ mở | Chỉ dừng được, không sửa giá hay số suất |

### 4.3. Tính tiền, theo đúng thứ tự

1. Tiền sách, theo giá flash sale nếu có.
2. Trừ phần trăm theo gói.
3. Trừ mã giảm giá, mỗi đơn một mã.
4. Trừ điểm: 100 điểm đổi 1.000đ, tối đa 20% số tiền còn lại.
5. Cộng phí giao. Không giảm giá nào áp dụng cho phí giao, và phí giao không sinh điểm.

### 4.4. Bốn gói

| Gói | Giá minh họa/30 ngày | Giảm giá sách | Miễn phí giao, Hà Nội và miền Bắc | Miễn phí giao, miền Trung và Nam | Điểm cho mỗi 10.000đ | Ebook đọc trọn |
| :--- | ---: | ---: | ---: | ---: | ---: | :--- |
| Free | 0đ | 0% | Từ 300.000đ | Từ 500.000đ | 10 | 1 cuốn, đọc thử ba cuốn còn lại |
| Silver | 15.000đ | 5% | Từ 210.000đ | Từ 350.000đ | 20 | 2 cuốn |
| Gold | 39.000đ | 10% | Từ 120.000đ | Từ 200.000đ | 30 | 3 cuốn |
| Platinum | 89.000đ | 15% | Mọi đơn | Mọi đơn | 40 | Tất cả, gồm sách mới |

Mức miễn phí giao tính trên tiền sách sau giảm giá của gói, trước voucher và điểm, nên dùng voucher không làm đơn mất miễn phí giao. Trợ lý tìm sách không giới hạn lượt hỏi ở cả bốn gói. Gold vào flash sale sớm 30 phút, Platinum sớm 2 giờ (Mục 4.2).

### 4.5. Phí giao

| Khu vực | Phí | Miễn phí từ | Dự kiến |
| :--- | ---: | ---: | :--- |
| Hà Nội | 15.000đ | 300.000đ | 1–2 ngày |
| Miền Bắc | 25.000đ | 300.000đ | 2–3 ngày |
| Miền Trung và Tây Nguyên | 35.000đ | 500.000đ | 3–5 ngày |
| Miền Nam | 35.000đ | 500.000đ | 3–5 ngày |

Kho giả định ở Hà Nội. Mức miễn phí ở bảng này là của gói Free, thấp hơn với gói cao hơn (Mục 4.4), và xét trên tiền sách sau giảm giá của gói. Địa chỉ hai cấp với 34 tỉnh, thành phố.

### 4.6. Đánh giá và câu lạc bộ

- Chỉ người có đơn `delivered` chứa cuốn đó mới viết đánh giá. Mỗi người một đánh giá cho mỗi cuốn.
- Câu lạc bộ: mỗi ngày tối đa 5 bài, 30 bình luận, 20 báo cáo. Ba người báo cáo thì nội dung tạm ẩn chờ quản trị xem.

## 5. Yêu cầu phi chức năng

| Nhóm | Yêu cầu |
| :--- | :--- |
| An toàn | Giá, kho, điểm, gói và quyền chỉ do cơ sở dữ liệu quyết định. Mọi bảng bật Row Level Security |
| Riêng tư | Xóa tài khoản thì xóa thông tin cá nhân; đơn giữ lại ở dạng ẩn danh để thống kê |
| Truy cập | Dùng được bằng bàn phím; vùng chạm từ 44×44 px; tôn trọng thiết lập giảm chuyển động |
| Hiệu năng | Trang chủ trên điện thoại: LCP từ 2,5 giây trở xuống, CLS từ 0,1 trở xuống |
| Trung thực | Ghi rõ website là minh họa; không bịa đánh giá hay lượt bán |
| Vận hành | Bản mới lỗi thì tự quay về bản cũ |
