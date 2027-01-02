# Giải thích những đoạn code quan trọng

Đọc từng mục, mở file được nhắc tới, rồi thử tự nói lại bằng lời của mình. Câu hỏi ở cuối mỗi mục là để tự kiểm tra.

## 1. Đặt hàng: khóa trước, kiểm tra sau

File `supabase/migrations/025_loose_ends.sql`, hàm `place_order`. Hàm này có từ `002`; mỗi lần đổi luật thì một migration sau viết lại cả hàm (`007`, `017`, `018`, `021`, `022`, `024`, `025`). Bản đang chạy là bản ở file cuối cùng.

```sql
perform 1 from public.books b join pg_temp.wanted w on w.book_id = b.id
order by b.id for update of b;
```

`for update` khóa dòng sách tới hết giao dịch. Người đến sau phải chờ. Khi được chạy tiếp, họ đọc số `sold` mới, nên thấy đúng là đã hết.

Nếu kiểm tra trước rồi mới khóa, hai người có thể cùng thấy "còn 1" và cùng mua.

`order by b.id` để ai cũng khóa theo cùng một thứ tự. Nếu A khóa sách 1 rồi chờ sách 2, còn B khóa sách 2 rồi chờ sách 1, cả hai chờ nhau mãi (deadlock).

**Tự hỏi:** nếu bỏ `order by b.id` thì test nào có thể hỏng?

## 2. Không tin số tiền từ trình duyệt

```sql
if v_goods + v_fee is distinct from p_expected_total then
  raise exception ... 'Giá vừa thay đổi ...'
```

Trình duyệt gửi `p_expected_total` không phải để máy chủ dùng, mà để so. Máy chủ tính tổng riêng từ giá trong bảng. Khớp thì người mua trả đúng số họ thấy. Lệch thì dừng, để không ai bị tính giá khác mà không biết.

`is distinct from` thay cho `<>` vì so sánh với `null` bằng `<>` cho kết quả `null`, và `if` coi đó là sai: bỏ trống tổng tiền sẽ lọt qua.

**Tự hỏi:** vì sao vẫn cần tính giá ở `src/services/pricing.ts`?

## 3. Gửi lại không tạo đơn thứ hai

Trình duyệt tạo mã đơn trước khi gửi. Mất mạng rồi gửi lại thì mã vẫn thế. Hàm tìm mã đó trước; thấy rồi thì trả lại đơn cũ. Tính chất này gọi là *idempotent*: làm nhiều lần cho kết quả như một lần.

**Tự hỏi:** nếu người khác đoán được mã đơn của bạn và gửi lên thì sao? (Gợi ý: hàm so `user_id`.)

## 4. Hủy đơn hoàn đúng một lần

Hàm `cancel_my_order` khóa đơn rồi mới xem trạng thái. Chỉ `pending` mới gọi `cancel_order`. Lần hủy thứ hai thấy `cancelled` nên trả về luôn.

Khách hủy đúng lúc quản trị duyệt: cả hai cùng muốn khóa một dòng đơn. Ai khóa trước thắng; người sau thấy trạng thái đã đổi và nhận thông báo.

**Tự hỏi:** vì sao điểm chỉ cộng khi giao xong, thay vì cộng ngay rồi trừ lại nếu hủy?

## 5. Row Level Security và `security definer`

Trình duyệt giữ một khóa công khai, ai cũng xem được. Vậy cái gì ngăn người ta đọc đơn của nhau?

```sql
create policy "own orders" on public.orders for select to authenticated
  using (user_id = (select auth.uid()));
```

Chính sách này tự thêm điều kiện vào mọi câu đọc. `auth.uid()` lấy từ JWT đã được ký, trình duyệt không giả được.

Không có quyền ghi vào `orders`. Muốn đặt đơn phải gọi `place_order`, khai báo `security definer`: hàm chạy bằng quyền của chủ cơ sở dữ liệu, nên tự nó phải kiểm tra người gọi. `set search_path = ''` buộc viết rõ `public.books`, để không ai chèn một bảng cùng tên vào giữa.

**Tự hỏi:** quên bật RLS cho một bảng mới, mà vẫn cấp quyền đọc, thì chuyện gì xảy ra?

## 6. Khóa ebook ở máy chủ

File `supabase/migrations/026_ebook_access.sql`. Bảng `ebook_texts` không cấp quyền đọc cho ai. Hàm `ebook_access` so gói của người gọi với gói sách cần; `get_ebook` hỏi hàm đó rồi trả trọn cuốn hoặc 12 đoạn đầu. Tách riêng vì bản thu âm là file nằm ngoài cơ sở dữ liệu, mà phải theo đúng luật của chữ.

Gói đã hết hạn nhưng hồ sơ chưa kịp ghi lại thì sao? Điều kiện `p.expires_at > now()` coi như Free ngay.

Phía website, `src/services/ebookText.ts` chọn nguồn: bản online gọi hàm, bản thử đọc file. Test `supabase/e2e/ebooks.spec.ts` dò mọi file trong bản build và báo lỗi nếu thấy nội dung sách.

**Tự hỏi:** trước đây chỉ ẩn nội dung bằng giao diện. Người biết mở tab Network lấy sách bằng cách nào?

## 7. Email không làm hỏng đơn hàng

Nếu gửi thư ngay trong lúc đặt đơn, Gmail chậm thì người mua phải chờ, Gmail lỗi thì không biết có nên hủy đơn không.

Thay vào đó trigger ghi một dòng vào `email_outbox`, cùng giao dịch với đơn. Mailer lấy thư sau. Mẫu này gọi là *outbox*. Hai mailer chạy cùng lúc không lấy trùng, vì thư đang gửi có `locked_until`.

**Tự hỏi:** mailer tắt đúng sau khi Gmail nhận thư nhưng trước khi báo lại thì sao? (Trường hợp hiếm này có thể gửi trùng một thư.)

## 8. Đăng nhập quản trị

`is_admin()` đòi hai điều: có tên trong `admin_users`, và JWT cho thấy đã đăng nhập bằng OTP hoặc Google. Lộ mật khẩu quản trị vẫn chưa đủ để gọi hàm quản trị.

**Tự hỏi:** vì sao ẩn đường dẫn `/admin` trên giao diện không phải là bảo mật?

## 9. Bản mới lỗi thì tự lùi

File `scripts/deploy.ps1`. Máy tự hỏi GitHub có image mới không, khởi động nó, chờ Docker báo `healthy`. Không khỏe thì chạy lại image cũ và ghi mã lỗi để khỏi thử lại mãi.

Migration chạy trước website và không xóa thứ website cũ còn đọc. Vì vậy trong vài phút chuyển bản, website cũ vẫn xem sách và đặt đơn được. Việc nào vừa đổi luật thì máy chủ từ chối kèm lời nhắn, ví dụ mua gói bằng trang cũ sẽ thấy "Trang vừa có bản mới. Tải lại trang rồi chọn gói."

**Tự hỏi:** nếu migration xóa một cột mà website cũ còn đọc thì sao?
