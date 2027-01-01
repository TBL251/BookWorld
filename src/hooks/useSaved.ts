import { useEffect, useRef, useState } from 'react'

/** What to say about something that is saved while it is typed: that it is, once the visitor pauses, or at once that it is not. */
export function useSaved() {
  const [message, setMessage] = useState('')
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  const report = (ok: boolean) => {
    clearTimeout(timer.current)
    setMessage(ok ? '' : 'Chưa lưu được.')
    if (ok) timer.current = window.setTimeout(() => setMessage('Đã lưu.'), 1000)
  }
  return [message, report] as const
}
