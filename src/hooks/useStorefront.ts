import { useShop } from '../context/shop'
import { categories, moods } from '../data/books'
import { clubs } from '../data/clubs'
import { ebooks } from '../data/ebooks'
import { tiers } from '../data/membership'
import { showcase } from '../data/showcase'

// Like useCatalogue: reading the shop draws the component again when the server's lists arrive.

export function useTiers() {
  useShop()
  return tiers
}

export function useCategories() {
  useShop()
  return categories
}

export function useMoods() {
  useShop()
  return moods
}

export function useEbooks() {
  useShop()
  return ebooks
}

export function useClubs() {
  useShop()
  return clubs
}

export function useShowcase() {
  useShop()
  return showcase
}
