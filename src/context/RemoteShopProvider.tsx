import type { Session } from '@supabase/supabase-js'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { findBook, initialPosition, setCatalogue } from '../data/books'
import { findTier } from '../data/membership'
import { getSupabase } from '../lib/supabase'
import { quantityInCart, setQuantity } from '../services/orders'
import { isProgress, replaceProgress, type Progress } from '../services/reading'
import { loadShop, saveShop } from '../services/storage'
import { flushAll, isProgressPending, isTrackerPending } from '../services/sync'
import { saveNotes } from '../services/club'
import { saveTracker, toTracker } from '../services/tracker'
import type { Account, Book, CartItem, Order, Promo, ShopState } from '../types'
import { ShopContext, type Shop } from './shop'

const OFFLINE = 'Chưa kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'
/** SQLSTATE of errors whose message is written for customers, see supabase/migrations/002_functions.sql. */
const CUSTOMER_ERROR = 'BW001'

interface MyShop {
  cart: CartItem[]
  orders: Order[]
  account: Account | null
  isAdmin: boolean
  reading: Record<string, Progress>
}

/** Visitors without an account keep their cart in this browser, in the same place as earlier releases. */
const readGuest = () => {
  const { state } = loadShop()
  return state.accountId === null ? state : { ...state, ...(state.parked.guest ?? { cart: [], orders: [] }) }
}
const isKnown = (item: CartItem) => findBook(item.bookId) !== undefined
/** Books not known yet stay in the browser, because the catalogue may still be on its way. */
const saveGuestCart = (cart: CartItem[]) => {
  const { state } = loadShop()
  const guest = readGuest()
  const kept = [...cart.filter(isKnown), ...guest.cart.filter((item) => !isKnown(item))]
  return saveShop({ ...state, ...guest, account: null, accountId: null, parked: {}, cart: kept })
}

const guestState = (): ShopState => {
  const { cart, orders } = readGuest()
  // Orders placed before accounts moved to the server stay reachable by their link.
  return { cart: cart.filter(isKnown), orders: [], account: null, accountId: null, sold: {}, parked: { guest: { cart: [], orders, account: null } } }
}

const customerMessage = (error: { code?: string; message: string }) =>
  error.code === CUSTOMER_ERROR ? error.message : OFFLINE

/** Runs one request at a time, so a slow answer never overwrites a newer change. */
function createQueue() {
  let last: Promise<unknown> = Promise.resolve()
  return <T,>(work: () => Promise<T>): Promise<T> => {
    const next = last.then(work, work)
    last = next.catch(() => undefined)
    return next
  }
}

interface BookRow extends Omit<Book, 'fictional' | 'hidden'> {
  fictional: boolean
  is_active: boolean
  sold: number
}

/** Guests get a hidden session only when they need one, so that their order has an owner. */
async function ensureSession() {
  const { auth } = await getSupabase()
  const { data } = await auth.getSession()
  if (data.session) return null
  return (await auth.signInAnonymously()).error
}

/** Puts the server's books in place and returns how many copies of each are sold. */
async function fetchCatalogue() {
  const supabase = await getSupabase()
  const { data, error } = await supabase
    .from('books')
    .select('id, title, author, description, category, mood, price, stock, sold, cover, fictional, is_active')
    .returns<BookRow[]>()
  if (error) throw error
  data.sort((a, b) => initialPosition(a.id) - initialPosition(b.id) || a.title.localeCompare(b.title, 'vi'))
  setCatalogue(
    data.map(({ id, title, author, description, category, mood, price, stock, cover, fictional, is_active }) => ({
      ...{ id, title, author, description, category, mood, price, stock, cover },
      ...(fictional && { fictional }),
      ...(!is_active && { hidden: true as const }),
    })),
  )
  return Object.fromEntries(data.map((row) => [row.id, row.sold]))
}

/** Removes what the server also holds. Club notes exist only here, so just deleting the account removes them. */
const forget = (accountId: string) => {
  replaceProgress(accountId, {})
  saveTracker(accountId, null)
}

