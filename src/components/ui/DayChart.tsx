import { useState } from 'react'
import { formatNumber } from '../../services/pricing'

interface DayChartProps {
  /** The height of each bar. `date` is a calendar day, YYYY-MM-DD. */
  days: { date: string; value: number }[]
  today: string
  /** Columns of the table. The tooltip shows the same texts, followed by `unit`; the first one stands out. */
  columns: { name: string; texts: string[]; unit?: string }[]
  formatAxis?: (value: number) => string
}

const HEIGHT = 200
const weekday = new Intl.DateTimeFormat('vi-VN', { weekday: 'short', timeZone: 'UTC' })
const fullDay = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric', timeZone: 'UTC' })

/** Smallest round number, 1, 2 or 5 times a power of ten, that fits two equal steps above `value`. */
function axisTop(value: number) {
  const power = 10 ** Math.floor(Math.log10(Math.max(value, 10)))
  return [1, 2, 5, 10].map((step) => step * power).find((top) => top >= value)!
}

/** One bar per day of a week or a month. The table below it carries the same numbers for keyboard and screen readers. */
export function DayChart({ days, today, columns, formatAxis = formatNumber }: DayChartProps) {
  const [active, setActive] = useState<number | null>(null)
  const top = axisTop(Math.max(...days.map((day) => day.value)))
  const slot = 100 / days.length
  const isWeek = days.length === 7
  const shown = active === null ? null : days[active]

  return (
    <figure>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2">
        <div className="relative min-w-10 text-right text-sm text-muted tabular-nums" style={{ height: HEIGHT }} aria-hidden="true">
          {[top, top / 2, 0].map((value) => (
            <span key={value} className="absolute right-0 -translate-y-1/2" style={{ top: HEIGHT * (1 - value / top) }}>
              {formatAxis(value)}
            </span>
          ))}
        </div>
        <div className="relative" onPointerLeave={() => setActive(null)}>
          <svg width="100%" height={HEIGHT} aria-hidden="true" className="block">
            {[0.5, HEIGHT / 2].map((y) => (
              <line key={y} x1="0" x2="100%" y1={y} y2={y} stroke="var(--color-ink)" strokeOpacity="0.14" />
            ))}
            {days.map((day, index) => {
              const height = (day.value / top) * HEIGHT
              return (
                <g key={day.date} onPointerEnter={() => setActive(index)} onPointerDown={() => setActive(index)}>
                  {/* The whole column reacts, not only the bar. */}
                  <rect x={`${index * slot}%`} width={`${slot}%`} height={HEIGHT} fill="var(--color-ink)" fillOpacity={active === index ? 0.06 : 0} />
                  {/* Four extra pixels below the baseline hide the lower rounded corners. */}
                  {day.value > 0 && (
                    <rect
                      x={`${(index + (isWeek ? 0.3 : 0.18)) * slot}%`}
                      width={`${slot * (isWeek ? 0.4 : 0.64)}%`}
                      y={HEIGHT - height}
                      height={height + 4}
                      rx="4"
                      fill="var(--color-indigo)"
                      className="day-bar"
                      style={{ animationDelay: `${(index / days.length) * 350}ms` }}
                    />
                  )}
                </g>
              )
            })}
          </svg>
          <div className="h-0.5 bg-ink" />
          {shown && (
            <p
              className="pointer-events-none absolute -top-2 z-10 -translate-y-full bg-ink px-3 py-1.5 text-sm whitespace-nowrap text-paper"
              style={active! < days.length / 2 ? { left: `${active! * slot}%` } : { right: `${100 - (active! + 1) * slot}%` }}
            >
              {columns.map(({ name, texts, unit }, index) => (
                <span key={name} className={index === 0 ? 'font-bold' : ''}>
                  {index > 0 && ', '}
                  {texts[active!]}
                  {unit && ` ${unit}`}
                </span>
              ))}
              <br />
              {fullDay.format(new Date(shown.date))}
            </p>
          )}
          <div className="flex text-sm" aria-hidden="true">
            {days.map((day, index) => {
              const label = isWeek
                ? weekday.format(new Date(day.date))
                : index === 0 || (index + 1) % 5 === 0
                  ? String(index + 1)
                  : ''
              return (
                <span
                  key={day.date}
                  className={`flex justify-center pt-1.5 whitespace-nowrap ${day.date === today ? 'font-bold' : 'text-muted'}`}
                  style={{ width: `${slot}%` }}
                >
                  {/* On the narrowest phones seven times "Thứ" does not fit side by side. */}
                  {label.startsWith('Thứ ') && <span className="whitespace-pre max-[389px]:hidden">Thứ </span>}
                  {label.replace('Thứ ', '')}
                </span>
              )
            })}
          </div>
        </div>
      </div>
      <details className="mt-3">
        <summary className="min-h-11 cursor-pointer py-2.5 font-medium underline underline-offset-4">Xem dạng bảng</summary>
        <table className="mt-2 w-full max-w-md text-left tabular-nums">
          <thead>
            <tr className="border-b-2 border-ink">
              <th scope="col" className="py-2">Ngày</th>
              {columns.map(({ name }) => (
                <th key={name} scope="col" className="py-2 text-right">{name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {days.map((day, index) => (
              <tr key={day.date} className="border-b border-ink/15">
                <th scope="row" className="py-1.5 font-normal">{fullDay.format(new Date(day.date))}</th>
                {columns.map(({ name, texts }) => (
                  <td key={name} className="py-1.5 text-right">{texts[index]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}
