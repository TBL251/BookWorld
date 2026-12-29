import { useEffect, useState } from 'react'
import { countdown, nextChange, untilChange, whenInWords } from '../../services/flashSale'
import type { Flash } from '../../types'

/** When the sale opens or ends, and how long that is from now. Screen readers get only the moment, not every second. */
export function Countdown({ flash, className = '' }: { flash: Flash; className?: string }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const tick = window.setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(tick)
  }, [])

  const next = nextChange(flash)
  const what =
    next === flash.endsAt
      ? 'Kết thúc'
      : flash.early
        ? 'Đang mở sớm cho gói của bạn. Mở chung'
        : next === flash.startsAt
          ? 'Mở bán'
          : 'Gói của bạn vào sớm'
  return (
    <p className={className}>
      {what} lúc {whenInWords(next, now + flash.offset)}{' '}
      <span aria-hidden="true" className="font-extrabold whitespace-nowrap tabular-nums">
        ({next === flash.endsAt ? 'còn' : 'sau'} {countdown(untilChange(flash, now))})
      </span>
    </p>
  )
}
