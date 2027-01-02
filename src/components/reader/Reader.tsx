import { AlignVerticalSpaceAround, Bookmark, BookmarkCheck, Headphones, List, Moon, Sun } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { useShop } from '../../context/shop'
import type { Chapter, Ebook } from '../../data/ebooks'
import { findTier } from '../../data/membership'
import { isRemote } from '../../lib/supabase'
import {
  findMark,
  loadProgress,
  loadSettings,
  onReadingChanged,
  percentAt,
  progressIn,
  readReading,
  saveProgress,
  saveSettings,
  setNote,
  SIZES,
  toggleMark,
  type Mark,
  type Position,
  type ReaderSettings,
} from '../../services/reading'
import { loadManifest, playRecorded, recordedVoice, setRate, unlockAudio, type Manifest, type Silence } from '../../services/audio'
import { syncProgress } from '../../services/sync'
import { findVietnameseVoice, isSpeechSupported, narrate, waitForVoice } from '../../services/speech'
import { ListenBar } from './ListenBar'
import { MarksDrawer } from './MarksDrawer'
import './Reader.css'

const NO_VOICE =
  'Trình duyệt này chưa có giọng đọc tiếng Việt. Trên Windows, mở trang bằng Microsoft Edge; điện thoại và máy Mac thường có sẵn giọng.'

const SILENT: Record<Silence, string> = {
  denied: 'Phiên đăng nhập hoặc gói thành viên đã hết hạn. Tải lại trang để xem phần bạn được nghe.',
  missing: 'Đoạn này chưa có bản thu.',
  broken: 'Giọng đọc bị ngắt. Bấm nghe tiếp để thử lại.',
}

/** Who reads: the recordings, or else the voice of the browser. Null when there is neither. */
type Source = { manifest: Manifest } | { voice: SpeechSynthesisVoice } | null

/** The paragraph crossing this share of the screen height is the one being read. */
const READING_LINE = 0.4

