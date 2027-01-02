import { expect, test } from 'vitest'
import type { Order } from '../types'
import { booksToPick, cashToCollect, makeBookId, timeSince } from './admin'

test('book addresses have no marks, spaces or loose dashes', () => {
  expect(makeBookId('  Đất rừng: Phương Nam (tập 2)! ')).toBe('dat-rung-phuong-nam-tap-2')
  expect(makeBookId('!!!')).toBe('')
  expect(makeBookId('a'.repeat(200))).toHaveLength(80)
})

test('waiting time is told in the largest whole unit', () => {
  const now = Date.parse('2026-12-28T12:00:00Z')
  const ago = (minutes: number) => timeSince(new Date(now - minutes * 60_000).toISOString(), now)
  expect([0, 1, 59, 60, 1439, 1440, 5000].map(ago)).toEqual([
    'vừa xong',
    '1 phút trước',
    '59 phút trước',
    '1 giờ trước',
    '23 giờ trước',
    '1 ngày trước',
    '3 ngày trước',
  ])
  expect(ago(-5)).toBe('vừa xong')
})

const order = (lines: [string, number][], paymentStatus: Order['paymentStatus'] = 'unpaid') =>
  ({ total: 100_000, paymentStatus, lines: lines.map(([title, quantity]) => ({ bookId: title, title, unitPrice: 1, quantity })) }) as Order

test('the books of several orders are added up to be fetched once', () => {
  expect(booksToPick([order([['Số đỏ', 2], ['Chí Phèo', 1]]), order([['Số đỏ', 1]])])).toEqual([
    { title: 'Chí Phèo', quantity: 1 },
    { title: 'Số đỏ', quantity: 3 },
  ])
})

test('the courier collects nothing for an order that is paid', () => {
  expect(cashToCollect(order([]))).toBe(100_000)
  expect(cashToCollect(order([], 'paid'))).toBe(0)
})
