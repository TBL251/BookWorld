import { Pause, Play, SkipBack, SkipForward, X } from 'lucide-react'
import { RATES } from '../../services/speech'

interface ListenBarProps {
  /** Without one there is nothing to hear, and `message` says what to do. */
  hasVoice: boolean
  playing: boolean
  message: string
  rate: number
  canGoBack: boolean
  canGoForward: boolean
  onPlay: () => void
  onPause: () => void
  onSkip: (step: 1 | -1) => void
  onRate: (rate: number) => void
  onClose: () => void
}

const button = 'grid size-11 shrink-0 place-items-center disabled:opacity-35'

export function ListenBar(props: ListenBarProps) {
  const { hasVoice, playing, message, rate, canGoBack, canGoForward, onPlay, onPause, onSkip, onRate, onClose } = props

  return (
    <div role="group" aria-label="Nghe sách" className="mx-auto max-w-[44rem] border-b border-current/20 px-5 py-1">
      <div className="flex items-center gap-1">
        <button type="button" className={button} aria-label="Đoạn trước" disabled={!hasVoice || !canGoBack} onClick={() => onSkip(-1)}>
          <SkipBack aria-hidden="true" />
        </button>
        <button type="button" className={button} aria-label={playing ? 'Tạm dừng' : 'Nghe tiếp'} disabled={!hasVoice} onClick={playing ? onPause : onPlay}>
          {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
        </button>
        <button type="button" className={button} aria-label="Đoạn sau" disabled={!hasVoice || !canGoForward} onClick={() => onSkip(1)}>
          <SkipForward aria-hidden="true" />
        </button>
        <label className="ml-2 flex items-center gap-2 font-medium">
          Tốc độ
          <select
            className="min-h-11 bg-transparent font-bold [&_option]:text-ink"
            value={rate}
            onChange={(event) => onRate(Number(event.target.value))}
          >
            {RATES.map((value) => (
              <option key={value} value={value}>
                {String(value).replace('.', ',')}×
              </option>
            ))}
          </select>
        </label>
        <button type="button" className={`${button} ml-auto`} aria-label="Đóng phần nghe" onClick={onClose}>
          <X aria-hidden="true" />
        </button>
      </div>
      <p role="status" className="pb-2 text-sm font-medium empty:hidden">
        {message}
      </p>
    </div>
  )
}
