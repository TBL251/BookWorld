import type { Price } from '../types'

interface PriceOptions {
  code?: string
  hasOrders?: boolean
  memberPercent?: number
}

export const normalizeCode = (code: string) => code.trim().toUpperCase()

const formatter = new Intl.NumberFormat('vi-VN')
export const formatPrice = (amount: number) => `${formatter.format(amount)}đ`

/** All amounts are whole đồng, rounded down at each step. */
export function calculatePrice(
  subtotal: number,
  { code = '', hasOrders = false, memberPercent = 0 }: PriceOptions = {},
): Price & { codeError?: string } {
  const memberDiscount = Math.floor((subtotal * memberPercent) / 100)
  const remaining = subtotal - memberDiscount

  let codeDiscount = 0
  let codeError: string | undefined

  switch (normalizeCode(code)) {
    case '':
      break
    case 'BOOK10':
      codeDiscount = Math.min(50_000, Math.floor(remaining / 10))
      break
    case 'NEWMEMBER':
      if (hasOrders) codeError = 'NEWMEMBER chỉ dùng cho đơn đầu tiên trên trình duyệt này.'
      else if (subtotal < 150_000) codeError = 'NEWMEMBER cần tổng tiền hàng từ 150.000đ.'
      else codeDiscount = Math.min(30_000, remaining)
      break
    default:
      codeError = 'Không có mã này. Kiểm tra lại chính tả, hoặc thử BOOK10.'
  }

  return { subtotal, memberDiscount, codeDiscount, total: remaining - codeDiscount, codeError }
}
