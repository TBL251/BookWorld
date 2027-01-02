import { Pause, Play, SkipBack, SkipForward, X } from 'lucide-react'
import type { Manifest } from '../../services/audio'
import { RATES, VOICES } from '../../services/speech'

interface ListenBarProps {
  /** Without one there is nothing to hear, and `message` says what to do. */
  hasVoice: boolean
  /** Null when the browser reads. Otherwise `voice` is the one that is heard. */
  recorded: Manifest | null
  voice: string | undefined
  playing: boolean
  message: string
  rate: number
  canGoBack: boolean
  canGoForward: boolean
  onPlay: () => void
  onPause: () => void
  onSkip: (step: 1 | -1) => void
  onRate: (rate: number) => void
  onVoice: (voice: string) => void
  onClose: () => void
}

const select = 'min-h-11 min-w-0 bg-transparent font-bold [&_option]:text-ink'
const button = 'grid size-11 shrink-0 place-items-center disabled:opacity-35'

export function ListenBar(props: ListenBarProps) {
  const { hasVoice, recorded, voice, playing, message, rate, canGoBack, canGoForward, onPlay, onPause, onSkip, onRate, onVoice, onClose } = props
  const speed = (
    <label className="flex items-center gap-2 font-medium whitespace-nowrap">
      Tốc độ
      <select className={select} value={rate} onChange={(event) => onRate(Number(event.target.value))}>
        {RATES.map((value) => (
          <option key={value} value={value}>
            {String(value).replace('.', ',')}×
          </option>
        ))}
      </select>
    </label>
  )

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
        {recorded ? <span className="ml-2 text-sm">Giọng đọc AI</span> : <span className="ml-2">{speed}</span>}
        <button type="button" className={`${button} ml-auto`} aria-label="Đóng phần nghe" onClick={onClose}>
          <X aria-hidden="true" />
        </button>
      </div>
      {recorded && (
        <div className="flex items-center justify-between gap-3 pl-2 sm:justify-start sm:gap-8">
          <label className="flex min-w-0 items-center font-medium">
            <span className="sr-only">Giọng đọc</span>
            <select className={`${select} w-full`} value={voice} onChange={(event) => onVoice(event.target.value)}>
              {VOICES.map(({ id, name }) => (
                <option key={id} value={id} disabled={!recorded.voices[id]}>
                  {recorded.voices[id] ? name : `${name} (đang cập nhật)`}
                </option>
              ))}
            </select>
          </label>
          {speed}
        </div>
      )}
      <p role="status" className="pb-2 text-sm font-medium empty:hidden">
        {message}
      </p>
    </div>
  )
}
