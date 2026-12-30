import { useLayoutEffect, type DependencyList } from 'react'

type Motion = typeof import('../lib/motion')

let motion: Motion | undefined

/**
 * Runs an animation set-up with GSAP and Lenis. They are fetched after the page has been drawn, so everything must
 * look right without them. Once they are there, set-ups run at once, as in a layout effect. `onFail` is for a part
 * that makes room for its scene beforehand: the download has failed, so there will be none.
 */
export function useMotion(setUp: (motion: Motion) => (() => void) | undefined, deps: DependencyList, onFail?: () => void) {
  useLayoutEffect(() => {
    let cancelled = false
    let cleanUp: (() => void) | undefined
    if (motion) cleanUp = setUp(motion)
    else {
      void import('../lib/motion').then(
        (loaded) => {
          motion = loaded
          if (!cancelled) cleanUp = setUp(loaded)
        },
        () => {
          if (!cancelled) onFail?.()
        },
      )
    }
    return () => {
      cancelled = true
      cleanUp?.()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the caller lists them
  }, deps)
}
