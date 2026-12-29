import { Heart } from 'lucide-react'
import { useShop } from '../../context/shop'
import { useRequireAccount } from '../../hooks/useRequireAccount'
import type { Book } from '../../types'

export function FavoriteButton({ book }: { book: Book }) {
  const { state, setFavorite } = useShop()
  const requireAccount = useRequireAccount()
  const saved = state.favorites.includes(book.id)

  return (
    <button
      type="button"
      className="grid size-11 place-items-center"
      aria-label={saved ? `Bỏ ${book.title} khỏi yêu thích` : `Thêm ${book.title} vào yêu thích`}
      // What the button showed when it was pressed, also when the account arrives only after that.
      onClick={() => requireAccount('để lưu sách yêu thích', () => setFavorite(book.id, !saved))}
    >
      <Heart size={22} fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
    </button>
  )
}
