import { useShop } from '../context/shop'
import { books } from '../data/books'

/** The books on sale. Reading the shop draws the component again when the server's catalogue arrives. */
export function useCatalogue() {
  useShop()
  return books
}
