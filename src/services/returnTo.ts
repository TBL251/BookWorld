const KEY = 'bookworld:return-to'
const LIFE = 30 * 60_000

interface Place {
  path: string
  /** Completes "Đăng nhập hoặc tạo tài khoản …". */
  reason: string
}

/**
 * Where to go back to after signing in. It is kept in this tab, so it survives the way through Google, and not in the
 * address, so no link can send anyone elsewhere.
 */
export function rememberPlace(path: string, reason: string, now = Date.now()) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ path, reason, at: now }))
  } catch {
    // The browser stores nothing: the visitor stays on the account page after signing in.
  }
}

export function peekPlace(now = Date.now()): Place | null {
  try {
    const { path, reason, at } = JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Partial<Place & { at: number }>
    const inside = typeof path === 'string' && /^\/(?![/\\])/.test(path)
    return inside && typeof reason === 'string' && now - Number(at) < LIFE ? { path, reason } : null
  } catch {
    return null
  }
}

export function takePlace(now = Date.now()): Place | null {
  const place = peekPlace(now)
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Nothing was stored either.
  }
  return place
}
