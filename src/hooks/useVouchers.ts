import { useEffect, useMemo, useState } from 'react'
import { useShop } from '../context/shop'
import { getSupabase, isRemote } from '../lib/supabase'
import { demoVouchers } from '../services/vouchers'
import type { Voucher } from '../types'

/** The public vouchers and whether this person can use them. Null while loading, and until they are `wanted`. */
export function useVouchers(wanted = true): { vouchers: Voucher[] | null; failed: boolean } {
  const { state, status } = useShop()
  const [loaded, setLoaded] = useState<Voucher[] | null>(null)
  const [failed, setFailed] = useState(false)
  const demo = useMemo(() => (isRemote ? null : demoVouchers(state)), [state])

  // Everything about the account is loaded anew after each order and when the visitor comes back, and so is this.
  const { account } = state
  useEffect(() => {
    if (!isRemote || !wanted || status === 'loading') return
    let current = true
    void getSupabase()
      .then((supabase) => supabase.rpc('my_vouchers'))
      .then(
        ({ data, error }) => {
          if (!current) return
          setFailed(Boolean(error))
          if (!error) setLoaded(data as Voucher[])
        },
        () => current && setFailed(true),
      )
    return () => {
      current = false
    }
  }, [account, status, wanted])

  return { vouchers: demo ?? loaded, failed }
}
