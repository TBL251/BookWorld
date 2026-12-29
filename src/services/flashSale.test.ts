import { expect, test } from 'vitest'
import { findBook } from '../data/books'
import type { Flash, FlashItem, ShopState } from '../types'
import { fromVietnamField, toVietnamField } from './admin'
import { searchBooks } from './books'
import { afterChange, bookPrice, countdown, dealFor, dealNow, nextChange, percentOff, readFlash, slotsExceeded, untilChange, whenInWords } from './flashSale'
import { cartExceedsSlots, cartPrice, setQuantity } from './orders'

const HOUR = 3_600_000
const start = Date.parse('2026-12-31T13:00:00Z')
const deal: FlashItem = { bookId: 'so-do', price: 62_300, slots: 20, left: 13, perUserLimit: 2, mine: 2, earlyLeft: null, earlyMine: null }
const sale = { id: 1, title: 'Giờ vàng', startsAt: new Date(start).toISOString(), opensAt: new Date(start).toISOString(), endsAt: new Date(start + 2 * HOUR).toISOString(), items: [deal] }
const soDo = findBook('so-do')!
const shop = (flash: Flash | null | undefined): ShopState => ({ cart: [], favorites: [], sold: {}, orders: [], account: null, accountId: null, parked: {}, flash })
const during = (item: Partial<FlashItem> = {}) => shop({ ...sale, items: [{ ...deal, ...item }], offset: 0, running: true, early: false })

test.each([0, 2 * HOUR, -2 * HOUR])('the clock of the server decides, with this one %i ms wrong', (wrong) => {
  const read = (server: number) => readFlash({ now: new Date(server).toISOString(), sale }, server + wrong)!
  const before = read(start - 1000)
  expect(bookPrice(shop(before), soDo)).toBe(89_000)
  expect(untilChange(before, start - 1000 + wrong)).toBe(1000)
  const begun = afterChange(before)!
  expect(bookPrice(shop(begun), soDo)).toBe(62_300)
  expect(untilChange(begun, start + wrong)).toBe(2 * HOUR)
  expect(read(start).running).toBe(true)
  expect(afterChange(begun)).toBeNull()
  expect(bookPrice(shop(afterChange(begun)), soDo)).toBe(89_000)
})

test('a tier that gets in early buys from half of the slots until the sale opens to everyone', () => {
  const opens = start - HOUR / 2
  const item = { ...deal, slots: 5, left: 5, mine: 2, earlyLeft: 2, earlyMine: 1 }
  const read = (server: number, items = [item]) => readFlash({ now: new Date(server).toISOString(), sale: { ...sale, opensAt: new Date(opens).toISOString(), items } }, server)!
  const before = read(opens - 1)
  expect([before.running, before.early, untilChange(before, opens - 1), bookPrice(shop(before), soDo)]).toEqual([false, false, 1, 89_000])
  const early = afterChange(before)!
  expect(early).toEqual({ ...read(opens), offset: 0 })
  expect([early.early, nextChange(early), untilChange(early, opens)]).toEqual([true, sale.startsAt, HOUR / 2])
  expect(dealFor(shop(early), soDo)).toMatchObject({ slots: 2, left: 2, mine: 1 })
  const two = setQuantity(shop(early), 'so-do', 2)
  expect(slotsExceeded(two, soDo, two.cart[0])).toBe(1)
  // By itself at the general time, with all slots.
  const open = afterChange(early)!
  expect(open).toEqual({ ...read(start), offset: 0 })
  expect([open.early, untilChange(open, start)]).toEqual([false, 2 * HOUR])
  expect(dealFor(shop(open), soDo)).toMatchObject({ slots: 5, left: 5, mine: 2 })
  expect(afterChange(open)).toBeNull()
  // A single slot waits for everyone.
  const single = read(opens, [{ ...item, slots: 1, left: 1, mine: 1, earlyLeft: 0, earlyMine: 0 }])
  expect(dealNow(single, single.items[0])).toMatchObject({ slots: 0, left: 0 })
  expect(bookPrice(shop(single), soDo)).toBe(89_000)
})

test('the sale price is only for who can still get it', () => {
  expect(readFlash({ now: sale.startsAt, sale: null }, 0)).toBeNull()
  expect(bookPrice(shop(undefined), soDo)).toBe(89_000)
  expect(bookPrice(during(), soDo)).toBe(62_300)
  expect(bookPrice(during(), findBook('chi-pheo')!)).toBe(65_000)
  for (const over of [{ mine: 0 }, { left: 0 }, { price: 89_000 }]) expect(bookPrice(during(over), soDo), JSON.stringify(over)).toBe(89_000)
})

test('the cart, the filters and the sorting use the sale price', () => {
  const two = setQuantity(during(), 'so-do', 2)
  expect(cartPrice(two).subtotal).toBe(124_600)
  expect(cartExceedsSlots(two)).toBe(false)
  const three = setQuantity(during(), 'so-do', 3)
  expect(slotsExceeded(three, soDo, three.cart[0])).toBe(2)
  expect(cartExceedsSlots(three)).toBe(true)
  const state = during({ price: 1_000 })
  expect(searchBooks({ sort: 'gia-tang' }, () => 1, (book) => bookPrice(state, book))[0].id).toBe('so-do')
})

test('the time is said in words and counted down', () => {
  const evening = Date.parse('2026-12-31T15:00:00Z')
  expect(whenInWords('2026-12-31T16:30:00Z', evening)).toBe('23:30 hôm nay')
  // Midnight has passed in Vietnam, not in the time of the server.
  expect(whenInWords('2026-12-31T17:00:00Z', evening)).toBe('00:00 ngày mai')
  expect(whenInWords('2027-01-02T03:00:00Z', evening)).toBe('10:00 ngày 2/1')
  expect([countdown(1), countdown(3_661_000), countdown(26 * HOUR), countdown(-5)]).toEqual(['00:00:01', '01:01:01', '1 ngày 02:00:00', '00:00:00'])
  expect(percentOff(62_300, 89_000)).toBe(30)
})

test('the fields of an admin mean Vietnam, wherever the computer is', () => {
  expect(toVietnamField('2026-12-31T17:05:00Z')).toBe('2027-01-01T00:05')
  expect(new Date(fromVietnamField('2027-01-01T00:05')!).toISOString()).toBe('2026-12-31T17:05:00.000Z')
  expect(fromVietnamField('')).toBeNull()
})
