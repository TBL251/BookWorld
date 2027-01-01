import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  isGoogleEnabled,
  sendCode,
  setPassword,
  signInWithEmailOtp,
  signInWithGoogle,
  signUp,
  TOO_SOON,
  verifyCode,
  type AuthResult,
  type CodeType,
} from '../../services/auth'

type Step = 'signin' | 'signup' | 'forgot' | 'code' | 'password'

const titles: Record<Step, string> = {
  signin: 'Đăng nhập',
  signup: 'Tạo tài khoản',
  forgot: 'Quên mật khẩu',
  code: 'Nhập mã OTP trong email',
  password: 'Đặt mật khẩu mới',
}
const RESEND_SECONDS = 60

interface AuthFormsProps {
  /** Keeps this form mounted while completing recovery or 2-step email OTP login. */
  onRecovering: (recovering: boolean) => void
}

export function AuthForms({ onRecovering }: AuthFormsProps) {
  const [params] = useSearchParams()
  const [step, setStep] = useState<Step>('signin')
  const [email, setEmail] = useState('')
  const [codeType, setCodeType] = useState<CodeType>('signup')
  const [error, setError] = useState(params.has('error') ? 'Chưa đăng nhập được bằng Google. Thử lại, hoặc dùng email.' : '')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(0)
  /** No code could be sent just now. One from before may still be in the inbox. */
  const [unsent, setUnsent] = useState(false)
  const [google, setGoogle] = useState(false)
  const [mismatch, setMismatch] = useState(false)
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    let current = true
    void isGoogleEnabled().then((enabled) => current && setGoogle(enabled))
    return () => {
      current = false
    }
  }, [])

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  const go = (next: Step) => {
    setStep(next)
    setError('')
    setInfo('')
    setUnsent(false)
    setMismatch(false)
  }

  const shownStep = useRef(step)
  useEffect(() => {
    if (shownStep.current === step) return
    shownStep.current = step
    headingRef.current?.focus()
  }, [step])

  const askForCode = (type: CodeType) => {
    setCodeType(type)
    setWait(RESEND_SECONDS)
    go('code')
  }

  /** The place for a code, also when no new one could be sent because there has just been one. */
  const goOn = (type: CodeType, { error: failed, code }: AuthResult) => {
    if (failed && code !== TOO_SOON) return
    askForCode(type)
    setError(failed)
    setUnsent(failed !== '')
  }

  const run = async (work: () => Promise<AuthResult>) => {
    setBusy(true)
    setError('')
    const outcome = await work().catch(() => ({ error: 'Chưa kết nối được máy chủ. Kiểm tra mạng rồi thử lại.' }) as AuthResult)
    setBusy(false)
    setError(outcome.error)
    return outcome
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const read = (name: string) => String(data.get(name) ?? '')
    if (data.has('confirm') && read('confirm') !== read('password')) {
      setMismatch(true)
      event.currentTarget.querySelector<HTMLInputElement>('[name=confirm]')!.focus()
      return
    }
    const address = step === 'code' || step === 'password' ? email : read('email').trim()
    setEmail(address)

    if (step === 'signin') {
      // Hold the form so the brief session between password check and local signOut never flashes the account page.
      onRecovering(true)
      const outcome = await run(() => signInWithEmailOtp(address, read('password')))
      onRecovering(false)
      if (outcome.code === 'email_not_confirmed') {
        askForCode('signup')
        const sent = await run(() => sendCode(address, 'signup'))
        setUnsent(sent.error !== '')
        if (sent.error && sent.code !== TOO_SOON) setWait(0)
      } else {
        goOn('email', outcome)
      }
    } else if (step === 'signup') {
      if (!(await run(() => signUp(address, read('password')))).error) askForCode('signup')
    } else if (step === 'forgot') {
      goOn('recovery', await run(() => sendCode(address, 'recovery')))
    } else if (step === 'code') {
      if (codeType === 'recovery') onRecovering(true)
      const { error: failed } = await run(() => verifyCode(address, read('code').replace(/\s/g, ''), codeType))
      if (codeType === 'recovery') {
        if (failed) onRecovering(false)
        else go('password')
      }
    } else if (!(await run(() => setPassword(read('password')))).error) {
      onRecovering(false)
    }
  }

  const link = (next: Step, label: string) => (
    <button type="button" className="text-link" onClick={() => go(next)}>
      {label}
    </button>
  )

  return (
    <div className="mt-8 max-w-md">
      <h2 ref={headingRef} tabIndex={-1} className="text-2xl font-extrabold tracking-tight outline-none">
        {titles[step]}
      </h2>

      {google && (step === 'signin' || step === 'signup') && (
        <>
          <button
            type="button"
            className="mt-5 flex min-h-14 w-full items-center justify-center gap-3 border-[1.5px] border-ink bg-white font-bold hover:bg-paper"
            disabled={busy}
            onClick={() => void run(signInWithGoogle)}
          >
            <svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z" />
              <path fill="#4285F4" d="M47 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6C44.3 38 47 31.9 47 24.6z" />
              <path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2L2.6 13.2a24 24 0 0 0 0 21.6z" />
              <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.5 42.6 14.6 48 24 48z" />
            </svg>
            Tiếp tục với Google
          </button>
          <p className="mt-5 text-center text-muted">hoặc dùng email</p>
        </>
      )}

      <form key={step} onSubmit={(event) => void submit(event)}>
        {step === 'code' ? (
          <>
            <p className="mt-3" hidden={unsent}>
              {codeType === 'email'
                ? `Mã xác thực đăng nhập gồm 6 chữ số đã được gửi tới ${email}.`
                : codeType === 'signup'
                  ? `Nếu ${email} chưa có tài khoản, mã gồm 6 chữ số đã được gửi tới đó.`
                  : `Nếu ${email} có tài khoản, mã gồm 6 chữ số đã được gửi tới đó.`}{' '}
              Không thấy thư thì xem mục Thư rác.
            </p>
            <label className="mt-5 block font-medium">
              Mã 6 chữ số
              <input
                name="code"
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="\s*(\d\s*){6}"
                title="Mã gồm 6 chữ số"
                className="field mt-1 text-2xl font-bold tracking-[0.3em] tabular-nums"
              />
            </label>
          </>
        ) : (
          step !== 'password' && (
            <label className="mt-5 block font-medium">
              Email
              <input name="email" type="email" required autoComplete="email" defaultValue={email} className="field mt-1" />
            </label>
          )
        )}
        {(step === 'signin' || step === 'signup' || step === 'password') && (
          <label className="mt-5 block font-medium">
            {step === 'signin' ? 'Mật khẩu' : 'Mật khẩu, ít nhất 8 ký tự'}
            <input
              name="password"
              type="password"
              required
              minLength={step === 'signin' ? undefined : 8}
              maxLength={72}
              autoComplete={step === 'signin' ? 'current-password' : 'new-password'}
              className="field mt-1"
            />
          </label>
        )}
        {(step === 'signup' || step === 'password') && (
          <div className="mt-5">
            <label htmlFor="confirm" className="font-medium">
              Nhập lại mật khẩu
            </label>
            <input
              id="confirm"
              name="confirm"
              type="password"
              required
              maxLength={72}
              autoComplete="new-password"
              aria-invalid={mismatch || undefined}
              aria-describedby={mismatch ? 'confirm-error' : undefined}
              className="field mt-1"
              onChange={() => setMismatch(false)}
            />
            {mismatch && (
              <p id="confirm-error" className="mt-1 text-sm font-medium text-error">
                Hai mật khẩu chưa giống nhau.
              </p>
            )}
          </div>
        )}
        {step === 'signup' && (
          <p className="mt-4 text-sm text-muted">
            BookWorld là website minh họa. Email, tên, địa chỉ và đơn thử của bạn được lưu trên Supabase để đăng nhập ở máy
            khác. Đừng dùng lại mật khẩu của tài khoản quan trọng. Bạn xóa được tài khoản và mọi dữ liệu bất cứ lúc nào.
          </p>
        )}

        <p role="alert" className="mt-4 font-medium text-error empty:hidden">
          {error}
        </p>
        <button type="submit" className="button mt-5 w-full" disabled={busy}>
          <span className="bw-fold">
            {busy
              ? 'Đang gửi…'
              : { signin: 'Tiếp tục & gửi mã OTP', signup: 'Gửi mã xác nhận', forgot: 'Gửi mã', code: 'Xác nhận', password: 'Lưu mật khẩu' }[step]}
          </span>
        </button>
      </form>

      <p role="status" className="mt-2 font-medium empty:hidden">
        {info}
      </p>
      <div className="mt-3 flex flex-wrap gap-x-6">
        {step === 'signin' && (
          <>
            {link('signup', 'Tạo tài khoản')}
            {link('forgot', 'Quên mật khẩu')}
          </>
        )}
        {(step === 'signup' || step === 'forgot' || step === 'code') && link('signin', 'Quay lại đăng nhập')}
        {step === 'code' && (
          <button
            type="button"
            className="text-link disabled:text-muted disabled:no-underline"
            disabled={wait > 0 || busy}
            onClick={async () => {
              if (!(await run(() => sendCode(email, codeType))).error) {
                setInfo('Đã gửi mã mới.')
                setUnsent(false)
                setWait(RESEND_SECONDS)
              }
            }}
          >
            {wait > 0 ? `Gửi lại mã sau ${wait} giây` : 'Gửi lại mã'}
          </button>
        )}
      </div>
    </div>
  )
}
