import { expect, test } from 'vitest'
import { ebooks } from '../../data/ebooks'
import fonts from '../../fonts/fonts.css?raw'
import { loadFile } from '../../services/ebookText'
import { headlineNote, heroPages } from './heroPages'

test('the printed pages quote the ebooks word for word', async () => {
  const texts = (await Promise.all(ebooks.map((ebook) => loadFile(ebook.id)))).flat().flatMap((chapter) => chapter.blocks)
  for (const { before, marked } of heroPages) {
    expect(texts.some((text) => text.includes(before + marked)), marked).toBe(true)
  }
})

test('the handwriting font has every letter of the notes', () => {
  const face = fonts.split('@font-face').find((text) => text.includes('Playwrite VN'))!
  const letters = new Set([.../unicode-range: ([^;]+)/.exec(face)![1].matchAll(/U\+(\w+)/g)].map(([, code]) => String.fromCodePoint(parseInt(code, 16))))
  expect([...headlineNote, ...heroPages.flatMap(({ note }) => [...note])].filter((letter) => !letters.has(letter))).toEqual([])
})

test('an ebook opens with its own first words', async () => {
  for (const ebook of ebooks) expect((await loadFile(ebook.id))[0].blocks[0].startsWith(ebook.opening), ebook.title).toBe(true)
})