/** `chapters` is only the sample when the book is not `unlocked`. */
export function Reader({ ebook, chapters, unlocked }: { ebook: Ebook; chapters: Chapter[]; unlocked: boolean }) {
  const { state, setNotice } = useShop()
  const { accountId, account } = state

  const [params, setParams] = useSearchParams()
  const { hash } = useLocation()
  const [saved] = useState(() => loadProgress(accountId, ebook.id))
  // Always as stored, because another device may add some.
  const raw = useSyncExternalStore(onReadingChanged, readReading)
  const marks = useMemo(() => progressIn(raw, accountId, ebook.id)?.marks ?? [], [raw, accountId, ebook.id])
  const [settings, setSettings] = useState(loadSettings)
  const [showMarks, setShowMarks] = useState(false)
  const [status, setStatus] = useState('')
  /** Null while the listening controls are closed. Speech starts at this place and moves on by itself. */
  const [listen, setListen] = useState<(Position & { source: Source; playing: boolean }) | null>(null)
  const [listenMessage, setListenMessage] = useState('')
  const [spoken, setSpoken] = useState<number | null>(null)

  const requested = params.has('phan') ? Number(params.get('phan')) - 1 : (saved?.chapter ?? 0)
  const chapter = chapters[requested] ? requested : 0
  const [block, setBlock] = useState(0)
  const textRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const playing = listen !== null && listen.playing && listen.chapter === chapter
  const currentBlock = playing && spoken !== null ? spoken : block
  const place: Position = { chapter, block: currentBlock }
  const percent = percentAt(chapters, place)
  const mark = findMark(marks, place)

  /** False when nothing was stored. */
  const store = useCallback(
    (at: Position, change = (stored: Mark[]) => stored) => {
      // Samples are not tracked, so a downgrade never overwrites the place in the full text.
      if (!accountId || !unlocked) return false
      const ok = saveProgress(accountId, ebook.id, {
        ...at,
        percent: percentAt(chapters, at),
        marks: change(loadProgress(accountId, ebook.id)?.marks ?? []),
      })
      if (ok) syncProgress(accountId, ebook.id)
      else setNotice('Trình duyệt không cho lưu dữ liệu nên chỗ đang đọc và dấu trang chưa được ghi.')
      return ok
    },
    [accountId, unlocked, ebook.id, chapters, setNotice],
  )

  // Open at the linked paragraph, or where this account stopped.
  const target = hash.startsWith('#d') ? Number(hash.slice(2)) : params.has('phan') ? 0 : (saved?.block ?? 0)
  useLayoutEffect(() => {
    const element = target > 0 ? document.getElementById(`d${target}`) : null
    if (!element) return
    element.scrollIntoView()
    // Web fonts arrive later and change the text height: aim again each time, until the reader takes over.
    const observer = new ResizeObserver(() => element.scrollIntoView())
    observer.observe(textRef.current!)
    const stop = new AbortController()
    stop.signal.addEventListener('abort', () => observer.disconnect())
    for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
      window.addEventListener(type, () => stop.abort(), { signal: stop.signal, passive: true })
    }
    return () => stop.abort()
  }, [chapter, target])

  const openedChapter = useRef(chapter)
  useEffect(() => {
    if (openedChapter.current === chapter) return
    openedChapter.current = chapter
    headingRef.current?.focus({ preventScroll: true })
  }, [chapter])

  useEffect(() => {
    let frame = 0
    let timer = 0
    const update = () => {
      frame = 0
      // The page may be gone by the time its last frame is drawn.
      if (!textRef.current) return
      const line = window.innerHeight * READING_LINE
      const blocks = [...textRef.current.children]
      const next = blocks.findIndex((item) => item.getBoundingClientRect().top > line)
      const current = Math.max(0, (next === -1 ? blocks.length : next) - 1)
      setBlock(current)
      clearTimeout(timer)
      timer = window.setTimeout(() => store({ chapter, block: current }), 400)
    }
    const schedule = () => {
      frame ||= requestAnimationFrame(update)
    }
    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [chapter, store])

  const changeSettings = (next: ReaderSettings) => {
    setSettings(next)
    saveSettings(next)
  }
  // The header reads the colour of the section under it on resize; larger text also moves the paragraphs.
  useEffect(() => {
    window.dispatchEvent(new Event('resize'))
  }, [settings])

  const goTo = useCallback(
    (index: number) => {
      setParams({ phan: String(index + 1) })
      setListen((now) => now && { ...now, chapter: index, block: 0 })
    },
    [setParams],
  )

  const playFrom = async (index: number) => {
    if (isRemote) unlockAudio()
    const start = (source: Source) => ({ chapter, block: index, source, playing: source !== null })
    const ofBrowser = (voice: SpeechSynthesisVoice | null) => voice && { voice }
    // Recordings exist only online, and have to be asked for.
    const known = listen?.source ?? (!isRemote && isSpeechSupported() ? ofBrowser(findVietnameseVoice()) : null)
    const first = start(known)
    setListen(first)
    if (known || !(isRemote || isSpeechSupported())) {
      setListenMessage(known ? '' : NO_VOICE)
      return
    }
    setListenMessage('Đang tìm giọng đọc…')
    const manifest = isRemote ? await loadManifest(ebook.id) : null
    const source =
      manifest && recordedVoice(manifest, settings.voice) ? { manifest } : isSpeechSupported() ? ofBrowser(await waitForVoice()) : null
    setListenMessage(source ? '' : NO_VOICE)
    // Closed or moved on while waiting: leave it at that, but for a chapter chosen meanwhile.
    setListen((now) => (now === first ? start(source) : now && !now.source ? { ...now, source, playing: source !== null } : now))
  }
  const pause = () => {
    setBlock(currentBlock)
    setListen((now) => now && { ...now, playing: false })
  }

  const recorded = listen?.source && 'manifest' in listen.source ? listen.source.manifest : null
  const recordedBy = recorded ? recordedVoice(recorded, settings.voice) : undefined
  useEffect(() => setRate(settings.rate), [settings.rate])
  // A recording changes its speed while it plays; the browser has to begin the paragraph again.
  const rate = recorded ? 1 : settings.rate
  const blocks = chapters[chapter].blocks
  const hasNext = chapter < chapters.length - 1
  useEffect(() => {
    if (!playing || !listen.source) return
    const reading = {
      blocks,
      from: listen.block,
      onBlock: (index: number) => {
        setSpoken(index)
        const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        document.getElementById(`d${index}`)?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' })
      },
      onEnd: () => {
        if (hasNext) goTo(chapter + 1)
        else {
          setListen((now) => now && { ...now, playing: false })
          setListenMessage(unlocked ? 'Bạn đã nghe hết cuốn này.' : 'Hết phần nghe thử.')
        }
      },
      onError: (reason: Silence = 'broken') => {
        setListen((now) => now && { ...now, playing: false })
        setListenMessage(SILENT[reason])
      },
    }
    return 'voice' in listen.source
      ? narrate({ ...reading, voice: listen.source.voice, rate })
      : playRecorded({ ...reading, ebookId: ebook.id, manifest: listen.source.manifest, voice: recordedBy!, chapter })
  }, [playing, listen, blocks, rate, recordedBy, chapter, hasNext, unlocked, goTo, ebook.id])

  // The buttons of the lock screen and of headphones. Set at every change, because they work with the place of now.
  const title = chapters[chapter].title
  useEffect(() => {
    if (!recorded || !('mediaSession' in navigator)) return
    navigator.mediaSession.metadata = new MediaMetadata({ title, artist: ebook.author, album: ebook.title })
    return () => {
      navigator.mediaSession.metadata = null
    }
  }, [recorded, title, ebook])
  useEffect(() => {
    if (!recorded || !('mediaSession' in navigator)) return
    const session = navigator.mediaSession
    session.setActionHandler('play', () => void playFrom(currentBlock))
    session.setActionHandler('pause', pause)
    session.setActionHandler('previoustrack', currentBlock > 0 ? () => void playFrom(currentBlock - 1) : null)
    session.setActionHandler('nexttrack', currentBlock < blocks.length - 1 ? () => void playFrom(currentBlock + 1) : null)
    return () => {
      for (const action of ['play', 'pause', 'previoustrack', 'nexttrack'] as const) session.setActionHandler(action, null)
    }
  })
  const sizeIndex = SIZES.indexOf(settings.size)
  const tool = 'grid size-11 shrink-0 place-items-center disabled:opacity-35'

  return (
    <section data-theme={settings.dark ? 'dark' : 'light'} className={settings.dark ? 'bg-ink text-paper' : ''}>
      <title>{`${ebook.title}, ${ebook.author} | BookWorld`}</title>
      <meta name="description" content={ebook.description} />

      <div className="mx-auto max-w-[44rem] px-5 pt-10 pb-20">
        <h1 tabIndex={-1} className="text-xl font-extrabold">
          {ebook.title}
          <span className="font-normal text-(--secondary)">, {ebook.author}</span>
        </h1>

        <div className="mt-4 flex flex-wrap items-center gap-y-3 border-y-2 sm:gap-x-2 border-current py-2">
          <label className="min-w-20 flex-1">
            <span className="sr-only">Chọn phần</span>
            <select
              className="min-h-11 w-full bg-transparent font-medium [&_option]:text-ink"
              value={chapter}
              onChange={(event) => goTo(Number(event.target.value))}
            >
              {chapters.map((item, index) => (
                <option key={item.title} value={index}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className={tool}
            aria-label="Chữ nhỏ hơn"
            disabled={sizeIndex === 0}
            onClick={() => changeSettings({ ...settings, size: SIZES[sizeIndex - 1] })}
          >
            <span aria-hidden="true" className="text-sm font-bold">
              A−
            </span>
          </button>
          <button
            type="button"
            className={tool}
            aria-label="Chữ lớn hơn"
            disabled={sizeIndex === SIZES.length - 1}
            onClick={() => changeSettings({ ...settings, size: SIZES[sizeIndex + 1] })}
          >
            <span aria-hidden="true" className="text-xl font-bold">
              A+
            </span>
          </button>
          <button
            type="button"
            className={`${tool} ${settings.airy ? 'bg-highlight text-ink' : ''}`}
            aria-label="Giãn dòng"
            aria-pressed={settings.airy}
            onClick={() => changeSettings({ ...settings, airy: !settings.airy })}
          >
            <AlignVerticalSpaceAround aria-hidden="true" />
          </button>
          <button
            type="button"
            className={tool}
            aria-label="Nền tối"
            aria-pressed={settings.dark}
            onClick={() => changeSettings({ ...settings, dark: !settings.dark })}
          >
            {settings.dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
          </button>
        </div>

        <h2
          ref={headingRef}
          tabIndex={-1}
          className="mt-14 mb-8 text-[clamp(1.75rem,4vw,2.75rem)] leading-tight font-extrabold tracking-[-0.02em] outline-none"
        >
          {chapters[chapter].title}
        </h2>

        <div
          ref={textRef}
          className={`reader-text ${ebook.verse ? 'reader-verse' : ''} ${settings.airy ? 'reader-airy' : ''}`}
          style={{ fontSize: settings.size }}
        >
          {chapters[chapter].blocks.map((text, index) => (
            <p
              key={index}
              id={`d${index}`}
              className={`${index === currentBlock ? 'is-current' : ''} ${findMark(marks, { chapter, block: index }) ? 'is-marked' : ''}`}
            >
              <span>{text}</span>
            </p>
          ))}
        </div>

        {unlocked ? (
          <nav aria-label="Chuyển phần" className="mt-16 flex flex-wrap justify-between gap-4">
            {chapter > 0 && (
              <button type="button" className="text-link" onClick={() => goTo(chapter - 1)}>
                Phần trước: {chapters[chapter - 1].title}
              </button>
            )}
            {chapter < chapters.length - 1 && (
              <button type="button" className="text-link ml-auto" onClick={() => goTo(chapter + 1)}>
                Phần sau: {chapters[chapter + 1].title}
              </button>
            )}
          </nav>
        ) : (
          <div className="mt-14 bg-highlight p-6 text-ink" data-theme="light">
            <h2 className="text-2xl font-extrabold tracking-tight">Hết phần đọc thử</h2>
            <p className="mt-2">Trọn cuốn mở từ gói {findTier(ebook.requiredTier).name}. Đổi gói là mô phỏng, không thu tiền.</p>
            <Link to={account ? '/membership' : '/account'} className="button mt-5">
              <span className="bw-fold">{account ? 'Xem các gói' : isRemote ? 'Đăng nhập' : 'Chọn tài khoản demo'}</span>
            </Link>
          </div>
        )}

        <p className="mt-16 text-sm text-(--secondary)">
          Tác phẩm đã hết thời hạn bảo hộ ({ebook.source.credit}). Văn bản lấy từ{' '}
          <a href={ebook.source.pages[chapter] ?? ebook.source.pages[0]} target="_blank" rel="noreferrer" className="underline underline-offset-4">
            Wikisource tiếng Việt
          </a>
          , có thể còn lỗi chép.
        </p>
      </div>

      <div
        className={`sticky bottom-0 border-t-2 border-current ${settings.dark ? 'bg-ink' : 'bg-paper'}`}
      >
        {listen && (
          <ListenBar
            hasVoice={listen.source !== null}
            recorded={recorded}
            voice={recordedBy}
            playing={playing}
            message={listenMessage}
            rate={settings.rate}
            canGoBack={currentBlock > 0}
            canGoForward={currentBlock < blocks.length - 1}
            onPlay={() => void playFrom(currentBlock)}
            onPause={pause}
            onSkip={(step) => void playFrom(currentBlock + step)}
            onRate={(next) => {
              changeSettings({ ...settings, rate: next })
              if (playing && !recorded) void playFrom(currentBlock)
            }}
            onVoice={(next) => {
              changeSettings({ ...settings, voice: next })
              if (playing) void playFrom(currentBlock)
            }}
            onClose={() => {
              setBlock(currentBlock)
              setListen(null)
            }}
          />
        )}
        <div className="mx-auto flex max-w-[44rem] items-center gap-1 px-5 py-1 sm:gap-2">
          <span className="mr-auto font-medium tabular-nums">{unlocked ? `${percent}%` : 'Đọc thử'}</span>
          {!listen && (
            <button
              type="button"
              className="flex min-h-11 items-center gap-2 px-2 font-medium"
              onClick={() => void playFrom(currentBlock)}
            >
              <Headphones aria-hidden="true" />
              Nghe
            </button>
          )}
          {accountId && unlocked ? (
            <>
              <button
                type="button"
                className="flex min-h-11 min-w-11 items-center justify-center gap-2 px-2 font-medium"
                aria-pressed={!!mark}
                onClick={() => {
                  store(place, (stored) => toggleMark(stored, place))
                  setStatus(mark ? 'Đã bỏ đánh dấu.' : 'Đã đánh dấu đoạn đang đọc.')
                }}
              >
                {mark ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />}
                <span className="max-sm:sr-only">{mark ? 'Bỏ đánh dấu' : 'Đánh dấu đoạn này'}</span>
              </button>
              <button
                type="button"
                className="flex min-h-11 items-center gap-2 px-2 font-medium"
                onClick={() => setShowMarks(true)}
              >
                <List aria-hidden="true" />
                <span className="max-sm:sr-only">Dấu trang</span> {marks.length}
              </button>
              <span role="status" className="sr-only">
                {status}
              </span>
            </>
          ) : (
            !accountId && (
              <Link to="/account" className="text-link">
                {isRemote ? 'Đăng nhập' : 'Chọn tài khoản'}
                <span className="whitespace-pre max-sm:sr-only"> để đánh dấu</span>
              </Link>
            )
          )}
        </div>
      </div>

      <MarksDrawer
        open={showMarks}
        onClose={() => setShowMarks(false)}
        chapters={chapters}
        marks={marks}
        dark={settings.dark}
        linkTo={(item) => `/ebook/${ebook.id}?phan=${item.chapter + 1}#d${item.block}`}
        onNote={(item, note) => store(place, (stored) => setNote(stored, item, note))}
        onRemove={(item) => store(place, (stored) => toggleMark(stored, item))}
      />
    </section>
  )
}
