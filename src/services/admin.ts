import { getSupabase } from '../lib/supabase'
import type { Order, Voucher } from '../types'
import { normalizeText } from './books'

export type AdminResult<T> = { data: T; error: null } | { data: null; error: string }

const OFFLINE = 'Chưa kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'

/** Runs one admin function. The database refuses anyone who is not an admin. */
export async function callAdmin<T = null>(name: `admin_${string}`, args: Record<string, unknown> = {}): Promise<AdminResult<T>> {
  try {
    const { data, error } = await (await getSupabase()).rpc(name, args)
    if (error) return { data: null, error: error.code === 'BW001' ? error.message : OFFLINE }
    return { data: data as T, error: null }
  } catch {
    return { data: null, error: OFFLINE }
  }
}

export interface AdminPromo extends Omit<Voucher, 'left' | 'refusal'> {
  usageLimit: number | null
  usedCount: number
  active: boolean
  /** Shown on the voucher page. Otherwise only someone who was told the code can use it. */
  isPublic: boolean
}

export const promoStates = { running: 'Đang chạy', planned: 'Chưa bắt đầu', ended: 'Hết hạn', off: 'Đang tắt' }
export const promoState = ({ active, startsAt, expiresAt }: AdminPromo, now: number): keyof typeof promoStates =>
  !active ? 'off' : expiresAt !== null && Date.parse(expiresAt) <= now ? 'ended' : startsAt !== null && Date.parse(startsAt) > now ? 'planned' : 'running'

export interface AdminFlashSale {
  id: number
  title: string
  startsAt: string
  endsAt: string
  /** Early: open to Platinum already, so it cannot be changed any more. */
  status: 'planned' | 'early' | 'running' | 'ended' | 'stopped'
  items: { bookId: string; title: string; price: number; listPrice: number; slots: number; sold: number; perUserLimit: number }[]
}

const vietnamTime = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh', dateStyle: 'short', timeStyle: 'short' })
/** For a field of the kind `datetime-local`, which has no time zone. It always means Vietnam here, wherever the admin is. */
export const toVietnamField = (iso: string) => vietnamTime.format(new Date(iso)).replace(' ', 'T')
export const fromVietnamField = (value: string) => (value ? `${value}:00+07:00` : null)

export interface Dashboard {
  collected: number
  shipping: number
  awaiting: number
  counts: Partial<Record<string, number>>
  lowStock: { bookId: string; title: string; left: number }[]
  days: { day: string; total: number }[]
  top: { bookId: string; title: string; quantity: number }[]
}

/** Address of a new book, made from its title. */
export const makeBookId = (title: string) =>
  normalizeText(title)
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 80)
    .replace(/^-|-$/g, '')

/** "3 phút trước", for orders that wait. */
export function timeSince(iso: string, now: number) {
  const minutes = Math.max(0, Math.floor((now - Date.parse(iso)) / 60_000))
  if (minutes < 1) return 'vừa xong'
  if (minutes < 60) return `${minutes} phút trước`
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)} giờ trước`
  return `${Math.floor(minutes / 60 / 24)} ngày trước`
}

/** What the courier asks for at the door. */
export const cashToCollect = ({ paymentStatus, total }: Order) => (paymentStatus === 'paid' ? 0 : total)

/** The books of several orders together, to fetch them from the shelves in one go. */
export function booksToPick(orders: Order[]) {
  const counts = new Map<string, number>()
  for (const { title, quantity } of orders.flatMap(({ lines }) => lines)) counts.set(title, (counts.get(title) ?? 0) + quantity)
  return [...counts].map(([title, quantity]) => ({ title, quantity })).sort((a, b) => a.title.localeCompare(b.title, 'vi'))
}
