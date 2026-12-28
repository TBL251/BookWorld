import { useMemo, useSyncExternalStore } from 'react'
import { useShop } from '../context/shop'
import { syncTracker } from '../services/sync'
import { loadTracker, onTrackersChanged, readTrackers, saveTracker, trackerIn, type Tracker } from '../services/tracker'

/** The reading notebook of the active account; empty and read-only for guests. */
export function useTracker() {
  const { state, setNotice } = useShop()
  const { accountId } = state
  const raw = useSyncExternalStore(onTrackersChanged, readTrackers)
  const tracker = useMemo(() => trackerIn(raw, accountId), [raw, accountId])

  const change = (update: (current: Tracker) => Tracker) => {
    if (!accountId) return
    if (saveTracker(accountId, update(loadTracker(accountId)))) syncTracker(accountId)
    else setNotice('Trình duyệt không cho lưu dữ liệu nên sổ đọc chưa được ghi.')
  }
  return { tracker, change }
}
