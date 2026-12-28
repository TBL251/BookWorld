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
}

export interface CartItem {
  bookId: string
  quantity: number
}

export interface Recipient {
  name: string
  phone: string
  address: string
  note: string
}

export interface OrderLine {
  bookId: string
  title: string
  unitPrice: number
  quantity: number
}

export interface Price {
  subtotal: number
  memberDiscount: number
  codeDiscount: number
  pointsUsed: number
  pointsDiscount: number
  total: number
  pointsEarned: number
}

export interface Order extends Price {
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
}

export interface Account {
  points: number
  tier: TierId
  startedAt: string
  /** Null on the free tier. */
  expiresAt: string | null
  history: MembershipChange[]
  profile: Pick<Recipient, 'name' | 'phone' | 'address'>
}

/** What belongs to one demo account, or to the guest (without an account). */
export interface Owned {
  cart: CartItem[]
  orders: Order[]
  account: Account | null
}

/** The cart, orders and account at the top level belong to whoever is active. */
export interface ShopState extends Owned {
  /** Null for the guest. */
  accountId: string | null
  /** Everyone who is not active, by account id; the guest is stored as "guest". */
  parked: Record<string, Owned>
  /** Copies sold by demo orders, by book id. */
  sold: Record<string, number>
}