export function RemoteShopProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(guestState)
  const [email, setEmail] = useState<string | null>(null)
  const [status, setStatus] = useState<Shop['status']>('loading')
  const [isCartOpen, setCartOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const latest = useRef(state)
  /** Counts cart changes, to notice one made while the server was answering. */
  const cartChanges = useRef(0)

  const actions = useMemo(() => {
    const show = (next: ShopState) => {
      latest.current = next
      setState(next)
    }

    const inOrder = createQueue()

    const fetchShop = async (session: Session | null): Promise<ShopState> => {
      const sold = await fetchCatalogue()
      const guest = guestState()
      if (!session) return { ...guest, sold }

      const supabase = await getSupabase()
      const { data, error } = await supabase.rpc('get_my_shop')
      if (error) throw error
      const shop = data as MyShop
      if (!shop.account) return { ...guest, sold, orders: shop.orders }

      const { id } = session.user
      const reading = Object.entries(shop.reading).filter(([ebookId, value]) => isProgress(value) && !isProgressPending(ebookId))
      replaceProgress(id, Object.fromEntries(reading))
      if (!isTrackerPending()) {
        const { data: row, error: failed } = await supabase.from('trackers').select('data').maybeSingle()
        if (failed) throw failed
        saveTracker(id, toTracker(row?.data))
      }
      let next: ShopState = { ...guest, sold, accountId: id, account: shop.account, orders: shop.orders, cart: shop.cart, isAdmin: shop.isAdmin }

      // The cart filled before signing in moves into the account.
      if (guest.cart.length > 0) {
        let reduced = false
        for (const item of guest.cart) {
          const wanted = quantityInCart(next, item.bookId) + item.quantity
          next = setQuantity(next, item.bookId, wanted)
          if (quantityInCart(next, item.bookId) < wanted) reduced = true
        }
        const rows = next.cart.map((item) => ({ book_id: item.bookId, quantity: item.quantity }))
        const saved = rows.length > 0 ? await supabase.from('cart_items').upsert(rows) : { error: null }
        if (saved.error) throw saved.error
        // Keep what was added to the guest cart since it was read above.
        const moved = new Map(guest.cart.map((item) => [item.bookId, item.quantity]))
        saveGuestCart(
          readGuest()
            .cart.map((item) => ({ ...item, quantity: item.quantity - (moved.get(item.bookId) ?? 0) }))
            .filter((item) => item.quantity > 0),
        )
        if (reduced) setNotice('Giỏ của bạn đã gộp vào tài khoản. Một số sách giảm số lượng vì không còn đủ hàng.')
      }
      return next
    }

    const refresh = () =>
      inOrder(async () => {
        try {
          const { data } = await (await getSupabase()).auth.getSession()
          let before = cartChanges.current
          let next = await fetchShop(data.session)
          // Added as a guest while the account was loading: fetch again, which moves it into the account.
          while (cartChanges.current !== before && latest.current.accountId !== next.accountId) {
            before = cartChanges.current
            next = await fetchShop(data.session)
          }
          // Changed in the same account: the change is still on its way to the server, so keep it on screen.
          // A guest's cart is already stored, with books that were unknown until now.
          if (cartChanges.current !== before) next = { ...next, cart: next.accountId ? latest.current.cart : guestState().cart }
          show(next)
          setEmail(data.session?.user.email ?? null)
          setStatus('ready')
          return true
        } catch {
          setStatus('error')
          setNotice(OFFLINE)
          return false
        }
      })

    const change = async (work: () => PromiseLike<{ error: { code?: string; message: string } | null }>) => {
      const error = await inOrder(async () => (await work()).error).catch(() => ({ message: '' }))
      if (error) setNotice(customerMessage(error))
      return (await refresh()) && !error
    }

    return {
      refresh,
      setQuantity: (bookId: string, quantity: number) => {
        const next = setQuantity(latest.current, bookId, quantity)
        cartChanges.current += 1
        show(next)
        if (!next.accountId) {
          if (!saveGuestCart(next.cart)) {
            setNotice('Trình duyệt không cho lưu dữ liệu. Giỏ hàng sẽ mất khi bạn đóng hoặc tải lại trang.')
          }
          return
        }
        const saved = quantityInCart(next, bookId)
        void inOrder(async () => {
          const table = (await getSupabase()).from('cart_items')
          const { error } = saved
            ? await table.upsert({ book_id: bookId, quantity: saved })
            : await table.delete().eq('book_id', bookId)
          if (error) throw error
        }).catch(() => {
          setNotice(OFFLINE)
          void refresh()
        })
      },
      submitOrder: async ({ id, recipient, promo, usePoints, expectedTotal, paymentMethod }) => {
        const outcome = await inOrder(async () => {
          const error = await ensureSession()
          if (error) return { error }
          return (await getSupabase()).rpc('place_order', {
            p_id: id,
            p_items: latest.current.cart,
            p_code: promo?.code ?? '',
            p_use_points: usePoints,
            p_expected_total: expectedTotal,
            p_recipient: recipient,
            p_province_id: recipient.provinceId,
            p_payment_method: paymentMethod,
          })
        }).catch(() => ({ error: { message: '' } }))

        if (outcome.error) {
          await refresh()
          return { ok: false, error: customerMessage(outcome.error) }
        }
        const order = (outcome as { data: Order }).data
        if (!latest.current.accountId) saveGuestCart([])
        const next = { ...latest.current, cart: [], orders: [order, ...latest.current.orders.filter((item) => item.id !== order.id)] }
        show(next)
        void refresh()
        return { ok: true, order, state: next }
      },
      checkPromo: async (code, subtotal) => {
        try {
          const failed = await ensureSession()
          if (failed) return { ok: false, error: OFFLINE }
          const { data, error } = await (await getSupabase()).rpc('check_promo', { p_code: code, p_subtotal: subtotal })
          return error ? { ok: false, error: customerMessage(error) } : { ok: true, promo: data as Promo }
        } catch {
          return { ok: false, error: OFFLINE }
        }
      },
      cancelOrder: (id) => change(async () => (await getSupabase()).rpc('cancel_my_order', { p_order_id: id })),
      payDemo: (id) => change(async () => (await getSupabase()).rpc('confirm_qr_demo', { p_order_id: id })),
      buyTier: (tier, paymentId) =>
        change(async () =>
          (await getSupabase()).rpc('buy_tier', { p_tier: tier, p_payment_id: paymentId, p_expected_price: findTier(tier).price }),
        ),
      leaveTier: () => change(async () => (await getSupabase()).rpc('change_tier', { p_tier: 'free' })),
      saveProfile: ({ provinceId = null, ward = '', ...profile }) =>
        change(async () => (await getSupabase()).from('profiles').update({ ...profile, ward, province_id: provinceId || null }).eq('id', latest.current.accountId)),
      setOrderEmails: (wanted) =>
        change(async () => (await getSupabase()).from('profiles').update({ order_emails: wanted }).eq('id', latest.current.accountId)),
      signOut: async () => {
        await flushAll()
        const { accountId } = latest.current
        await (await getSupabase()).auth.signOut({ scope: 'local' })
        await refresh()
        // Last, because a load that was already running may still have stored the account's data.
        if (accountId) forget(accountId)
      },
      deleteAccount: async () => {
        const { accountId } = latest.current
        const deleted = await inOrder(async () => !(await (await getSupabase()).rpc('delete_my_account')).error).catch(() => false)
        if (!deleted) {
          setNotice(OFFLINE)
          return false
        }
        await (await getSupabase()).auth.signOut({ scope: 'local' })
        await refresh()
        if (accountId) {
          forget(accountId)
          saveNotes(accountId, null)
        }
        return true
      },
      // Only used with demo accounts in the browser.
      chooseAccount: () => undefined,
      reset: () => undefined,
    } satisfies Partial<Shop>
  }, [])

  useEffect(() => {
    const { refresh } = actions
    let stop = () => {}
    let closed = false
    let user: string | null | undefined
    void getSupabase()
      .then((supabase) => {
        if (closed) return
        const { data } = supabase.auth.onAuthStateChange((_, session) => {
          const next = session?.user.id ?? null
          if (next === user) return
          user = next
          // The callback must not wait for other calls to the same client.
          setTimeout(() => void refresh())
        })
        stop = () => data.subscription.unsubscribe()
      })
      .catch(() => void refresh())

    // Stock is shared by everyone, so look again when the visitor comes back.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      closed = true
      stop()
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [actions])

  const shop = useMemo<Shop>(
    () => ({
      ...actions,
      state,
      status,
      email,
      accountName: state.account && (state.account.profile.name || email?.split('@')[0] || 'của bạn'),
      isCartOpen,
      setCartOpen,
      notice,
      setNotice,
    }),
    [actions, state, status, email, isCartOpen, notice],
  )

  return <ShopContext value={shop}>{children}</ShopContext>
}
