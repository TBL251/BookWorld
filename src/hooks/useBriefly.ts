import { useEffect, useRef, useState } from 'react'

/** A value that goes back to null by itself after that many milliseconds. Showing another one starts the time again. */
export function useBriefly<T>(time: number) {
  const [value, setValue] = useState<T | null>(null)
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  const show = (next: T | null) => {
    clearTimeout(timer.current)
    setValue(next)
    if (next !== null) timer.current = window.setTimeout(() => setValue(null), time)
  }
  return [value, show] as const
}
