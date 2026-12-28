const number = new Intl.NumberFormat('vi-VN')
const money = (amount) => `${number.format(amount)}đ`
const day = new Intl.DateTimeFormat('vi-VN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const escape = (text) =>
  String(text).replace(/[&<>"']/g, (letter) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[letter])

const NOTICE = 'Đây là đơn minh họa: không giao hàng, không thu tiền.'

const customer = {
  placed: (order) => ({
    subject: `Đã nhận đơn ${order.id}`,
    lines: [
      'BookWorld đã nhận đơn của bạn và sẽ sớm xác nhận.',
      order.expectedFrom && `Dự kiến nhận từ ${day.format(new Date(order.expectedFrom))} đến ${day.format(new Date(order.expectedTo))}.`,
      order.paymentMethod === 'qr' && order.paymentStatus === 'unpaid' && 'Đơn chờ bước chuyển khoản mô phỏng trên trang đơn hàng.',
    ],
  }),
  shipping: (order) => ({ subject: `Đơn ${order.id} đang trên đường`, lines: [`Mã vận đơn mô phỏng: ${order.trackingCode}.`] }),
  delivered: (order) => ({
    subject: `Đơn ${order.id} đã giao`,
    lines: ['Cảm ơn bạn đã đặt sách.', order.pointsEarned > 0 && `Bạn nhận ${number.format(order.pointsEarned)} điểm.`],
  }),
  cancelled: (order) => ({
    subject: `Đơn ${order.id} đã hủy`,
    lines: ['Sách đã trở lại kho.', order.paymentStatus === 'refunded' && 'Tiền được ghi là đã hoàn (mô phỏng).'],
  }),
}

/** Turns one email of the outbox into a subject with plain and HTML text. */
export function compose({ kind, order }, siteUrl) {
  const isAdmin = kind === 'admin_new'
  const count = order.lines.reduce((sum, line) => sum + line.quantity, 0)
  const { subject, lines } = isAdmin
    ? { subject: `Đơn mới ${order.id}, ${money(order.total)}`, lines: [`${count} cuốn, trả bằng ${order.paymentMethod === 'qr' ? 'QR' : 'COD'}.`] }
    : customer[kind](order)
  // What the shop wrote with this step, for example why an order was cancelled.
  const note = isAdmin ? '' : (order.events.findLast((event) => event.status === (kind === 'placed' ? 'pending' : kind) && !event.step)?.note ?? '')
  const texts = [...lines.filter(Boolean), note && `Lời nhắn của cửa hàng: ${note}`].filter(Boolean)
  const link = isAdmin ? `${siteUrl}/admin?tab=don-hang` : `${siteUrl}/order/${order.id}`
  const linkText = isAdmin ? 'Mở trang quản trị' : 'Xem đơn'
  const discount = order.memberDiscount + order.codeDiscount + order.pointsDiscount
  // Every line up to the total, so that the sum can be followed.
  const rows = [
    ...order.lines.map((line) => ({ name: `${line.title} × ${line.quantity}`, price: money(line.unitPrice * line.quantity) })),
    ...(discount > 0 ? [{ name: 'Giảm giá', price: `−${money(discount)}` }] : []),
    { name: 'Giao hàng', price: order.shippingFee > 0 ? money(order.shippingFee) : 'Miễn phí' },
  ]
  const footer = isAdmin ? NOTICE : `${NOTICE} Không muốn nhận thư này: tắt trong trang Tài khoản.`

  return {
    subject,
    text: [...texts, '', ...rows.map(({ name, price }) => `- ${name}: ${price}`), `Tổng cộng: ${money(order.total)}`, '', `${linkText}: ${link}`, '', footer].join('\n'),
    html: `<div style="font-family:Arial,sans-serif;color:#14162b;max-width:560px;line-height:1.6">
<h2 style="margin:0 0 12px">${escape(subject)}</h2>
${texts.map((text) => `<p style="margin:0 0 8px">${escape(text)}</p>`).join('\n')}
<table style="width:100%;border-collapse:collapse;margin:16px 0">${rows
      .map(({ name, price }) => `<tr><td style="padding:6px 0;border-bottom:1px solid #d5d7e3">${escape(name)}</td><td style="padding:6px 0;border-bottom:1px solid #d5d7e3;text-align:right">${price}</td></tr>`)
      .join('')}<tr><td style="padding:8px 0;font-weight:bold">Tổng cộng</td><td style="padding:8px 0;font-weight:bold;text-align:right">${money(order.total)}</td></tr></table>
<p><a href="${escape(link)}" style="display:inline-block;background:#14162b;color:#e3ff3b;padding:12px 24px;font-weight:bold;text-decoration:none">${linkText}</a></p>
<p style="color:#565a70;font-size:13px">${escape(footer)}</p>
</div>`,
  }
}
