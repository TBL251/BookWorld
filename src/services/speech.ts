/** Speech engines cut off long texts, so each paragraph is spoken in pieces of about this many letters. */
const MAX_LENGTH = 180

export const RATES = [0.85, 1, 1.25, 1.5]

/** The recorded voices, see audio.ts. Here, because the first page reads the settings and never plays anything. */
export const VOICES = [
  { id: 'nu-bac', name: 'Nữ miền Bắc' },
  { id: 'nam-bac', name: 'Nam miền Bắc' },
  { id: 'nu-nam', name: 'Nữ miền Nam' },
  { id: 'nam-nam', name: 'Nam miền Nam' },
]

/** Separators such as "* * *" have nothing to say. */
export const isSpeakable = (text: string) => /\p{L}/u.test(text)

/** Splits at sentence ends, then commas, then spaces. Every word is kept, in order. */
export function splitForSpeech(text: string): string[] {
  const pieces: string[] = []
  let rest = text.replace(/\s+/g, ' ').trim()
  while (rest.length > MAX_LENGTH) {
    const head = rest.slice(0, MAX_LENGTH)
    const at = [/^.*[.!?…]["”)]?(?=\s)/u, /^.*[,;:](?=\s)/u, /^.*(?=\s)/u].map((end) => head.match(end)?.[0].length ?? 0)
    // A sentence end very early in the piece would leave the voice stuttering.
    const cut = at.find((length) => length > MAX_LENGTH / 4) ?? MAX_LENGTH
    pieces.push(rest.slice(0, cut).trim())
    rest = rest.slice(cut).trim()
  }
  if (rest) pieces.push(rest)
  return pieces
}

export const isSpeechSupported = () => 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window

export const findVietnameseVoice = () =>
  window.speechSynthesis.getVoices().find((voice) => /^vi\b/i.test(voice.lang.replace('_', '-'))) ?? null

/** Browsers may list their voices only a moment after the first request. */
export function waitForVoice(): Promise<SpeechSynthesisVoice | null> {
  const ready = findVietnameseVoice()
  if (ready) return Promise.resolve(ready)
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer)
      window.speechSynthesis.removeEventListener('voiceschanged', check)
      resolve(findVietnameseVoice())
    }
    const check = () => findVietnameseVoice() && finish()
    const timer = setTimeout(finish, 1500)
    window.speechSynthesis.addEventListener('voiceschanged', check)
  })
}

interface Narration {
  blocks: string[]
  from: number
  voice: SpeechSynthesisVoice
  rate: number
  onBlock: (index: number) => void
  onEnd: () => void
  onError: () => void
}

/** Speaks from one paragraph to the end. Returns a function that stops it. */
export function narrate({ blocks, from, voice, rate, onBlock, onEnd, onError }: Narration): () => void {
  const { speechSynthesis } = window
  let active = true
  // Some browsers drop the end event of an utterance nobody refers to.
  let current: SpeechSynthesisUtterance | null = null

  const speakBlock = (index: number) => {
    if (index >= blocks.length) {
      onEnd()
      return
    }
    if (!isSpeakable(blocks[index])) {
      speakBlock(index + 1)
      return
    }
    onBlock(index)
    const pieces = splitForSpeech(blocks[index])
    const speakPiece = (piece: number) => {
      if (!active) return
      if (piece === pieces.length) {
        speakBlock(index + 1)
        return
      }
      current = new SpeechSynthesisUtterance(pieces[piece])
      current.voice = voice
      current.lang = voice.lang
      current.rate = rate
      current.onend = () => speakPiece(piece + 1)
      current.onerror = () => {
        if (active) onError()
      }
      speechSynthesis.speak(current)
    }
    speakPiece(0)
  }

  speechSynthesis.cancel()
  speakBlock(from)
  return () => {
    active = false
    current = null
    speechSynthesis.cancel()
  }
}
