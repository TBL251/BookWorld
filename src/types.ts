import type { CategoryId, MoodId } from './data/books'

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
  total: number
}

export interface Order extends Price {
  id: string
  createdAt: string
  lines: OrderLine[]
  code: string
  recipient: Recipient
}

export interface ShopState {
  cart: CartItem[]
  /** Copies sold by demo orders, by book id. */
  sold: Record<string, number>
  orders: Order[]
}
