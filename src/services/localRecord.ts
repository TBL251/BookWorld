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
