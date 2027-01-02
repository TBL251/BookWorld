import { useCallback, useEffect, useRef, useState } from 'react'
import { callAdmin } from '../services/admin'

/** Loads one admin function, again when the visitor returns to the tab. Pass `args` that keep their identity. */
export function useAdminData<T>(name: `admin_${string}`, args?: Record<string, unknown>) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState('')
  /** When the data came. */
  const [at, setAt] = useState<string | null>(null)
  const latest = useRef(0)

  const reload = useCallback(async () => {
    const call = ++latest.current
    const result = await callAdmin<T>(name, args)
    // A slower answer to an earlier question must not replace a newer one.
    if (call !== latest.current) return
    setError(result.error ?? '')
    if (result.error) return
    setData(result.data)
    setAt(new Date().toISOString())
  }, [name, args])

  useEffect(() => {
    const start = window.setTimeout(() => void reload())
    const onVisible = () => {
      if (document.visibilityState === 'visible') void reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearTimeout(start)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [reload])

  return { data, setData, error, at, reload }
}
