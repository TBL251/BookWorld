import { useEffect, useRef } from 'react'

/** For the first field of a form that has been asked for: it takes the focus and comes into view. With `autoFocus` alone Safari stays where it was. */
export function useFirstField(wanted: boolean) {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    if (!wanted) return
    ref.current!.focus({ preventScroll: true })
    ref.current!.scrollIntoView({ block: 'nearest' })
  }, [wanted])
  return ref
}
