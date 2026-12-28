import type { Price } from '../types'

interface PriceOptions {
  code?: string
  hasOrders?: boolean
  memberPercent?: number
  /** Balance to redeem from; zero when the customer does not want to use points. */
  points?: number
  /** Points per 10.000đ paid; zero for guests. */
  pointRate?: number
}

const POINT_BLOCK = 100
const POINT_BLOCK_VALUE = 1_000

export const normalizeCode = (code: string) => code.trim().toUpperCase()

const formatter = new Intl.NumberFormat('vi-VN')
export const formatNumber = (value: number) => formatter.format(value)
export const formatPrice = (amount: number) => `${formatNumber(amount)}đ`

/** All amounts are whole đồng, rounded down at each step. */
export function calculatePrice(
  subtotal: number,
  { code = '', hasOrders = false, memberPercent = 0, points = 0, pointRate = 0 }: PriceOptions = {},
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
      if (hasOrders) codeError = 'NEWMEMBER chỉ dùng cho đơn đầu tiên.'
      else if (subtotal < 150_000) codeError = 'NEWMEMBER cần tổng tiền hàng từ 150.000đ.'
      else codeDiscount = Math.min(30_000, remaining)
      break
    default:
      codeError = 'Không có mã này. Kiểm tra lại chính tả, hoặc thử BOOK10.'
  }

  // Points come last, in blocks of 100, for at most 20% of what is left.
  const afterCode = remaining - codeDiscount
  const blocks = Math.min(Math.floor(points / POINT_BLOCK), Math.floor(afterCode / 5 / POINT_BLOCK_VALUE))
  const pointsDiscount = blocks * POINT_BLOCK_VALUE
  const total = afterCode - pointsDiscount

  return {
    subtotal,
    memberDiscount,
    codeDiscount,
    pointsUsed: blocks * POINT_BLOCK,
    pointsDiscount,
    total,
    pointsEarned: Math.floor((total * pointRate) / 10_000),
    codeError,
  }
}
