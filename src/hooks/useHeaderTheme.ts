import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

type Theme = 'light' | 'dark'

/** Theme of the section currently under the header. Sections without data-theme are light. */
export function useHeaderTheme(header: React.RefObject<HTMLElement | null>) {
  const [theme, setTheme] = useState<Theme>('light')
  const { pathname } = useLocation()

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const { canvas } = document.documentElement.dataset
      if (canvas) return setTheme(canvas as Theme)
      const line = header.current!.getBoundingClientRect().bottom
      const covered = [...document.querySelectorAll<HTMLElement>('section[data-theme], footer[data-theme]')].find((section) => {
        const { top, bottom } = section.getBoundingClientRect()
        return top <= line && bottom > line
      })
      setTheme((covered?.dataset.theme as Theme | undefined) ?? 'light')
    }
    const schedule = () => {
      frame ||= requestAnimationFrame(update)
    }
    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [header, pathname])

  return theme
}
