import { afterEach, expect, test } from 'vitest'
import { findClub } from '../services/club'
import { allCategories, allMoods, categories, findCategory, findMood, moods, setCategories, setMoods } from './books'
import { allClubs, clubs, setClubs } from './clubs'
import { allEbooks, ebooks, findEbook, setEbooks } from './ebooks'

const before = { categories: allCategories, moods: allMoods, ebooks: allEbooks, clubs: allClubs }
afterEach(() => {
  setCategories(before.categories)
  setMoods(before.moods)
  setEbooks(before.ebooks)
  setClubs(before.clubs)
})

/** The first of a list is hidden. */
const hideFirst = <Item extends object>([first, ...others]: Item[]) => [{ ...first, hidden: true as const }, ...others]

test('what is hidden leaves the list, and old records still find its name', () => {
  setCategories(hideFirst(allCategories))
  setMoods(hideFirst(allMoods))
  setEbooks(hideFirst(allEbooks))
  setClubs(hideFirst(allClubs))
  expect([categories, moods, ebooks, clubs].map((list) => list.length)).toEqual([7, 3, 3, 2])
  expect(findCategory('van-hoc').name).toBe('Văn học')
  expect(findMood('cham-lai').name).toBe('Chậm lại')
  expect(findEbook('thach-lam-ba-truyen-ngan')?.title).toBe('Ba truyện ngắn')
  // The address of a hidden club leads to the first one that is open.
  expect(findClub('van-hoc-viet').id).toBe('tien-va-viec')
})
