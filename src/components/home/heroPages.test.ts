import { expect, test } from 'vitest'
import html from '../../../index.html?raw'
import { ebooks } from '../../data/ebooks'
import { loadFile } from '../../services/ebookText'
import { headlineNote, heroPages } from './heroPages'

test('the printed pages quote the ebooks word for word', async () => {
  const texts = (await Promise.all(ebooks.map((ebook) => loadFile(ebook.id)))).flat().flatMap((chapter) => chapter.blocks)
  for (const { before, marked } of heroPages) {
    expect(texts.some((text) => text.includes(before + marked)), marked).toBe(true)
  }
})

test('the handwriting font is asked for every letter of the notes', () => {
  const link = /family=Playwrite\+VN&text=([^&"]+)/.exec(html)![1]
  const letters = new Set(decodeURIComponent(link))
  expect([...headlineNote, ...heroPages.flatMap(({ note }) => [...note])].filter((letter) => !letters.has(letter))).toEqual([])
})

test('an ebook opens with its own first words', async () => {
  for (const ebook of ebooks) expect((await loadFile(ebook.id))[0].blocks[0].startsWith(ebook.opening), ebook.title).toBe(true)
})
