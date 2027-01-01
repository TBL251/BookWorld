import { findBook } from '../data/books'
import { findTier } from '../data/membership'
import type { CartItem, Order, OrderLine, PaymentMethod, Price, Promo, Recipient, ShippingZone, ShopState } from '../types'
import { bookPrice, slotsExceeded } from './flashSale'
import { calculatePrice } from './pricing'

export function availableCopies(state: ShopState, bookId: string) {
  const book = findBook(bookId)
  return book && !book.hidden ? Math.max(0, book.stock - (state.sold[bookId] ?? 0)) : 0
}

/** What the database takes for one line of a cart, and for one order. */
export const MAX_PER_BOOK = 99
export const MAX_PER_ORDER = 30

export const mostInCart = (state: ShopState, bookId: string) => Math.min(availableCopies(state, bookId), MAX_PER_BOOK)

/** Quantity is limited to the copies left; zero removes the line. */
export function setQuantity(state: ShopState, bookId: string, quantity: number): ShopState {
  const allowed = Math.min(quantity, mostInCart(state, bookId))
  if (allowed <= 0) return { ...state, cart: state.cart.filter((item) => item.bookId !== bookId) }
  if (!state.cart.some((item) => item.bookId === bookId)) {
    return { ...state, cart: [...state.cart, { bookId, quantity: allowed }] }
  }
  return {
    ...state,
    cart: state.cart.map((item) => (item.bookId === bookId ? { bookId, quantity: allowed } : item)),
  }
}

/** The cart without those copies. */
export const cartWithout = (cart: CartItem[], taken: CartItem[]) =>
  cart
    .map((item) => ({ ...item, quantity: item.quantity - (taken.find(({ bookId }) => bookId === item.bookId)?.quantity ?? 0) }))
    .filter(({ quantity }) => quantity > 0)

export const quantityInCart = (state: ShopState, bookId: string) =>
  state.cart.find((item) => item.bookId === bookId)?.quantity ?? 0

/** How many of each book of an order the cart has to hold for it to be bought again, on top of what is there, and why not all of them fit. */
export const buyAgain = (state: ShopState, lines: OrderLine[]) =>
  lines.map(({ bookId, title, quantity }) => {
    const inCart = quantityInCart(state, bookId)
    const added = Math.max(0, Math.min(quantity, mostInCart(state, bookId) - inCart))
    const book = findBook(bookId)
    const problem =
      added === quantity
        ? ''
        : !book || book.hidden
          ? 'không còn bán'
          : availableCopies(state, bookId) === 0
            ? 'hết hàng'
            : `thêm được ${added} trên ${quantity} cuốn`
    return { bookId, title, quantity: inCart + added, added, problem }
  })

export const cartSubtotal = (state: ShopState) =>
  state.cart.reduce((sum, item) => {
    const book = findBook(item.bookId)
    return sum + (book ? bookPrice(state, book) : 0) * item.quantity
  }, 0)

export const cartHasShortage = (state: ShopState) =>
  state.cart.some((item) => item.quantity > availableCopies(state, item.bookId))

export const cartTooBig = (state: ShopState) => state.cart.reduce((sum, { quantity }) => sum + quantity, 0) > MAX_PER_ORDER

/** Whether a line asks for more copies than its sale price is good for. The database refuses such an order. */
export const cartExceedsSlots = (state: ShopState) =>
  state.cart.some((item) => {
    const book = findBook(item.bookId)
    return book !== undefined && slotsExceeded(state, book, item) !== null
  })

/** Price of the active cart, with the member price and points of the active account. */
export function cartPrice(
  state: ShopState,
  { promo, usePoints, zone }: { promo?: Promo | null; usePoints?: boolean; zone?: ShippingZone } = {},
): Price & { codeError?: string } {
  const tier = state.account && findTier(state.account.tier)
  return calculatePrice(cartSubtotal(state), {
    promo,
    zone,
    hasOrders: state.orders.some((order) => order.status !== 'cancelled'),
    tier: tier?.id,
    memberPercent: tier?.percent,
    pointRate: tier?.pointRate,
    freeShipShare: tier?.freeShipShare,
    points: usePoints ? state.account?.points : 0,
  })
}

