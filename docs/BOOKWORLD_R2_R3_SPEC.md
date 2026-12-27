# BookWorld: Đặc tả R2 và R3

> Tài liệu để dành, tách khỏi `BOOKWORLD_OPUS_PLAN.v1.md`. **Không triển khai khi R1 chưa phát hành.**
> Trước khi bắt đầu, người dùng xác nhận tính năng vẫn cần và chọn làm cái nào. Đối chiếu lại file này với mã R1 thực tế.

Các nguyên tắc của R1 vẫn áp dụng: nhãn demo, không ô thẻ hay mật khẩu, không nội dung bịa gán cho người thật, làm trên nhánh riêng và chỉ merge khi được duyệt.

---

## 1. Quy tắc nghiệp vụ

- Membership trả phí có hiệu lực 30 ngày kể từ lúc xác nhận mô phỏng. Lưu `tier`, `startedAt`, `expiresAt` và lịch sử đổi hạng theo thời gian ISO UTC. Free không có ngày hết hạn. Khi hết hạn, chuyển về Free ở lần mở ứng dụng hoặc thao tác tiếp theo, đồng thời cập nhật quyền và giá trên UI.
- Đổi sang gói trả phí bất kỳ bắt đầu chu kỳ 30 ngày mới từ lúc xác nhận. Bản demo không tính bù trừ hay hoàn tiền. Chuyển về Free có hiệu lực ngay sau khi xác nhận. Hiển thị quy tắc này trước khi đổi gói. Bookmark và ghi chú được giữ khi hết hạn, nội dung vượt quyền trở về chế độ đọc thử.
- Hạn mức Trợ lý tìm sách tính theo ngày lịch Việt Nam (`Asia/Ho_Chi_Minh`). Mỗi truy vấn không rỗng được xử lý tính một lượt, kể cả khi không có kết quả. Lưu số lượt theo tài khoản và ngày để tải lại hoặc đổi tab không tự đặt lại. Đổi hạng trong ngày dùng cùng số lượt đã tiêu và hạn mức của hạng mới. Platinum không giới hạn. Khách cần chọn tài khoản demo để dùng.
- Mỗi tài khoản demo có giỏ, đơn hàng, điểm, Membership, tiến độ, bookmark, tracker và lịch sử tìm kiếm riêng theo `userId`. Khi đăng xuất, bỏ dữ liệu tài khoản khỏi UI và trở về trạng thái khách. Giỏ khách được giữ riêng, gộp vào giỏ tài khoản khi đăng nhập, giới hạn theo tồn kho và thông báo số lượng bị điều chỉnh. Ngoài việc đặt hàng, các thao tác cá nhân cần tài khoản demo trước khi lưu.
- Công thức điểm nhận là `floor(tiền_hàng_phải_trả / 1000 * hệ_số_hạng)`, chỉ áp dụng cho tài khoản. Ví dụ 162.000đ ở Gold nhận 243 điểm.
- **Đổi điểm (R2):** 100 điểm = 1.000đ, đổi theo bội số 100, tối đa 20% số tiền còn lại sau mã giảm giá. Điểm nhận được tính trên số tiền sau khi đổi điểm.

### Bảng thông số định lượng quyền lợi Membership (nguồn chuẩn cho UI và unit test)

| Hạng | Phí tham khảo/tháng | Giảm giá sách giấy | Hệ số điểm | Hạn mức Trợ lý tìm sách/ngày | Quyền Ebook và BookAudio |
| :--- | ---: | ---: | ---: | ---: | :--- |
| `Free` | `0đ` | `0%` | `1.0x` | `3` lượt | Mở nhóm `free` + đọc/nghe thử nhóm cao hơn |
| `Silver` | `29.000đ` | `5%` | `1.2x` | `10` lượt | Mở nhóm `free` + `silver` |
| `Gold` | `59.000đ` | `10%` | `1.5x` | `25` lượt | Mở nhóm `free` + `silver` + `gold` |
| `Platinum` | `99.000đ` | `15%` | `2.0x` | Không giới hạn (`null`) | Mở toàn bộ danh mục |

Mỗi mục Ebook và BookAudio trong `src/data/digital.ts` gắn trường `requiredTier: 'free' | 'silver' | 'gold' | 'platinum'` để `membershipService.ts` kiểm tra nhất quán theo thứ bậc `free < silver < gold < platinum`. Danh mục số ban đầu có 4–6 cuốn, mỗi hạng ít nhất một cuốn. UI chỉ hiện số lượng thật trong dữ liệu.

### Ví dụ tính tiền và điểm

| Hạng | Tổng tiền hàng | Mã | Giảm thành viên | Giảm mã | Còn phải trả | Điểm nhận |
| :--- | ---: | :--- | ---: | ---: | ---: | ---: |
| Khách | 160.000 | `NEWMEMBER` | 0 | 30.000 | 130.000 | 0 |
| Free | 100.000 | Không | 0 | 0 | 100.000 | 100 |
| Gold | 200.000 | `BOOK10` | 20.000 | 18.000 | 162.000 | 243 |
| Platinum | 1.000.000 | `BOOK10` | 150.000 | 50.000 | 800.000 | 1.600 |

