import type { Page } from '@playwright/test'

/** A pretend speech engine: each piece "takes" `ms`, and everything said is recorded. Voices are known `late` ms after they are first asked for. */
export const fakeSpeech = (page: Page, { ms = 250, lang = 'vi-VN', late = 0 } = {}) =>
  page.addInitScript(
    ({ ms, lang, late }) => {
      let known = late === 0
      let asked = false
      const said: { text: string; rate: number }[] = []
      let timer = 0
      class Utterance {
        rate = 1
        onend?: () => void
        text: string
        constructor(text: string) {
          this.text = text
        }
      }
      const engine = Object.assign(new EventTarget(), {
        getVoices: () => {
          if (!known && !asked) {
            asked = true
            setTimeout(() => {
              known = true
              engine.dispatchEvent(new Event('voiceschanged'))
            }, late)
          }
          return known ? [{ lang, name: 'Giả' }] : []
        },
        cancel: () => clearTimeout(timer),
        speak: (utterance: Utterance) => {
          said.push({ text: utterance.text, rate: utterance.rate })
          timer = window.setTimeout(() => utterance.onend?.(), ms)
        },
      })
      Object.defineProperty(window, 'speechSynthesis', { value: engine })
      Object.assign(window, { SpeechSynthesisUtterance: Utterance, said })
    },
    { ms, lang, late },
  )
export const said = (page: Page) => page.evaluate(() => (window as unknown as { said: { text: string; rate: number }[] }).said)
