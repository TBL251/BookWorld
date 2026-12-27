export function ErrorPage() {
  return (
    <main className="container-page py-20">
      <title>Trang chưa tải được | BookWorld</title>
      <h1 className="text-section font-extrabold tracking-[-0.03em]">Trang chưa tải được</h1>
      <p className="mt-4">Kiểm tra kết nối mạng, rồi tải lại trang.</p>
      <button type="button" className="button mt-6" onClick={() => window.location.reload()}>
        <span className="bw-fold">Tải lại trang</span>
      </button>
    </main>
  )
}
