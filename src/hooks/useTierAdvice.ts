import { useState } from 'react'
import { useShop } from '../context/shop'
import { isRemote } from '../lib/supabase'
import { adviseTier, averagePrice } from '../services/advice'
import { useCatalogue } from './useCatalogue'
import { useShipping } from './useShipping'
import { useVouchers } from './useVouchers'

/** What the visitor chose, and what each tier would save. `advice` is null until something was chosen and all prices are known. */
export function useTierAdvice(now: Date) {
  const { state } = useShop()
  const { account, orders: past } = state
  const { shipping, failed } = useShipping()
  const { vouchers, failed: noVouchers } = useVouchers()
  const books = useCatalogue()
  const [count, setCount] = useState(0)
  const [orders, setOrders] = useState(1)
  const [zoneId, setZoneId] = useState('')

  const zones = shipping?.zones ?? []
  const home = shipping?.provinces.find(({ id }) => id === account?.profile.provinceId)?.zoneId
  const zone = zones.find(({ id }) => id === (zoneId || home || 'ha-noi')) ?? zones[0]
  const hasOrders = past.some(({ status }) => status !== 'cancelled')
  const price = averagePrice(books)
  const ready = vouchers !== null && (!isRemote || zone !== undefined)
  const advice = count > 0 && ready ? adviseTier({ books: count, orders: Math.min(orders, count), zone, hasOrders }, vouchers, price, now) : null
  // Only where the code for a first order can matter.
  const firstMonth = !hasOrders && vouchers?.find(({ firstOrderOnly }) => firstOrderOnly)?.code

  return { advice, count, setCount, orders: Math.min(orders, count || 1), setOrders, zone, zones, setZoneId, price, firstMonth, failed: failed || noVouchers }
}