### Thay đổi so với R1
- Đơn hàng thêm trường hạng, điểm nhận và điểm đã đổi. Tăng phiên bản khóa lưu trữ và chuyển đổi đơn cũ của R1, không xóa.
- `NEWMEMBER` xét theo tài khoản demo khi đã chọn tài khoản. Khách vẫn xét theo trình duyệt.
- Khách vẫn đặt hàng được, không nhận điểm. Đơn của khách không tự gộp vào tài khoản.
- Khi Navbar có từ 5 liên kết trở lên, thêm menu dạng `<dialog>`.
- State tách riêng: `AccountContext` (R2), `ReadingContext` (R3), để tiến độ đọc và nghe không làm giỏ hàng render lại.

### Nội dung số và giới hạn
- Ebook đầy đủ chỉ lấy từ tác phẩm hết hạn bảo hộ hoặc bài tự viết. Luật Việt Nam bảo hộ hết năm thứ 50 sau năm tác giả mất; kiểm tra từng tác phẩm, gồm cả bản dịch và chú giải. Ghi nguồn trong `data/digital.ts`.
- Khóa nội dung theo gói ở frontend chỉ là mô phỏng, không phải bảo mật. Khi có backend, server quyết định giá, tồn kho và quyền truy cập.
- BookAudio là trình phát mô phỏng thời gian, phải có nhãn trên giao diện.
- Trợ lý tìm sách lọc theo từ khóa, không phải AI, nên không gắn nhãn AI. Chỉ đổi tên khi có mô hình thật chạy qua backend. API key không bao giờ nằm trong frontend.
- Bài viết, bình luận và sự kiện mẫu phải ghi là dữ liệu minh họa.

---

## 2. Route bổ sung

| Route | Trang | Bản |
| :--- | :--- | :---: |
| `/account` | Chọn tài khoản demo, hồ sơ, địa chỉ, điểm, lịch sử đơn | R2 |
| `/membership` | So sánh gói, đổi gói mô phỏng, lịch sử gói | R2 |
| `/ebook` | Thư viện và trình đọc | R3 |
| `/tracker` | Kệ sách, phiên đọc, mục tiêu | R3 |
| `/audio` | BookAudio mô phỏng | R3 |
| `/assistant` | Trợ lý tìm sách | R3 |
| `/club` | BookClub | R3 |

---

## 3. R2: Tài khoản và Membership

- **`AccountPage`:** chọn tài khoản demo có sẵn, đăng xuất, sửa hồ sơ và địa chỉ, xem điểm và lịch sử đơn. Không có mật khẩu.
- **`MembershipPage`:** so sánh 4 gói, gói hiện tại và hạn dùng, đổi gói mô phỏng, lịch sử gói.
- Nối giảm giá, điểm nhận và đổi điểm vào giỏ hàng và checkout.
- Unit test: đủ bảng ví dụ ở Mục 1, đổi điểm, hết hạn gói, gộp giỏ khách và dữ liệu riêng theo tài khoản.
- **Nghiệm thu:** đổi gói -> giỏ tính lại đúng -> đặt hàng -> đơn xuất hiện trong `/account`; đơn cũ không đổi. **Dừng để người dùng duyệt.**

---

## 4. R3: Đọc sách số

Mỗi tính năng có nghiệm thu, điểm dừng duyệt và lần phát hành riêng, theo thứ tự:
1. **Ebook:** trình đọc chỉnh cỡ chữ và nền; quyền theo `requiredTier`, hạng thấp hơn chỉ đọc thử và thấy lời mời nâng cấp; lưu bookmark, ghi chú và tiến độ.
2. **BookTracker:** ba kệ (*Muốn đọc*, *Đang đọc*, *Đã đọc*), phiên đọc theo trang/phút, mục tiêu tuần/tháng, biểu đồ SVG có dữ liệu dạng chữ tương đương; nút thêm từ trang chi tiết sách.
3. **BookAudio:** bộ đếm thời gian và thanh sóng SVG; Play/Pause, tua, tốc độ `1x / 1.25x / 1.5x`, chương, yêu thích, nhớ vị trí; nhãn mô phỏng.
4. **Trợ lý tìm sách:** hiểu thể loại, mức giá và từ khóa (ví dụ: *"Sách kinh tế dưới 200k"*), trả thẻ sách dẫn tới `/store/:slug`, hiện số lượt còn lại.
5. **BookClub:** câu lạc bộ theo chủ đề, bài viết, bình luận, đăng ký/hủy sự kiện; ghi rõ dữ liệu chỉ lưu trên máy người dùng.
- **Nghiệm thu:** dữ liệu còn sau khi tải lại; quyền đúng khi đổi hạng hoặc hết hạn; unit test và Playwright bao phủ tính năng vừa làm.

---

## 5. Khi có backend Spring Boot

Các nhóm endpoint dự kiến: `/api/auth`, `/api/books`, `/api/cart`, `/api/orders`, `/api/membership`, `/api/ebooks`, `/api/audio`, `/api/ai`, `/api/tracker`, `/api/clubs`. Chốt request và response cùng backend trước khi viết kiểu dữ liệu. Trang quản trị nằm trong kế hoạch đó.
