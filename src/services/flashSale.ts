import type { Book, CartItem, Flash, FlashItem, ShopState } from '../types'

export interface FlashAnswer {
  now: string
  sale: Omit<Flash, 'offset' | 'running'> | null
}

/** Goes by the clock of the server, because the one of this device may be hours off. `received` is the time here. */
export function readFlash({ now, sale }: FlashAnswer, received: number): Flash | null {
  if (!sale) return null
  return { ...sale, offset: Date.parse(now) - received, running: Date.parse(sale.startsAt) <= Date.parse(now) }
}

/** Milliseconds until the sale begins or, once it runs, ends. */
export const untilChange = (flash: Flash, now: number) => Date.parse(flash.running ? flash.endsAt : flash.startsAt) - (now + flash.offset)

/** The sale right after that moment, before the server has been asked again. */
export const afterChange = (flash: Flash): Flash | null => (flash.running ? null : { ...flash, running: true })

/** The deal for a book, while this person can get it. Same rule as place_order in the database. */
export function dealFor(state: ShopState, book: Book): FlashItem | undefined {
  if (!state.flash?.running) return undefined
  const item = state.flash.items.find(({ bookId }) => bookId === book.id)
  return item && item.mine > 0 && item.left > 0 && item.price < book.price ? item : undefined
}

/** What one copy costs this person now. Everything that shows or adds up prices asks here. */
export const bookPrice = (state: ShopState, book: Book) => dealFor(state, book)?.price ?? book.price

/** How many copies of a line can have the sale price, when it asks for more. All copies have the same price. */
export function slotsExceeded(state: ShopState, book: Book, { quantity }: CartItem): number | null {
  const deal = dealFor(state, book)
  return deal && quantity > deal.mine ? deal.mine : null
}

export const percentOff = (price: number, normal: number) => Math.round((1 - price / normal) * 100)

const time = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const date = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: 'numeric', month: 'numeric' })

/** "22:00 hôm nay", for a moment near `now` on the clock of the server. */
export function whenInWords(iso: string, now: number) {
  const at = new Date(iso)
  const day = date.format(at)
  const near = day === date.format(now) ? 'hôm nay' : day === date.format(now + 86_400_000) ? 'ngày mai' : `ngày ${day}`
  return `${time.format(at)} ${near}`
}

/** "1 ngày 02:03:04" */
export function countdown(milliseconds: number) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000))
  const two = (value: number) => String(value).padStart(2, '0')
  const days = Math.floor(seconds / 86_400)
  return `${days > 0 ? `${days} ngày ` : ''}${two(Math.floor(seconds / 3600) % 24)}:${two(Math.floor(seconds / 60) % 60)}:${two(seconds % 60)}`
}
