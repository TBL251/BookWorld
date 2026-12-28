import { useEffect, useState } from 'react'
import { getSupabase, isRemote } from '../lib/supabase'
import type { ShippingZone } from '../types'

export interface Shipping {
  provinces: { id: string; name: string; zoneId: string }[]
  zones: ShippingZone[]
}

let loaded: Promise<Shipping> | undefined

async function load(): Promise<Shipping> {
  const supabase = await getSupabase()
  const [provinces, zones] = await Promise.all([
    supabase.from('provinces').select('id, name, zoneId:zone_id').returns<Shipping['provinces']>(),
    supabase
      .from('shipping_zones')
      .select('id, name, fee, freeFrom:free_from, daysMin:days_min, daysMax:days_max')
      .returns<ShippingZone[]>(),
  ])
  if (provinces.error || zones.error) throw provinces.error ?? zones.error
  provinces.data.sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  return { provinces: provinces.data, zones: zones.data }
}

/** Provinces and fees. Null while loading, and always without a server, where addresses are one line. */
export function useShipping() {
  const [shipping, setShipping] = useState<Shipping | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!isRemote) return
    let current = true
    loaded ??= load()
    loaded.then(
      (result) => current && setShipping(result),
      () => {
        loaded = undefined
        if (current) setFailed(true)
      },
    )
    return () => {
      current = false
    }
  }, [])

  return { shipping, failed }
}
