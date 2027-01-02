import { useEffect, type RefObject } from 'react'

/** For a line of buttons that is swiped on a narrow screen: brings the chosen one to the middle whenever `chosen` changes. */
export function useCentred(ref: RefObject<HTMLElement | null>, chosen: string) {
  useEffect(() => {
    const line = ref.current!
    const button = line.querySelector<HTMLElement>('[aria-current=page], [aria-pressed=true]')
    if (button) line.scrollLeft = button.offsetLeft - (line.clientWidth - button.offsetWidth) / 2
  }, [ref, chosen])
}
