# T4. Trình diễn

## 1. Ba lớp dự phòng

| Lớp | Dùng khi | Cách mở |
| :--- | :--- | :--- |
| **1. Website thật** | Mạng tốt | https://techcommerce.id.vn |
| **2. Bản đầy đủ trên máy** | Mất mạng, hoặc Supabase hay Cloudflare lỗi | `npm run demo:local` |
| **3. Video** | Máy hỏng | `output/bookworld-trinh-dien.mp4`, chép sẵn vào điện thoại và USB |

### Lớp 2: bản trên máy

Trong thư mục dự án, khi Docker Desktop đang chạy:

```powershell
npm run demo:local
```

Lệnh này xóa dữ liệu thử cũ, tạo lại từ đầu trong khoảng một phút, rồi in ra địa chỉ, tài khoản và **mật khẩu của lần chạy đó**. Giữ cửa sổ mở trong lúc trình diễn.

- Có sẵn: khách gói Gold, quản trị, một độc giả khác; đơn ở mọi trạng thái; biểu đồ bảy ngày; một cuốn còn 2 bản; voucher `GOLD40` của gói Gold chưa dùng; đợt flash sale "Giờ vàng" ba cuốn, giảm 30%.
- Đợt "Giờ vàng" mở **24 giờ** kể từ lúc chạy lệnh, nên chạy lại trong ngày trình diễn.
- Mã OTP và email xem ở `http://localhost:14324`.
- Đăng nhập Google không dùng được ở lớp này.
- **Chạy ít nhất một lần khi có mạng** để máy có sẵn image Docker. Sau mỗi lần thêm migration cũng nên chạy thử lại.
- Đừng chạy khi đang test: hai việc dùng chung cơ sở dữ liệu thử.

Quay lại video, dùng mật khẩu vừa in ra:

```powershell
npm run demo:video -- MAT_KHAU_VUA_IN
```

Script tự bấm trọn kịch bản dưới đây trong khoảng hai phút, chặn mọi kết nối ra ngoài và báo lỗi nếu bước nào sai, nên cũng là một lần tập không mạng cho website. Mỗi lần quay cần chạy lại `demo:local` trước, vì mỗi người dùng `GOLD40` một lần trong 30 ngày.

## 2. Kịch bản 5 phút

Đăng nhập sẵn khách và quản trị ở **hai trình duyệt khác nhau**.

| Phút | Làm | Nói |
| :-: | :--- | :--- |
| 0:00 | Trang chủ, cuộn tới flash sale | "BookWorld bán sách online, giao tận nơi. Tiền và giao hàng là mô phỏng, còn đơn, kho và quyền là thật." |
| 0:30 | Khách tìm "tien di dau", mở sách, thêm hai cuốn; mở "Nói ít hơn", thêm một cuốn | "Tìm không dấu vẫn ra. Giá, số suất và giờ của flash sale do máy chủ giữ, mỗi người tối đa hai cuốn." |
| 1:10 | Đặt hàng, bấm voucher `GOLD40`, chọn QR | "Voucher này chỉ gói Gold trở lên dùng được. Giá máy chủ tính lại. Sửa bằng DevTools thì đơn bị từ chối." |
| 1:50 | Quản trị duyệt, giao, giao xong | "Đơn QR chưa trả thì không duyệt được. Mã vận đơn là mô phỏng." |
| 2:30 | Khách mở đơn, rồi trang Tài khoản | "Điểm chỉ cộng khi giao xong, nên hủy đơn không để lại điểm thừa." |
| 2:50 | Khách bấm "Xem và đổi gói", chọn 4 cuốn, 2 đơn; lên Platinum, trả tiền mô phỏng | "Trang tính ra gói nào lợi nhất. Lên gói chỉ trả phần chênh, 50.000đ thay vì 89.000đ." |
| 3:25 | Khách đặt cuốn khác rồi hủy | "Kho giảm một rồi trở lại đúng số cũ. Hủy lần hai không cộng thêm." |
| 4:00 | Quản trị xem tổng quan, tab Flash sale, thêm một sách | "Đã bán 2 trên 8 suất. Khách thấy sách mới ngay, không cần sửa code." |
| 4:40 | Khách tìm sách vừa thêm | "Em xin hết phần trình diễn." |

