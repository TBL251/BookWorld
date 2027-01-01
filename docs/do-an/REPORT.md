# Report: các quyết định tự chọn

Ngày 29/12/2026, chủ dự án giao làm hết phần còn lại của plan, tự quyết khi cần và ghi lại lý do. File này ghi những quyết định đó.

## 1. Đã làm

| Phần của plan | Kết quả |
| :--- | :--- |
| Đợt 6, M3: khóa ebook ở máy chủ | Đã phát hành. Website thật chỉ nhận phần đọc thử khi chưa đủ gói; 24 file JavaScript của website không còn nội dung sách |
| Đợt 6, M1: lỗi thiết bị | Đã phát hành phần đo được trên máy Windows. Giao diện đã xem trên iPhone; **chưa thử đặt hàng trên điện thoại thật** |
| Mục 4.1: bắt buộc chọn tỉnh | File `014_require_province.sql` |
| Mục 8.1: bản trình diễn không cần mạng | `npm run demo:local`, `npm run demo:video` |
| T1–T4: tài liệu nộp | Thư mục này; bản Word và slide ở `output/` |

## 2. Quyết định và lý do

| # | Quyết định | Lý do | Đổi lại bằng cách |
| :-: | :--- | :--- | :--- |
| 1 | Tự nạp nội dung bốn ebook lên Supabase thật, thay vì chờ dán vào SQL Editor | Hai lần kiểm tra, bảng vẫn trống. Dùng một hàm tạm chỉ nhận đúng bốn văn bản có mã băm khớp bản đã test; văn bản khác bị từ chối. Hàm tạm **đã xóa** | Không cần |
| 2 | Gộp nội dung ebook vào một file SQL thay vì bốn | Ít bước hơn, 335 KB vẫn dưới giới hạn của SQL Editor | Chạy `scripts/ebook-sql.mjs` rồi tách |
| 3 | Bắt buộc chọn tỉnh bằng trigger, không viết lại `place_order` | Plan yêu cầu chặn đơn bỏ trống tỉnh để được miễn phí giao. Trigger dài 5 dòng; hàm đặt đơn đã test kỹ nên không động vào | Xóa trigger `orders_require_province` |
| 4 | Đơn cũ không có tỉnh được giữ nguyên | Quy tắc chỉ xét đơn mới; lịch sử không nên bị sửa | |
| 5 | Mật khẩu bản trình diễn sinh mới mỗi lần chạy | Repo công khai, plan cấm ghi mật khẩu vào repo | |
| 6 | Dữ liệu trình diễn có thêm một độc giả ngoài khách và quản trị | Tổng quan và câu lạc bộ cần nhiều người mới giống thật. Mọi tên đều bịa | Sửa `supabase/dev/demo.mjs` |
| 7 | Phông chữ được lưu sẵn cho bản trình diễn, website thật vẫn lấy từ Google | Không mạng thì chữ vẫn đúng; không làm website thật nặng thêm | |
| 8 | Video do script tự bấm và quay | Quay lại được trong vài phút; mỗi lần quay cũng là một lần kiểm tra trọn kịch bản | |
| 9 | Báo cáo theo khung mặc định của plan, 8 mục và 2 phụ lục | Chưa có mẫu của trường | Có mẫu thì chuyển nội dung sang |
| 10 | Báo cáo có mục khai báo dùng công cụ AI | Trung thực; lịch sử commit công khai cũng ghi điều này. Trường có quy định riêng thì sửa cho khớp | Mục 7 của báo cáo |
| 11 | Chỗ tên, mã sinh viên, lớp, giảng viên để trống | Không có thông tin và không được đoán | Điền trong file Word và slide 1 |
| 12 | File Word, slide, video không đưa lên GitHub | Repo công khai, mà file nộp sẽ có thông tin cá nhân. Bản Markdown thì công khai | Xóa `output` khỏi `.gitignore` |
| 13 | Có test so tài liệu thiết kế với cơ sở dữ liệu | Plan yêu cầu tài liệu khớp code. Thêm bảng mà quên ghi thì test báo lỗi | |
| 14 | Lúc đầu không vẽ bìa cho ebook "Hai truyện ngắn" | Plan chỉ yêu cầu ít nhất 8 bìa, khi đó đã có 9. Sau đó đã vẽ đủ 24 cuốn; ebook này dùng bìa của *Chí Phèo* | Không cần |
| 15 | Phát hành phần cuối mà không dừng chờ duyệt | Theo yêu cầu giao ở đầu file. Mọi test đạt trước khi đẩy lên; giao diện không đổi | Lùi bản theo README |
| 16 | Chạy test trên nhân Safari (WebKit) và Firefox bằng GitHub Actions, trong file riêng `browsers.yml` | Plan ghi hai trình duyệt này chưa kiểm tra. Chạy ở GitHub nên không phải cài gì lên máy; tách riêng để lỗi ở đó không chặn việc phát hành | Xóa file đó |
| 17 | Sửa quy tắc tự tải lại trang trong `src/main.tsx` | Test trên Firefox cho thấy nó hủy việc rời trang: lỗi 11/40 lần trước khi sửa, 0/40 sau khi sửa | |
| 18 | Khách chưa đăng nhập bỏ sách vào giỏ được, tới lúc đặt hàng mới cần tài khoản. Đảo lại quyết định ngày 29/12/2026 | Chủ dự án chọn ngày 01/01/2027: bắt đăng nhập ngay ở nút mua là bước thừa lớn nhất khi mua sách. Máy chủ vẫn chỉ nhận giỏ và đơn của người có tài khoản | Bỏ `guests: true` ở nút mua |
| 19 | Khách đăng nhập chỉ bằng mật khẩu. Quản trị nhập mã OTP ngay ở trang quản trị | Chủ dự án chọn ngày 01/01/2027. Mã trước đây chỉ do trình duyệt đòi, máy chủ không kiểm tra, nên nó chặn được ít mà làm khách phải chờ thư. Quyền quản trị vẫn do máy chủ đòi mã | Trả lại `signInWithEmailOtp` từ lịch sử commit |

