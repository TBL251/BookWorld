import { Link } from 'react-router-dom'

export function PrivacyPage() {
  return (
    <section className="container-page pt-10 pb-24">
      <title>Quyền riêng tư | BookWorld</title>
      <meta name="description" content="Chính sách quyền riêng tư và cách BookWorld lưu trữ dữ liệu minh họa." />
      <h1 tabIndex={-1} className="text-section font-extrabold tracking-[-0.03em] break-words">
        Quyền riêng tư
      </h1>

      <div className="mt-8 max-w-[43.9em] space-y-6 text-base leading-relaxed">
        <p>
          <strong>BookWorld</strong> (<code>techcommerce.id.vn</code>) là website thương mại điện tử minh họa, không bán hàng
          thật, không giao hàng và không thu tiền.
        </p>

        <div>
          <h2 className="text-2xl font-extrabold tracking-tight">1. Dữ liệu chúng tôi lưu</h2>
          <p className="mt-2">
            Khi bạn tạo tài khoản bằng Email + OTP hoặc đăng nhập nhanh bằng Google, BookWorld chỉ lưu các thông tin phục vụ
            trải nghiệm đọc và mua hàng minh họa trên Supabase: địa chỉ email, tên hiển thị, thông tin nhận hàng minh họa do bạn
            tự nhập, giỏ hàng, sách yêu thích, đơn thử, điểm thưởng, hạng thành viên, dấu trang, ghi chú và sổ đọc.
          </p>
          <p className="mt-2">
            Email của tài khoản được dùng để báo tình trạng đơn hàng; bạn tắt được trong trang Tài khoản. Chưa đăng nhập thì giỏ
            hàng chỉ nằm trên trình duyệt của bạn, và chuyển vào tài khoản khi bạn đăng nhập để đặt đơn.
          </p>
          <p className="mt-2">
            Đánh giá sách hiện công khai với tên bạn tự nhập khi viết, và bị xóa cùng tài khoản.
          </p>
          <p className="mt-2">
            Bài viết và bình luận trong Câu lạc bộ hiện công khai với tên bạn tự nhập; người khác không thấy email hay tên thật
            của bạn. Buổi đọc chỉ hiện số người đăng ký. Tất cả bị xóa cùng tài khoản. Bài viết từ trước khi câu lạc bộ dùng
            chung vẫn nằm trên trình duyệt của bạn, trừ khi bạn tự bấm đăng.
          </p>
        </div>

        <div>
          <h2 className="text-2xl font-extrabold tracking-tight">2. Đăng nhập bằng Google</h2>
          <p className="mt-2">
            BookWorld chỉ yêu cầu quyền đọc thông tin hồ sơ cơ bản (email và tên) từ Google để tạo và nhận diện tài khoản của
            bạn. Chúng tôi không truy cập Gmail, Drive hay bất kỳ dữ liệu riêng tư nào khác của tài khoản Google.
          </p>
        </div>

        <div>
          <h2 className="text-2xl font-extrabold tracking-tight">3. Xóa dữ liệu bất cứ lúc nào</h2>
          <p className="mt-2">
            Bạn có thể xóa vĩnh viễn tài khoản và toàn bộ dữ liệu liên quan bất cứ lúc nào tại mục{' '}
            <Link to="/account" className="text-link">
              Tài khoản → Xóa tài khoản
            </Link>
            . Dữ liệu sẽ bị xóa trực tiếp khỏi máy chủ Supabase và không thể khôi phục. Đơn chưa giao được hủy. Các đơn cũ
            được giữ để thống kê nhưng không còn gắn với bạn: tên, số điện thoại, địa chỉ và ghi chú đều bị xóa; mã đơn, sách, số
            tiền, tỉnh nhận, gói lúc đặt, mã giảm giá và ngày giờ vẫn còn.
          </p>
        </div>

        <div>
          <h2 className="text-2xl font-extrabold tracking-tight">4. Liên hệ</h2>
          <p className="mt-2 text-muted">
            Mọi thắc mắc về quyền riêng tư hoặc yêu cầu hỗ trợ dữ liệu, vui lòng liên hệ: <code>letam170506@gmail.com</code>.
          </p>
        </div>
      </div>
    </section>
  )
}