/** Orders of the active customer. Guest orders stay reachable by their link after choosing an account. */
export const findOrder = (state: ShopState, id: string | undefined) =>
  [...state.orders, ...(state.parked.guest?.orders ?? [])].find((order) => order.id === id)

/**
 * What each order added to the points and took from them, as the database does: they come with the delivery, and a
 * cancelled order gives back what it took. Orders kept in the browser have no state and count at once.
 */
export const pointChanges = (orders: Order[]) =>
  orders
    .map(({ id, createdAt, status = 'delivered', pointsEarned, pointsUsed }) => ({
      id,
      createdAt,
      earned: status === 'delivered' ? pointsEarned : 0,
      used: status === 'cancelled' ? 0 : pointsUsed,
    }))
    .filter(({ earned, used }) => earned > 0 || used > 0)

export type RecipientErrors = Partial<Record<keyof Recipient, string>>

export function validateRecipient(recipient: Recipient): RecipientErrors {
  const errors: RecipientErrors = {}
  if (!recipient.name) errors.name = 'Nhập họ tên người nhận.'
  if (!/^(0|\+84)[35789]\d{8}$/.test(recipient.phone.replace(/[\s.-]/g, ''))) {
    errors.phone = 'Nhập số di động Việt Nam gồm 10 chữ số, ví dụ 0900 000 000.'
  }
  if (recipient.provinceId !== undefined) {
    if (!recipient.provinceId) errors.provinceId = 'Chọn tỉnh hoặc thành phố.'
    if ((recipient.ward ?? '').length < 2) errors.ward = 'Nhập phường hoặc xã.'
    if (recipient.address.length < 3) errors.address = 'Nhập số nhà và tên đường.'
  } else if (recipient.address.length < 10) errors.address = 'Nhập địa chỉ đủ số nhà, đường và tỉnh hoặc thành phố.'
  return errors
}

export interface OrderRequest {
  /** Created once per checkout visit, so a repeated submit returns the same order. */
  id: string
  createdAt: string
  recipient: Recipient
  promo: Promo | null
  usePoints: boolean
  paymentMethod: PaymentMethod
  /** Total on screen when the customer confirmed. */
  expectedTotal: number
}

export type OrderResult = { ok: true; state: ShopState; order: Order } | { ok: false; error: string }

export function placeOrder(state: ShopState, request: OrderRequest): OrderResult {
  const existing = state.orders.find((order) => order.id === request.id)
  if (existing) return { ok: true, state, order: existing }

  if (state.cart.length === 0) return { ok: false, error: 'Giỏ hàng đang trống. Có thể bạn đã đặt đơn này ở tab khác.' }
  if (cartHasShortage(state)) {
    return { ok: false, error: 'Một số sách không còn đủ số lượng. Chỉnh lại giỏ hàng rồi đặt tiếp.' }
  }
  if (cartTooBig(state)) {
    return { ok: false, error: `Mỗi đơn có tối đa ${MAX_PER_ORDER} cuốn. Bớt sách để đặt hàng, phần còn lại đặt thành đơn khác.` }
  }

  const { codeError, ...price } = cartPrice(state, request)
  if (codeError) return { ok: false, error: codeError }
  if (price.total !== request.expectedTotal) {
    return { ok: false, error: 'Giá vừa thay đổi theo gói thành viên hoặc giỏ hàng. Xem lại tổng cộng rồi xác nhận.' }
  }

  const order: Order = {
    ...price,
    id: request.id,
    createdAt: request.createdAt,
    recipient: request.recipient,
    code: request.promo?.code ?? '',
    tier: state.account?.tier ?? null,
    lines: state.cart.map(({ bookId, quantity }) => {
      const book = findBook(bookId)!
      return { bookId, quantity, title: book.title, unitPrice: bookPrice(state, book) }
    }),
  }
  const sold = { ...state.sold }
  for (const { bookId, quantity } of state.cart) sold[bookId] = (sold[bookId] ?? 0) + quantity

  const account = state.account && {
    ...state.account,
    points: state.account.points - order.pointsUsed + order.pointsEarned,
  }
  return { ok: true, order, state: { ...state, cart: [], sold, account, orders: [order, ...state.orders] } }
}
