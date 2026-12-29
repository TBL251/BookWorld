import { useEffect, useState } from 'react'
import { countdown, untilChange, whenInWords } from '../../services/flashSale'
import type { Flash } from '../../types'

/** When the sale begins or ends, and how long that is from now. Screen readers get only the moment, not every second. */
export function Countdown({ flash, className = '' }: { flash: Flash; className?: string }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(tick)
  }, [])

  return (
    <p className={className}>
      {flash.running ? 'Kết thúc' : 'Mở bán'} lúc {whenInWords(flash.running ? flash.endsAt : flash.startsAt, now + flash.offset)}{' '}
      <span aria-hidden="true" className="font-extrabold whitespace-nowrap tabular-nums">
        ({flash.running ? 'còn' : 'sau'} {countdown(untilChange(flash, now))})
      </span>
    </p>
  )
}
