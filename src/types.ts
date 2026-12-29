import type { CategoryId, MoodId } from './data/books'
import type { TierId } from './data/membership'

export interface Book {
  /** Also the URL slug and the key used in saved carts and orders. */
  id: string
  title: string
  author: string
  category: CategoryId
  mood: MoodId
  price: number
  /** Copies available before any demo order. */
  stock: number
  description: string
  cover: { background: string; foreground: string; layout: 'title' | 'band' | 'circle' | 'lines' }
  /** Invented for this demo, as opposed to a public-domain work. */
  fictional?: true
  /** No longer on sale. Old orders and shelves still show it. */
  hidden?: true
}

export interface CartItem {
  bookId: string
  quantity: number
}

export interface Recipient {
  name: string
  phone: string
  /** With a province: house number and street. Without: the whole address. */
  address: string
  ward?: string
  provinceId?: string
  /** Name of the province when the order was placed. */
  province?: string
  note: string
}

export interface Promo {
  code: string
  kind: 'percent' | 'fixed'
  value: number
  maxDiscount: number | null
  minOrder: number
  firstOrderOnly: boolean
  /** The lowest tier that may use it. */
  minTier: TierId
}

/** A code that customers can see, with what the server says about it for the person who asks. */
export interface Voucher extends Promo {
  title: string
  startsAt: string | null
  expiresAt: string | null
  perUserLimit: number | null
  /** Only orders of that many last days count against the limit. Null when they count for ever. */
  perUserDays: number | null
  /** Null without a limit. */
  left: number | null
  /** Why this person cannot use it. Null also when only the amount is missing: that depends on the cart. */
  refusal: string | null
}

export interface ShippingZone {
  id: string
  name: string
  fee: number
  /** What the books cost after the discount of the tier, before codes and points. */
  freeFrom: number
  daysMin: number
  daysMax: number
}

export interface OrderLine {
  bookId: string
  title: string
  unitPrice: number
  /** The normal price of a book bought in a flash sale. */
  listPrice?: number | null
  quantity: number
}

export interface Price {
  subtotal: number
  memberDiscount: number
  codeDiscount: number
  pointsUsed: number
  pointsDiscount: number
  /** Part of the total. Missing for orders without simulated shipping. */
  shippingFee?: number
  total: number
  pointsEarned: number
}

export type OrderStatus = 'pending' | 'confirmed' | 'shipping' | 'delivered' | 'cancelled'
export type PaymentMethod = 'cod' | 'qr'

export interface OrderEvent {
  status: OrderStatus
  paymentStatus: 'unpaid' | 'paid' | 'refunded'
  /** A stop on the way, while the status stays "shipping". */
  step: 'picked_up' | 'arrived' | 'out_for_delivery' | 'attempt_failed' | null
  note: string
  actor: 'customer' | 'admin' | 'system'
  at: string
}

/** Followed on the server. Orders kept only in the browser have none of it. */
interface OrderProgress {
  status: OrderStatus
  paymentMethod: PaymentMethod
  paymentStatus: OrderEvent['paymentStatus']
  trackingCode: string | null
  expectedFrom: string | null
  expectedTo: string | null
  events: OrderEvent[]
}

export interface Order extends Price, Partial<OrderProgress> {
  id: string
  createdAt: string
  lines: OrderLine[]
  code: string
  recipient: Recipient
  /** Null for guests, who get no member price and no points. */
  tier: TierId | null
}

export interface MembershipChange {
  tier: TierId
  at: string
  price: number
  /** The paid period ended by itself. */
  expired?: true
  /** Of the pretended payment. Missing for the free tier and for older changes. */
  paymentId?: string | null
}

/** What a paid tier costs one person now. */
export interface Quote {
  price: number
  /** What is left of the tier that would end. Already taken off the price. */
  credit: number
  endsAt: string
}

export interface Account {
  points: number
  tier: TierId
  startedAt: string
  /** Null on the free tier. */
  expiresAt: string | null
  history: MembershipChange[]
  /** Online accounts only: what each tier costs now, by the clock of the server. Those that cannot be bought are missing. */
  quotes?: Partial<Record<TierId, Quote>>
  /** Online accounts only: whether they want emails about their orders. */
  orderEmails?: boolean
  profile: Pick<Recipient, 'name' | 'phone' | 'address' | 'ward' | 'provinceId'>
}

export interface FlashItem {
  bookId: string
  /** Lower than the normal price. */
  price: number
  slots: number
  /** Slots still free, and never more than the copies in stock. */
  left: number
  perUserLimit: number
  /** Copies that this person can still get at the sale price. */
  mine: number
  /** The same two before the sale opens to everyone, when only half of the slots are sold. Null for who has no early time. */
  earlyLeft: number | null
  earlyMine: number | null
}

/** The flash sale that is running, or the next one within a day. */
export interface Flash {
  id: number
  title: string
  /** For everyone. */
  startsAt: string
  /** For this person: a tier can get in earlier. */
  opensAt: string
  endsAt: string
  items: FlashItem[]
  /** Milliseconds that the clock of the server is ahead of this one. */
  offset: number
  /** Open to this person. */
  running: boolean
  /** Open to this person, but not to everyone yet. */
  early: boolean
}

/** What belongs to one demo account, or to the guest (without an account). */
export interface Owned {
  cart: CartItem[]
  /** Book ids, newest first. Always empty for the guest. */
  favorites: string[]
  orders: Order[]
  account: Account | null
}

/** The cart, orders and account at the top level belong to whoever is active. */
export interface ShopState extends Owned {
  /** Shows the way to the admin pages. The database checks the right again on every call. */
  isAdmin?: boolean
  /** Null for the guest. */
  accountId: string | null
  /** Everyone who is not active, by account id; the guest is stored as "guest". */
  parked: Record<string, Owned>
  /** Copies sold by demo orders, by book id. */
  sold: Record<string, number>
  /** Online only. */
  flash?: Flash | null
}