## 3. Kiểm thử bản sáng 29/12/2026

Trước khi thêm thanh toán gói, sách yêu thích, voucher và flash sale. Số của bản hiện tại ở Mục 5 của [báo cáo](03-bao-cao.md).

| Bộ test | Đạt |
| :--- | ---: |
| Unit | 112/112 |
| Cơ sở dữ liệu | 50/50 |
| Trình duyệt, bản lưu tại máy | 59/59 |
| Trình duyệt, nối cơ sở dữ liệu | 24/24 |
| Hai bộ test trình duyệt trên WebKit (nhân Safari) | 83/83 |
| Hai bộ test trình duyệt trên Firefox | 83/83 |

Kịch bản trình diễn chạy trọn năm bước với mọi kết nối ra ngoài bị chặn ở trình duyệt; website không cần gì từ internet. Đây chưa phải thử rút mạng của cả máy.

## 4. Việc chỉ bạn làm được

Những việc này cần người, thiết bị hoặc thông tin mà công cụ không có:

1. **Thử trên điện thoại thật,** nhất là: đọc ebook tới giữa trang rồi tải lại, xem có lùi một đoạn không; cuộn trang chủ; vuốt kệ sách; đặt một đơn. Lỗi Chặn và Cao phải sửa trước khi nộp.
2. Điền tên, lớp, giảng viên vào báo cáo và slide. Đối chiếu với mẫu của trường.
3. Đọc `05-giai-thich-code.md` và tự nói lại từng mục.
4. Ngắt mạng thật, chạy `npm run demo:local` và tập kịch bản.
5. Khởi động lại máy, xem website có tự chạy lại không.
6. Thử trên website thật: duyệt một đơn trong `/admin`; đặt một đơn bằng tài khoản để xem email gửi khách; quên mật khẩu; đăng một bài ở câu lạc bộ rồi xóa.
7. Cho biết ngày nộp và ngày bảo vệ.
