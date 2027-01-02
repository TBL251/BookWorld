import type { Session } from '@supabase/supabase-js'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { findBook, initialPosition, setCatalogue } from '../data/books'
import { findTier } from '../data/membership'
import { forgetSession, getSupabase, isSession } from '../lib/supabase'
import { setFavorite } from '../services/accounts'
import { afterChange, readFlash, untilChange, type FlashAnswer } from '../services/flashSale'
import { availableCopies, cartWithout, MAX_PER_BOOK, quantityInCart, setQuantity } from '../services/orders'
import { loadShop, saveShop } from '../services/storage'
import { forget, inOrder, onRefused, receiveReading, receiveTracker, sendAll, startOver, thisRound } from '../services/sync'
import { quote } from '../services/tiers'
import { saveNotes } from '../services/club'
import type { Account, Book, CartItem, Order, Promo, ShopState } from '../types'
import { ShopContext, type Shop } from './shop'

const OFFLINE = 'Chưa kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'
const SIGNED_OUT = 'Phiên đăng nhập đã hết. Đăng nhập lại rồi thử tiếp.'
const REFUSED = 'Máy chủ không nhận phần vừa ghi trong sổ đọc hoặc dấu trang, có thể vì quá dài. Phần đó chỉ còn trong trình duyệt này.'
/** SQLSTATE of errors whose message is written for customers, see supabase/migrations/002_functions.sql. */
const CUSTOMER_ERROR = 'BW001'
/** What the database answers to someone without a session. */
const NOT_ALLOWED = '42501'

interface MyShop {
  cart: CartItem[]
  favorites: string[]
  orders: Order[]
  account: Account | null
  isAdmin: boolean
  reading: Record<string, unknown>
}

/** The cart of someone without an account. It stays in this browser, and moves into the account at sign-in. */
const readGuest = () => {
  const { state } = loadShop()
  return state.accountId === null ? state : { ...state, ...(state.parked.guest ?? { cart: [], favorites: [], orders: [] }) }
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
  return { cart: cart.filter(isKnown), favorites: [], orders: [], account: null, accountId: null, sold: {}, parked: { guest: { cart: [], favorites: [], orders, account: null } } }
}

const customerMessage = (error: { code?: string; message: string }) =>
  error.code === CUSTOMER_ERROR ? error.message : OFFLINE

