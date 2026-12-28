import type { Order, OrderEvent, OrderStatus } from '../types'

export const statusNames: Record<OrderStatus, string> = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  shipping: 'Đang giao',
  delivered: 'Đã giao',
  cancelled: 'Đã hủy',
}
export const steps = ['pending', 'confirmed', 'shipping', 'delivered'] as const

export const stopNames = {
  picked_up: 'Đã lấy hàng',
  arrived: 'Tới kho tỉnh',
  out_for_delivery: 'Đang phát',
  attempt_failed: 'Phát không thành',
} as const

export const paymentNames = { unpaid: 'Chưa thanh toán', paid: 'Đã thanh toán', refunded: 'Đã hoàn tiền' } as const

/** What happened, in words. `before` is the event just before this one. */
export function describeEvent(event: OrderEvent, before?: OrderEvent, forAdmin = false) {
  if (event.step) return stopNames[event.step]
  if (event.status === before?.status) return event.paymentStatus === 'paid' ? 'Đã thanh toán (mô phỏng)' : statusNames[event.status]
  if (event.status === 'pending') return 'Đã đặt đơn'
  if (event.status === 'cancelled') {
    const who = { customer: forAdmin ? 'Khách đã hủy đơn' : 'Bạn đã hủy đơn', admin: 'Cửa hàng đã hủy đơn', system: 'Đơn đã hủy' }[event.actor]
    return event.paymentStatus === 'refunded' ? `${who}, tiền đã hoàn (mô phỏng)` : who
  }
  return statusNames[event.status]
}

export const isWaitingForTransfer = (order: Order) =>
  order.paymentMethod === 'qr' && order.paymentStatus === 'unpaid' && order.status === 'pending'