**Trên website thật** cần chuẩn bị trước: mở một đợt flash sale trong `/admin`, dùng tài khoản gói Gold chưa dùng `GOLD40` trong 30 ngày qua. Không có thì dùng `BOOK10`. Đơn đặt ở đó gửi email thật cho quản trị.

## 3. Trước ngày bảo vệ

| Khi nào | Việc |
| :--- | :--- |
| 3 ngày trước | Khởi động lại máy; xem Docker Desktop, tunnel và tác vụ `BookWorld deploy` có tự chạy lại không. Ngừng thêm tính năng |
| 2 ngày trước | Ngắt mạng thật rồi chạy `demo:local` và tập trọn kịch bản |
| 1 ngày trước | Mở website thật, vì Supabase miễn phí có thể tự dừng khi khoảng một tuần không dùng. Tạo file `deploy\PAUSE`. Quay lại video |
| 1 giờ trước | Chạy lại `demo:local` để flash sale mẫu còn giờ; nếu dùng website thật thì mở đợt sale trong `/admin`. Đăng nhập sẵn hai trình duyệt và mở sẵn `/admin`, vì mã OTP cho trang quản trị có thể tới chậm. Tắt chế độ ngủ của máy |
| Sau khi xong | Xóa `deploy\PAUSE` |

## 4. Câu hay bị hỏi

| Câu hỏi | Trả lời |
| :--- | :--- |
| Hai người mua cuốn cuối cùng lúc thì sao? | Hàm đặt đơn khóa dòng sách trước khi kiểm tra. Người thứ hai phải chờ, rồi thấy hết hàng. Có test sáu người cùng đặt |
| Hủy hai lần, kho có cộng hai lần không? | Không. Đơn đã `cancelled` thì hàm trả về ngay, không hoàn thêm |
| Nhiều người tranh suất flash sale cuối cùng? | Suất cũng được khóa dòng như kho. Có test tám người mua ba suất: đúng ba người được giá sale, người khác vẫn mua được giá thường |
| Hội viên vào sớm có mua hết phần người khác không? | Không. Giờ mở sớm chỉ bán nửa số suất của mỗi cuốn. Máy chủ xét gói và giờ, nên gọi thẳng API cũng vậy |
| Đổi giờ trên máy để mua giá sale? | Không được. Máy chủ dùng giờ của nó khi tính giá; đồng hồ trên trang chỉ để xem |
| Một người dùng voucher nhiều lần? | Máy chủ đếm lượt của từng tài khoản khi đang khóa dòng mã, nên gửi hai đơn cùng lúc cũng không vượt. Lập thêm tài khoản thì được thêm, đây là hạn chế đã ghi trong báo cáo |
| Sửa giá bằng DevTools được không? | Chỉ đổi được chữ trên màn hình. Máy chủ tự tính, lệch thì từ chối |
| Người thường gọi API quản trị? | Mỗi hàm kiểm tra quyền ở dòng đầu. Có test từng hàm |
| Vì sao không dùng Spring Boot? | Xem Mục 3.2 của báo cáo: chống bán quá kho vẫn phải khóa trong cơ sở dữ liệu |
| Logic nằm trong cơ sở dữ liệu có khó bảo trì? | Khó gỡ lỗi hơn Java. Bù lại có 100 test chạy qua API thật |
| Gói thành viên có lợi thật không? | Có phần tính ngay trên trang, theo số cuốn, số đơn và nơi nhận, đã trừ tiền gói. Mua 1 cuốn mỗi tháng thì Silver, 2–3 cuốn một đơn thì Gold, từ 4 cuốn chia 2 đơn thì Platinum |
| Thanh toán có thật không? | Không, cả đơn hàng lẫn gói thành viên. Khi nối cổng thật, thông báo có chữ ký từ ngân hàng thay cho nút mô phỏng |
| Trợ lý có phải AI không? | Không, chỉ dò từ khóa. Trang ghi rõ |
| Ebook khóa thế nào? | Máy chủ xét gói rồi mới gửi nội dung. Website không chứa văn bản sách |
| Dữ liệu cá nhân khi xóa tài khoản? | Hồ sơ bị xóa; đơn giữ lại nhưng không còn tên, số điện thoại, địa chỉ |
| Phần nào do AI làm? | Trả lời đúng sự thật, theo Mục 7 của báo cáo |
