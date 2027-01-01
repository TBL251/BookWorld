import type { AuthError } from '@supabase/supabase-js'
import { getSupabase } from '../lib/supabase'

/** A code was sent a moment ago, or all emails of this hour are used up: the service answers both in the same way. */
export const TOO_SOON = 'over_email_send_rate_limit'

const messages: Record<string, string> = {
  invalid_credentials: 'Email hoặc mật khẩu chưa đúng.',
  email_not_confirmed: 'Email này chưa xác nhận. Nhập mã vừa được gửi lại cho bạn.',
  otp_expired: 'Mã không đúng hoặc đã hết hạn. Kiểm tra lại, hoặc gửi mã mới.',
  weak_password: 'Mật khẩu quá dễ đoán. Dùng ít nhất 8 ký tự và khó đoán hơn.',
  same_password: 'Mật khẩu mới phải khác mật khẩu cũ.',
  email_address_invalid: 'Email này không dùng được. Kiểm tra lại chính tả.',
  [TOO_SOON]: 'Chưa gửi được mã mới. Nếu bạn vừa nhận mã thì dùng mã đó, nếu chưa thì chờ ít phút rồi gửi lại.',
  over_request_rate_limit: 'Bạn thử quá nhiều lần. Chờ vài phút rồi thử lại.',
  user_banned: 'Tài khoản này đang bị khóa.',
}

export interface AuthResult {
  /** Empty when it worked. */
  error: string
  code?: string
}

const result = (error: AuthError | null): AuthResult =>
  error
    ? { error: messages[error.code ?? ''] ?? 'Chưa thực hiện được. Kiểm tra kết nối mạng rồi thử lại.', code: error.code }
    : { error: '' }

export type CodeType = 'signup' | 'recovery' | 'email'

export async function signUp(email: string, password: string) {
  return result((await (await getSupabase()).auth.signUp({ email, password })).error)
}

/**
 * Verifies email + password, clears the temporary session, then emails a 6-digit login OTP.
 * shortcut: password check + local signOut runs on the client, upgrade to a server/Edge Function if strict server-side 2FA is needed.
 */
export async function signInWithEmailOtp(email: string, password: string): Promise<AuthResult> {
  const { auth } = await getSupabase()
  const checked = await auth.signInWithPassword({ email, password })
  if (checked.error) return result(checked.error)
  await auth.signOut({ scope: 'local' })
  return sendCode(email, 'email')
}

export async function sendCode(email: string, type: CodeType) {
  const { auth } = await getSupabase()
  if (type === 'signup') return result((await auth.resend({ email, type })).error)
  if (type === 'recovery') return result((await auth.resetPasswordForEmail(email)).error)
  return result((await auth.signInWithOtp({ email, options: { shouldCreateUser: false } })).error)
}

export async function verifyCode(email: string, token: string, type: CodeType) {
  return result((await (await getSupabase()).auth.verifyOtp({ email, token, type })).error)
}

export async function setPassword(password: string) {
  return result((await (await getSupabase()).auth.updateUser({ password })).error)
}

/** Leaves the site; Google sends the visitor back to the account page. */
export async function signInWithGoogle() {
  const { auth } = await getSupabase()
  return result(
    (await auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/account` } })).error,
  )
}

/** The button is hidden until Google is switched on in the Supabase project. */
export async function isGoogleEnabled() {
  try {
    const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
    })
    const settings = (await response.json()) as { external?: { google?: boolean } }
    return settings.external?.google === true
  } catch {
    return false
  }
}
