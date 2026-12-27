import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <section className="container-page py-20">
      <title>Không tìm thấy trang | BookWorld</title>
      <h1 tabIndex={-1} className="text-section font-extrabold tracking-tight">
        Không tìm thấy trang này
      </h1>
      <p className="mt-4 text-muted">Địa chỉ có thể đã đổi hoặc bị gõ nhầm.</p>
      <Link to="/" className="mt-6 inline-flex min-h-11 items-center font-bold underline">
        Về trang chủ
      </Link>
    </section>
  )
}