interface BookRow extends Omit<Book, 'fictional' | 'hidden'> {
  fictional: boolean
  is_active: boolean
  sold: number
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

async function fetchFlash() {
  const { data, error } = await (await getSupabase()).rpc('flash_sale')
  if (error) throw error
  return readFlash(data as FlashAnswer, Date.now())
}

export function RemoteShopProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(guestState)
  const [email, setEmail] = useState<string | null>(null)
  const [status, setStatus] = useState<Shop['status']>('loading')
  const [isCartOpen, setCartOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const latest = useRef(state)
  /** Counts changes of the cart and favorites, to notice one made while the server was answering. */
  const changes = useRef(0)
  /** The favorites as the server has them, to go back to when saving fails. */
  const savedFavorites = useRef<string[]>([])

  const actions = useMemo(() => {
    const show = (next: ShopState) => {
      latest.current = next
      setState(next)
    }

    const fetchShop = async (session: Session | null): Promise<ShopState> => {
      const current = thisRound()
      /** After every answer: whoever asked may have left meanwhile, and nothing of theirs is stored here again. */
      const stillHere = () => {
        if (!current()) throw new Error('Signed out meanwhile')
      }
      // Together, so that a price does not change right after it has been shown.
      const [sold, flash] = await Promise.all([fetchCatalogue(), fetchFlash()])
      stillHere()
      const guest = { ...guestState(), sold, flash }
      if (!session) return guest

      const supabase = await getSupabase()
      const { data, error } = await supabase.rpc('get_my_shop')
      stillHere()
      // Its only answer of that kind: the account is gone, for example deleted on another device.
      if (error?.code === CUSTOMER_ERROR) {
        await supabase.auth.signOut({ scope: 'local' })
        forget(session.user.id)
        setNotice(SIGNED_OUT)
        return guest
      }
      if (error) throw error
      const shop = data as MyShop
      if (!shop.account) return { ...guest, orders: shop.orders }

      const { id } = session.user
      receiveReading(id, shop.reading)
      const { data: row, error: failed } = await supabase.from('trackers').select('data').maybeSingle<{ data: unknown }>()
      stillHere()
      if (failed) throw failed
      receiveTracker(id, row?.data)
      let next: ShopState = { ...guest, accountId: id, account: shop.account, orders: shop.orders, cart: shop.cart, favorites: shop.favorites, isAdmin: shop.isAdmin }

      // The cart filled before signing in moves into the account. Read only now: another tab may have moved it while the
      // account was on its way, and then it is part of that already.
      const { cart: waiting } = guestState()
      if (waiting.length > 0) {
        const reasons = new Set<string>()
        for (const item of waiting) {
          const wanted = quantityInCart(next, item.bookId) + item.quantity
          next = setQuantity(next, item.bookId, wanted)
          if (quantityInCart(next, item.bookId) < wanted) {
            reasons.add(
              availableCopies(next, item.bookId) > MAX_PER_BOOK ? `Mỗi cuốn có tối đa ${MAX_PER_BOOK} bản trong giỏ.` : 'Một số sách giảm số lượng vì không còn đủ hàng.',
            )
          }
        }
        const rows = next.cart.map((item) => ({ book_id: item.bookId, quantity: item.quantity }))
        const saved = rows.length > 0 ? await supabase.from('cart_items').upsert(rows) : { error: null }
        stillHere()
        if (saved.error) throw saved.error
        // Keep what was added to the guest cart since it was read above.
        saveGuestCart(cartWithout(readGuest().cart, waiting))
        if (reasons.size > 0) setNotice(['Giỏ của bạn đã gộp vào tài khoản.', ...reasons].join(' '))
      }
      return next
    }

    const refresh = () =>
      inOrder(async () => {
        const current = thisRound()
        try {
          const { data } = await (await getSupabase()).auth.getSession()
          const before = changes.current
          const next = await fetchShop(data.session)
          if (!current()) return false
          // Changed meanwhile: the change is still on its way to the server, so keep it on screen.
          const changed = changes.current !== before && latest.current.accountId === next.accountId
          savedFavorites.current = next.favorites
          show(changed ? { ...next, cart: latest.current.cart, favorites: latest.current.favorites } : next)
          setEmail(data.session?.user.email ?? null)
          setStatus('ready')
          return true
        } catch {
          if (!current()) return false
          setStatus('error')
          setNotice(OFFLINE)
          return false
        }
      })

    /** Slots go and an admin may stop the sale, while the rest of the shop stays as it is. */
    const refreshFlash = () =>
      inOrder(async () => {
        const current = thisRound()
        try {
          const flash = await fetchFlash()
          if (current()) show({ ...latest.current, flash })
        } catch {
          // Asked again in a minute, and an order at a price that no longer counts is refused.
        }
      })

    /** A change was not saved. Says so before loading again, which takes a while without a connection. */
    const explain = (error: { code?: string }) => {
      setNotice(error.code === NOT_ALLOWED ? SIGNED_OUT : OFFLINE)
      void refresh()
    }

    const change = async (work: () => PromiseLike<{ error: { code?: string; message: string } | null }>) => {
      const error = await inOrder(async () => (await work()).error).catch(() => ({ message: '' }))
      if (error) setNotice(customerMessage(error))
      return (await refresh()) && !error
    }

    return {
      refresh,
      refreshFlash,
      /** The sale has just begun or ended: the prices change at once, and then the server says what comes next. */
      turnFlash: () => {
        const { flash } = latest.current
        if (flash) show({ ...latest.current, flash: afterChange(flash) })
        void refreshFlash()
      },
      setQuantity: (bookId: string, quantity: number) => {
        const { accountId } = latest.current
        // Another tab may have changed the cart of a guest.
        const next = setQuantity(accountId ? latest.current : { ...latest.current, cart: guestState().cart }, bookId, quantity)
        changes.current += 1
        show(next)
        if (!accountId) {
          if (!saveGuestCart(next.cart)) setNotice('Trình duyệt không cho lưu dữ liệu nên giỏ hàng có thể mất khi bạn chuyển tab hoặc tải lại trang.')
          return
        }
        const saved = quantityInCart(next, bookId)
        void inOrder(async () => {
          const table = (await getSupabase()).from('cart_items')
          const { error } = saved
            ? await table.upsert({ book_id: bookId, quantity: saved })
            : await table.delete().eq('book_id', bookId)
          if (error) throw error
        }).catch(explain)
      },
      setFavorite: (bookId: string, on: boolean) => {
        if (!latest.current.accountId) return
        changes.current += 1
        show(setFavorite(latest.current, bookId, on))
        void inOrder(async () => {
          const table = (await getSupabase()).from('favorites')
          const { error } = on
            ? await table.upsert({ book_id: bookId }, { ignoreDuplicates: true })
            : await table.delete().eq('book_id', bookId)
          if (error) throw error
          savedFavorites.current = setFavorite({ ...latest.current, favorites: savedFavorites.current }, bookId, on).favorites
        }).catch((error: { code?: string }) => {
          show({ ...latest.current, favorites: savedFavorites.current })
          explain(error)
        })
      },
      submitOrder: async ({ id, recipient, promo, usePoints, expectedTotal, paymentMethod }) => {
        let items: CartItem[] = []
        const outcome = await inOrder(async () => {
          items = latest.current.cart
          return (await getSupabase()).rpc('place_order', {
            p_id: id,
            p_items: items,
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
          // Only the answer may have been lost on the way.
          const placed = latest.current.orders.find((item) => item.id === id)
          if (placed) return { ok: true, order: placed, state: latest.current }
          return { ok: false, error: customerMessage(outcome.error) }
        }
        const order = (outcome as { data: Order }).data
        const next = { ...latest.current, cart: cartWithout(latest.current.cart, items), orders: [order, ...latest.current.orders.filter((item) => item.id !== order.id)] }
        show(next)
        void refresh()
        return { ok: true, order, state: next }
      },
      checkPromo: async (code, subtotal) => {
        try {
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
          (await getSupabase()).rpc('buy_tier', { p_tier: tier, p_payment_id: paymentId, p_expected_price: quote(latest.current.account, findTier(tier), new Date())?.price }),
        ),
      leaveTier: () => change(async () => (await getSupabase()).rpc('change_tier', { p_tier: 'free' })),
      saveProfile: ({ provinceId = null, ward = '', ...profile }) =>
        change(async () => (await getSupabase()).from('profiles').update({ ...profile, ward, province_id: provinceId || null }).eq('id', latest.current.accountId)),
      setOrderEmails: (wanted) =>
        change(async () => (await getSupabase()).from('profiles').update({ order_emails: wanted }).eq('id', latest.current.accountId)),
      signOut: async (anyway = false) => {
        const { accountId } = latest.current
        // Without a connection this could take much longer, and the answer would be the same.
        const tooLong = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 3000))
        if (accountId && !anyway && !(await Promise.race([sendAll(accountId), tooLong]))) return false
        const { auth } = await getSupabase()
        // In the queue, because a load that is still running would bring the account back, and because the form to sign in
        // must come only after it: what the next person does would be thrown away below.
        const left =
          !anyway &&
          (await Promise.race([
            inOrder(() => auth.signOut({ scope: 'local' })).then(
              ({ error }) => !error,
              () => false,
            ),
            tooLong,
          ]))
        if (!left) {
          startOver()
          forgetSession()
          // Without a session it asks nobody. It tells this page that the account is gone.
          await auth.signOut({ scope: 'local' })
        }
        // The shop is loaded again when the client says that the session is gone. Until then, or without a connection, this
        // is a guest as well.
        const { sold, flash } = latest.current
        show({ ...guestState(), sold, flash })
        setEmail(null)
        setNotice('')
        // Club notes exist only here, so just deleting the account removes them.
        if (accountId) forget(accountId)
        return true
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
    } satisfies Partial<Shop> & Record<'refreshFlash' | 'turnFlash', () => unknown>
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

    // Someone signed in or out in another tab. Firefox can tell of it before the storage of this tab has changed, and then
    // the shop has just been loaded for the wrong person.
    const onStorage = ({ key }: StorageEvent) => {
      if (key && isSession(key) && user !== undefined && user !== latest.current.accountId) void refresh()
    }
    window.addEventListener('storage', onStorage)

    // Stock is shared by everyone, so look again when the visitor comes back.
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      closed = true
      stop()
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [actions])

  useEffect(() => onRefused(() => setNotice(REFUSED)), [])

  const { flash } = state
  useEffect(() => {
    if (!flash) return
    // Not at once again when the server is a moment behind this clock.
    const turn = window.setTimeout(actions.turnFlash, Math.max(250, untilChange(flash, Date.now())))
    return () => clearTimeout(turn)
  }, [flash, actions])

  const hasFlash = Boolean(flash)
  useEffect(() => {
    if (!hasFlash) return
    const poll = window.setInterval(() => {
      if (document.visibilityState === 'visible') void actions.refreshFlash()
    }, 60_000)
    return () => clearInterval(poll)
  }, [hasFlash, actions])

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
