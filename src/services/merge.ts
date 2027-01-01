import { isRecord } from './localRecord'

/** Something saved, cut into the parts that change on their own, such as each entry of the notebook. */
export type Parts = Record<string, unknown>

/** By value: the database gives the fields of an object back in an order of its own. */
function same(a: unknown, b: unknown): boolean {
  if (!isRecord(a) || !isRecord(b)) return a === b
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((key) => key in b && same(a[key], b[key]))
}

const keysOf = (...all: Parts[]) => [...new Set(all.flatMap(Object.keys))]

/** The parts that were added, changed or removed since `base`. */
export const changedParts = (base: Parts, mine: Parts) => keysOf(base, mine).filter((key) => !same(base[key], mine[key]))

/** What changed in `mine` since `base` counts; everything else is as in `theirs`. */
export const merge = (base: Parts, mine: Parts, theirs: Parts): Parts =>
  Object.fromEntries(
    // Mine first, which keeps the newest entry on top.
    keysOf(mine, theirs)
      .map((key) => [key, same(base[key], mine[key]) ? theirs[key] : mine[key]] as const)
      .filter(([, value]) => value !== undefined),
  )
