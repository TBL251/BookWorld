import { findTier, type TierId } from '../data/membership'
import { getSupabase, isRemote } from '../lib/supabase'
import { isRecord, readRecord, writeRecord } from './localRecord'
import { dayOf } from './tracker'

export interface Quota {
  used: number
  /** Null means no limit. */
  limit: number | null
}

export type QuotaResult = { ok: true; quota: Quota } | { ok: false; error: string }

const KEY = 'bookworld:assistant:v1'
const USED_UP = 'Bạn đã dùng hết lượt hỏi hôm nay. Lượt mới có sau 0 giờ, hoặc đổi gói để hỏi thêm.'
const FAILED = 'Chưa hỏi được. Kiểm tra kết nối mạng rồi thử lại; lượt của bạn chưa bị trừ.'

/** Changing the tier keeps the questions already used today. */
export function localQuota(accountId: string, tier: TierId, spend: boolean, now: Date): QuotaResult {
  const all = readRecord(KEY)
  const saved = all[accountId]
  const day = dayOf(now)
  const used = isRecord(saved) && saved.day === day && Number.isInteger(saved.used) ? (saved.used as number) : 0
  const limit = findTier(tier).questions
  if (!spend) return { ok: true, quota: { used, limit } }
  if (limit !== null && used >= limit) return { ok: false, error: USED_UP }
  writeRecord(KEY, { ...all, [accountId]: { day, used: used + 1 } })
  return { ok: true, quota: { used: used + 1, limit } }
}

/** Reads today's count, or takes one question from it when `spend` is true. */
export async function askQuota(accountId: string, tier: TierId, spend: boolean): Promise<QuotaResult> {
  if (!isRemote) return localQuota(accountId, tier, spend, new Date())
  try {
    const { data, error } = await (await getSupabase()).rpc('ask_assistant', { p_spend: spend })
    if (error) return { ok: false, error: error.code === 'BW001' ? error.message : FAILED }
    return { ok: true, quota: data as Quota }
  } catch {
    return { ok: false, error: FAILED }
  }
}
