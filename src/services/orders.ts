import { findBook } from '../data/books'
import type { Order, Recipient, ShopState } from '../types'
import { calculatePrice, normalizeCode } from './pricing'

export const availableCopies = (state: ShopState, bookId: string) =>
  Math.max(0, (findBook(bookId)?.stock ?? 0) - (state.sold[bookId] ?? 0))

/** Quantity is limited to the copies left; zero removes the line. */
export function setQuantity(state: ShopState, bookId: string, quantity: number): ShopState {
  const allowed = Math.min(quantity, availableCopies(state, bookId))
  if (allowed <= 0) return { ...state, cart: state.cart.filter((item) => item.bookId !== bookId) }
  if (!state.cart.some((item) => item.bookId === bookId)) {
    return { ...state, cart: [...state.cart, { bookId, quantity: allowed }] }
  }
  return {
    ...state,
    cart: state.cart.map((item) => (item.bookId === bookId ? { bookId, quantity: allowed } : item)),
  }
}

export const quantityInCart = (state: ShopState, bookId: string) =>
  state.cart.find((item) => item.bookId === bookId)?.quantity ?? 0

export const cartSubtotal = (state: ShopState) =>
  state.cart.reduce((sum, item) => sum + (findBook(item.bookId)?.price ?? 0) * item.quantity, 0)

export const cartHasShortage = (state: ShopState) =>
  state.cart.some((item) => item.quantity > availableCopies(state, item.bookId))

export interface OrderRequest {
  /** Created once per checkout visit, so a repeated submit returns the same order. */
  id: string
  createdAt: string
  recipient: Recipient
  code: string
}

type OrderResult = { ok: true; state: ShopState; order: Order } | { ok: false; error: string }

export function placeOrder(state: ShopState, request: OrderRequest): OrderResult {
  const existing = state.orders.find((order) => order.id === request.id)
  if (existing) return { ok: true, state, order: existing }

  if (state.cart.length === 0) return { ok: false, error: 'Giỏ hàng đang trống. Có thể bạn đã đặt đơn này ở tab khác.' }
  if (cartHasShortage(state)) {
    return { ok: false, error: 'Một số sách không còn đủ số lượng. Chỉnh lại giỏ hàng rồi đặt tiếp.' }
  }

  const { codeError, ...price } = calculatePrice(cartSubtotal(state), {
    code: request.code,
    hasOrders: state.orders.length > 0,
  })
  if (codeError) return { ok: false, error: codeError }

  const order: Order = {
    ...price,
    ...request,
    code: normalizeCode(request.code),
    lines: state.cart.map(({ bookId, quantity }) => {
      const book = findBook(bookId)!
      return { bookId, quantity, title: book.title, unitPrice: book.price }
    }),
  }
  const sold = { ...state.sold }
  for (const { bookId, quantity } of state.cart) sold[bookId] = (sold[bookId] ?? 0) + quantity

  return { ok: true, order, state: { cart: [], sold, orders: [order, ...state.orders] } }
}
