import { expect, test } from 'vitest'
import { findBook } from '../data/books'
import { clubs } from '../data/clubs'
import {
  addComment,
  addPost,
  emptyNotes,
  MAX_COMMENT,
  MAX_TITLE,
  nextEvent,
  removeComment,
  removePost,
  toggleEvent,
  toNotes,
  validateComment,
  validatePost,
} from './club'

const at = '2026-12-28T10:00:00.000Z'
const post = (id: string) => ({ id, clubId: 'cham-lai', title: ` Bài ${id} `, text: ' Nội dung ', at })

test('sample clubs point to real books and have unique post ids', () => {
  for (const club of clubs) for (const id of club.bookIds) expect(findBook(id), id).toBeDefined()
  const ids = clubs.flatMap((club) => club.posts.map((item) => item.id))
  expect(new Set(ids).size).toBe(ids.length)
})

test('blank and overlong texts are refused', () => {
  expect(Object.keys(validatePost({ title: '  ', text: '\n' }))).toEqual(['title', 'text'])
  expect(validatePost({ title: 'a'.repeat(MAX_TITLE), text: 'b' })).toEqual({})
  expect(validatePost({ title: 'a'.repeat(MAX_TITLE + 1), text: 'b' }).title).toContain('tối đa')
  expect(validateComment(' ')).not.toBe('')
  expect(validateComment('a'.repeat(MAX_COMMENT))).toBe('')
})

test('new posts come first, and removing one takes its comments along', () => {
  let notes = addPost(addPost(emptyNotes, post('1')), post('2'))
  expect(notes.posts.map((item) => item.title)).toEqual(['Bài 2', 'Bài 1'])
  notes = addComment(notes, { id: 'a', postId: '1', text: ' Hay ', at })
  notes = addComment(notes, { id: 'b', postId: 'mau-thach-lam', text: 'Đúng', at })
  expect(removePost(notes, '1')).toMatchObject({ posts: [{ id: '2' }], comments: [{ id: 'b' }] })
  expect(removeComment(notes, 'b').comments).toEqual([{ id: 'a', postId: '1', text: 'Hay', at }])
})

test('the next meeting follows the calendar in Vietnam', () => {
  const club = clubs.find((item) => item.event.weekday === 3)!
  // 23:30 on Wednesday in Hà Nội, then half past midnight on Thursday.
  expect(nextEvent(club, new Date('2026-12-30T16:30:00Z')).date).toBe('2026-12-30')
  expect(nextEvent(club, new Date('2026-12-30T17:30:00Z')).date).toBe('2027-01-06')
})

test('a sign-up covers one meeting, can be cancelled, and old ones are forgotten', () => {
  const now = new Date('2026-12-28T10:00:00Z')
  const { key } = nextEvent(clubs[0], now)
  const notes = toggleEvent({ ...emptyNotes, events: ['2026-12-20/cham-lai'] }, key, now)
  expect(notes.events).toEqual([key])
  expect(toggleEvent(notes, key, now).events).toEqual([])
  expect(notes.events).not.toContain(nextEvent(clubs[0], new Date('2027-01-05T10:00:00Z')).key)
})

test('one damaged entry does not lose the others', () => {
  const good = post('1')
  expect(toNotes({ posts: [good, { id: 2 }, { ...good, at: 'x' }], comments: 'x', events: [1, 'k'] })).toEqual({
    posts: [good],
    comments: [],
    events: ['k'],
  })
  expect(toNotes(null)).toEqual(emptyNotes)
})
