import { useMemo, useSyncExternalStore } from 'react'
import { useShop } from '../context/shop'
import { notesIn, onClubsChanged, readClubs, saveNotes, type ClubNotes } from '../services/club'

/** Posts, comments and sign-ups of the active account; empty for guests. */
export function useClubNotes() {
  const { state, setNotice } = useShop()
  const { accountId } = state
  const raw = useSyncExternalStore(onClubsChanged, readClubs)
  const notes = useMemo(() => notesIn(raw, accountId), [raw, accountId])

  /** False when nothing was stored, so a form can keep its text. */
  const change = (update: (current: ClubNotes) => ClubNotes) => {
    if (!accountId) return false
    const ok = saveNotes(accountId, update(notesIn(readClubs(), accountId)))
    if (!ok) setNotice('Trình duyệt không cho lưu dữ liệu nên thay đổi trong câu lạc bộ chưa được ghi.')
    return ok
  }
  return { notes, change }
}
