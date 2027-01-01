import { expect, test } from 'vitest'
import { changedParts, merge } from './merge'

test('what changed here counts, and the rest is as the other one has it', () => {
  expect(merge({}, { a: 1 }, { b: 2 })).toEqual({ a: 1, b: 2 })
  expect(merge({ a: 1 }, { a: 1 }, { a: 5 })).toEqual({ a: 5 })
  expect(merge({ a: 1 }, { a: 3 }, { a: 5 })).toEqual({ a: 3 })
})

test('what was removed stays removed, here or there', () => {
  expect(merge({ a: 1 }, {}, { a: 1, b: 2 })).toEqual({ b: 2 })
  expect(merge({ a: 1 }, { a: 1, b: 2 }, {})).toEqual({ b: 2 })
})

test('sent twice is there once, and the order of the fields is no change', () => {
  expect(merge({}, { a: { id: 'x', pages: 1 } }, { a: { pages: 1, id: 'x' } })).toEqual({ a: { id: 'x', pages: 1 } })
  expect(changedParts({ a: { id: 'x', pages: 1 } }, { a: { pages: 1, id: 'x' } })).toEqual([])
  expect(changedParts({ a: { id: 'x', pages: 1 }, b: 1 }, { a: { pages: 2, id: 'x' }, c: 1 })).toEqual(['a', 'b', 'c'])
})

test('the newest entry stays on top', () => {
  expect(Object.keys(merge({ old: 1 }, { new: 2, old: 1 }, { old: 1, other: 3 }))).toEqual(['new', 'old', 'other'])
})
