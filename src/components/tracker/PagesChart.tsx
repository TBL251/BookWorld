import { formatNumber } from '../../services/pricing'
import type { totalsByDay } from '../../services/tracker'
import { DayChart } from '../ui/DayChart'

export function PagesChart({ days, today }: { days: ReturnType<typeof totalsByDay>; today: string }) {
  return (
    <DayChart
      days={days.map(({ date, pages }) => ({ date, value: pages }))}
      today={today}
      columns={[
        { name: 'Trang', texts: days.map(({ pages }) => formatNumber(pages)), unit: 'trang' },
        { name: 'Phút', texts: days.map(({ minutes }) => formatNumber(minutes)), unit: 'phút' },
      ]}
    />
  )
}
