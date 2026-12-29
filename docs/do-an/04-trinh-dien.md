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

- Có sẵn: khách gói Gold, quản trị, một độc giả khác; đơn ở mọi trạng thái; biểu đồ bảy ngày; một cuốn còn 2 bản; mã `BAOVE` còn đúng một lượt.
- Mã OTP và email xem ở `http://localhost:54324`.
- Đăng nhập Google không dùng được ở lớp này.
- **Chạy ít nhất một lần khi có mạng** để máy có sẵn image Docker và phông chữ.
- Đừng chạy khi đang test: hai việc dùng chung cơ sở dữ liệu thử.

Quay lại video, dùng mật khẩu vừa in ra:

```powershell
npm run demo:video -- MAT_KHAU_VUA_IN
```

Script tự bấm trọn năm bước, chặn mọi kết nối ra ngoài và báo lỗi nếu bước nào sai, nên cũng là một lần tập không mạng cho website. Mỗi lần quay cần chạy lại `demo:local` trước, vì mã `BAOVE` chỉ còn một lượt.

## 2. Kịch bản 5 phút

Đăng nhập sẵn khách và quản trị ở **hai trình duyệt khác nhau**.

| Phút | Làm | Nói |
| :-: | :--- | :--- |
| 0:00 | Trang chủ, cuộn nhẹ | "BookWorld bán sách online, giao tận nơi. Tiền và giao hàng là mô phỏng, còn đơn, kho và quyền là thật." |
| 0:30 | Khách tìm "kinh te", mở sách, thêm giỏ | "Tìm không dấu vẫn ra. Cũng có thể tìm theo tâm trạng." |
| 1:15 | Đặt hàng, áp `BAOVE`, chọn QR | "Giá này máy chủ tính lại. Sửa bằng DevTools thì đơn bị từ chối." |
| 2:00 | Quản trị duyệt, giao, giao xong | "Đơn QR chưa trả thì không duyệt được. Mã vận đơn là mô phỏng." |
| 2:45 | Khách mở đơn, rồi trang Tài khoản | "Điểm chỉ cộng khi giao xong, nên hủy đơn không để lại điểm thừa." |
| 3:15 | Khách đặt cuốn khác rồi hủy | "Kho giảm một rồi trở lại đúng số cũ. Hủy lần hai không cộng thêm." |
| 4:00 | Quản trị xem tổng quan, thêm một sách | "Khách thấy sách mới ngay, không cần sửa code." |
| 4:40 | Khách tìm sách vừa thêm | "Em xin hết phần trình diễn." |

Trên website thật, thay `BAOVE` bằng `BOOK10`. Đơn đặt ở đó gửi email thật cho quản trị.

## 3. Trước ngày bảo vệ

| Khi nào | Việc |
| :--- | :--- |
| 3 ngày trước | Khởi động lại máy; xem Docker Desktop, tunnel và tác vụ `BookWorld deploy` có tự chạy lại không. Ngừng thêm tính năng |
| 2 ngày trước | Ngắt mạng thật rồi chạy `demo:local` và tập trọn kịch bản |
| 1 ngày trước | Mở website thật, vì Supabase miễn phí có thể tự dừng khi khoảng một tuần không dùng. Tạo file `deploy\PAUSE`. Quay lại video |
| 1 giờ trước | Đăng nhập sẵn hai trình duyệt, vì mã OTP có thể tới chậm. Tắt chế độ ngủ của máy |
| Sau khi xong | Xóa `deploy\PAUSE` |

## 4. Câu hay bị hỏi

| Câu hỏi | Trả lời |
| :--- | :--- |
| Hai người mua cuốn cuối cùng lúc thì sao? | Hàm đặt đơn khóa dòng sách trước khi kiểm tra. Người thứ hai phải chờ, rồi thấy hết hàng. Có test sáu người cùng đặt |
| Hủy hai lần, kho có cộng hai lần không? | Không. Đơn đã `cancelled` thì hàm trả về ngay, không hoàn thêm |
| Sửa giá bằng DevTools được không? | Chỉ đổi được chữ trên màn hình. Máy chủ tự tính, lệch thì từ chối |
| Người thường gọi API quản trị? | Mỗi hàm kiểm tra quyền ở dòng đầu. Có test từng hàm |
| Vì sao không dùng Spring Boot? | Xem Mục 3.2 của báo cáo: chống bán quá kho vẫn phải khóa trong cơ sở dữ liệu |
| Logic nằm trong cơ sở dữ liệu có khó bảo trì? | Khó gỡ lỗi hơn Java. Bù lại có 50 test chạy qua API thật |
| Thanh toán có thật không? | Không. Khi nối cổng thật, thông báo có chữ ký từ ngân hàng thay cho nút mô phỏng |
| Trợ lý có phải AI không? | Không, chỉ dò từ khóa. Trang ghi rõ |
| Ebook khóa thế nào? | Máy chủ xét gói rồi mới gửi nội dung. Website không chứa văn bản sách |
| Dữ liệu cá nhân khi xóa tài khoản? | Hồ sơ bị xóa; đơn giữ lại nhưng không còn tên, số điện thoại, địa chỉ |
| Phần nào do AI làm? | Trả lời đúng sự thật, theo Mục 7 của báo cáo |
