import { expect, test } from 'vitest'
import { ebooks } from '../data/ebooks'
import { loadFile } from './ebookText'
import { isSpeakable, splitForSpeech } from './speech'

test('short text stays whole and separators are silent', () => {
  expect(splitForSpeech('Rét quá!')).toEqual(['Rét quá!'])
  expect(splitForSpeech('Trăm năm trong cõi người ta,\nChữ tài chữ mệnh khéo là ghét nhau.')).toHaveLength(1)
  expect(isSpeakable('* * *')).toBe(false)
  expect(isSpeakable('- Ừ!')).toBe(true)
})

test('long text breaks at sentences first', () => {
  const sentence = 'Sơn thấy lạnh, vội vơ lấy cái chăn trùm lên đầu rồi cất tiếng gọi chị ở nhà ngoài.'
  expect(splitForSpeech([sentence, sentence, sentence].join(' '))).toEqual([`${sentence} ${sentence}`, sentence])
})

test('no ebook loses a word, and no piece is too long', async () => {
  for (const ebook of ebooks) {
    for (const { blocks } of await loadFile(ebook.id)) {
      for (const block of blocks) {
        const pieces = splitForSpeech(block)
        expect(pieces.join(' ').replace(/\s+/g, '')).toBe(block.replace(/\s+/g, ''))
        for (const piece of pieces) expect(piece.length).toBeLessThanOrEqual(180)
      }
    }
  }
})

test('text without any space still ends', () => {
  expect(splitForSpeech('a'.repeat(1000)).join('')).toBe('a'.repeat(1000))
})
