import { useState, type FormEvent } from 'react'
import { useShop } from '../../context/shop'
import { sendCode, TOO_SOON, verifyCode, type AuthResult } from '../../services/auth'
import { CodeField } from '../account/CodeField'

/**
 * The server lets an admin in only after a code from the email, a password alone is not enough. Everyone who is signed in
 * sees this: who is an admin comes out with the code, so that a stolen password does not tell.
 */
export function AdminCode({ email }: { email: string }) {
  const { refresh } = useShop()
  const [asked, setAsked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const run = async (work: () => Promise<AuthResult>) => {
    setBusy(true)
    setError('')
    const outcome = await work().catch(() => ({ error: 'Chưa kết nối được máy chủ. Kiểm tra mạng rồi thử lại.' }) as AuthResult)
    setError(outcome.error)
    setBusy(false)
    return outcome
  }

  const send = async () => {
    const { error: failed, code } = await run(() => sendCode(email, 'email'))
    // One from a moment ago may still be in the inbox.
    if (!failed || code === TOO_SOON) setAsked(true)
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const token = String(new FormData(event.currentTarget).get('code')).replace(/\s/g, '')
    void run(async () => {
      const outcome = await verifyCode(email, token, 'email')
      if (outcome.error) return outcome
      // Still the same person, so nothing is loaded by itself. An admin has the page instead of this form afterwards.
      return { error: (await refresh()) ? 'Tài khoản này không có quyền quản trị.' : '' }
    })
  }

  return (
    <div className="mt-4 max-w-[40.6em]">
      <p className="text-lg">Trang này chỉ dành cho người quản trị. Nếu bạn là quản trị viên, lấy mã qua email để mở.</p>
      <button type="button" className="text-link mt-2 text-left break-all" disabled={busy} onClick={() => void send()}>
        {asked ? 'Gửi lại mã' : `Gửi mã tới ${email}`}
      </button>
      {asked && (
        <form className="max-w-md" onSubmit={submit}>
          <CodeField autoFocus />
          <button type="submit" className="button mt-5" disabled={busy}>
            <span className="bw-fold">Mở trang quản trị</span>
          </button>
        </form>
      )}
      <p role="alert" className="mt-4 font-medium text-error empty:hidden">
        {error}
      </p>
    </div>
  )
}
