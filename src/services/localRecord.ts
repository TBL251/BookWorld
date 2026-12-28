export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Missing or damaged data reads as an empty record. */
export function parseRecord(raw: string | null): Record<string, unknown> {
  try {
    const data: unknown = JSON.parse(raw ?? '{}')
    return isRecord(data) ? data : {}
  } catch {
    return {}
  }
}

export function readRaw(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export const readRecord = (key: string) => parseRecord(readRaw(key))

/** False when the browser refuses to store. */
export function writeRecord(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export const without = <T,>(record: Record<string, T>, key: string) =>
  Object.fromEntries(Object.entries(record).filter(([item]) => item !== key))

/** One browser record holding a value per account, with a callback for changes in this tab or another one. */
export function accountRecord(key: string) {
  const changes = new EventTarget()
  return {
    read: () => readRaw(key),
    /** Null removes the account's value. */
    save(accountId: string, value: object | null) {
      const others = without(readRecord(key), accountId)
      const ok = writeRecord(key, value ? { ...others, [accountId]: value } : others)
      changes.dispatchEvent(new Event('change'))
      return ok
    },
    watch(callback: () => void) {
      const onStorage = (event: StorageEvent) => {
        if (event.key === key || event.key === null) callback()
      }
      changes.addEventListener('change', callback)
      window.addEventListener('storage', onStorage)
      return () => {
        changes.removeEventListener('change', callback)
        window.removeEventListener('storage', onStorage)
      }
    },
  }
}
