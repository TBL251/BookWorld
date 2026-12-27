import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PriceSummary } from '../components/shop/PriceSummary'
import { useShop } from '../context/shop'
import { findBook } from '../data/books'
import { cartHasShortage, cartSubtotal, validateRecipient, type RecipientErrors } from '../services/orders'
import { calculatePrice, normalizeCode } from '../services/pricing'
import type { Recipient } from '../types'

const fields = [
  { name: 'name', label: 'Họ tên', type: 'text', autoComplete: 'name', sample: 'Nguyễn Văn Thử' },
  { name: 'phone', label: 'Số điện thoại', type: 'tel', autoComplete: 'tel', sample: '0900 000 000' },
  { name: 'address', label: 'Địa chỉ', type: 'text', autoComplete: 'street-address', sample: '1 Đường Minh Họa, Hà Nội' },
  { name: 'note', label: 'Ghi chú (không bắt buộc)', type: 'text', autoComplete: 'off', sample: '' },
] as const

const newOrderId = () => `BW-${crypto.randomUUID().slice(0, 8).toUpperCase()}`

export function CheckoutPage() {
  const { state, submitOrder, setCartOpen } = useShop()
  const navigate = useNavigate()
  const formRef = useRef<HTMLFormElement>(null)
  const [orderId] = useState(newOrderId)
  const [codeInput, setCodeInput] = useState('')
  const [code, setCode] = useState('')
  const [errors, setErrors] = useState<RecipientErrors>({})
  const [orderError, setOrderError] = useState('')

  const { codeError, ...price } = calculatePrice(cartSubtotal(state), { code, hasOrders: state.orders.length > 0 })
  const lines = state.cart.map(({ bookId, quantity }) => {
    const book = findBook(bookId)!
    return { bookId, quantity, title: book.title, unitPrice: book.price }
  })

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const recipient = Object.fromEntries(fields.map(({ name }) => [name, String(data.get(name)).trim()])) as unknown as Recipient

    const found = validateRecipient(recipient)
    setErrors(found)
    setOrderError('')
    const firstInvalid = fields.find(({ name }) => found[name])
    if (firstInvalid) {
      form.querySelector<HTMLInputElement>(`[name=${firstInvalid.name}]`)!.focus()
      return
    }

    const result = await submitOrder({ id: orderId, createdAt: new Date().toISOString(), recipient, code })
    if (result.ok) navigate(`/order/${result.order.id}`, { replace: true })
    else setOrderError(result.error)
  }

  const fillSample = () => {
    for (const { name, sample } of fields) formRef.current!.querySelector<HTMLInputElement>(`[name=${name}]`)!.value = sample
    setErrors({})
  }

  return (
    <section className="container-page pt-10 pb-24">
      <title>Đặt hàng | BookWorld</title>
      <h1 tabIndex={-1} className="text-section font-extrabold tracking-[-0.03em]">
        Đặt hàng
      </h1>

      {lines.length === 0 ? (
        <>
          <p className="mt-4">{orderError || 'Giỏ hàng đang trống nên chưa có gì để đặt.'}</p>
          <Link to="/store" className="text-link mt-2">
            Chọn sách ở cửa hàng
          </Link>
        </>
      ) : (
        <div className="mt-8 grid gap-x-16 gap-y-12 lg:grid-cols-[1.2fr_1fr]">
          <form ref={formRef} noValidate onSubmit={submit}>
            <div className="border-l-8 border-highlight bg-white p-4">
              <p>Đây là đơn minh họa: không giao hàng và không thu tiền. Đừng nhập thông tin cá nhân thật.</p>
              <button type="button" className="text-link" onClick={fillSample}>
                Điền thông tin mẫu
              </button>
            </div>
            {fields.map(({ name, label, type, autoComplete }) => (
              <div key={name} className="mt-5">
                <label htmlFor={name} className="font-medium">
                  {label}
                </label>
                <input
                  id={name}
                  name={name}
                  type={type}
                  autoComplete={autoComplete}
                  maxLength={200}
                  required={name !== 'note'}
                  aria-invalid={errors[name] ? true : undefined}
                  aria-describedby={errors[name] ? `${name}-error` : undefined}
                  className="field mt-1"
                />
                {errors[name] && (
                  <p id={`${name}-error`} className="mt-1 text-sm font-medium text-error">
                    {errors[name]}
                  </p>
                )}
              </div>
            ))}
            <div role="alert">
              {(orderError || cartHasShortage(state)) && (
                <p className="mt-6 font-medium text-error">
                  {orderError || 'Một số sách không còn đủ số lượng.'}{' '}
                  <button type="button" className="min-h-11 underline" onClick={() => setCartOpen(true)}>
                    Mở giỏ hàng
                  </button>
                </p>
              )}
            </div>
            <button type="submit" className="button mt-8">
              <span className="bw-fold">Xác nhận đơn minh họa</span>
            </button>
          </form>

          <div>
            <h2 className="text-2xl font-extrabold tracking-tight">Đơn của bạn</h2>
            <PriceSummary lines={lines} price={price} code={normalizeCode(code)} />
            <form
              className="mt-8"
              onSubmit={(event) => {
                event.preventDefault()
                setCode(codeInput)
                setOrderError('')
              }}
            >
              <label htmlFor="code" className="font-medium">
                Mã giảm giá
              </label>
              <div className="mt-1 flex gap-3">
                <input
                  id="code"
                  className="field uppercase"
                  value={codeInput}
                  autoComplete="off"
                  aria-invalid={codeError ? true : undefined}
                  aria-describedby="code-status"
                  onChange={(event) => setCodeInput(event.target.value)}
                />
                <button type="submit" className="min-h-12 shrink-0 border-[1.5px] border-ink px-5 font-bold hover:bg-white">
                  Áp dụng
                </button>
              </div>
              <p id="code-status" role="status" className={`mt-1 min-h-6 text-sm font-medium ${codeError ? 'text-error' : ''}`}>
                {codeError ?? (price.codeDiscount > 0 && `Đã áp dụng ${normalizeCode(code)}.`)}
              </p>
              <p className="text-sm text-muted">
                Thử BOOK10 (giảm 10%, tối đa 50.000đ) hoặc NEWMEMBER (giảm 30.000đ cho đơn đầu tiên từ 150.000đ).
              </p>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}
