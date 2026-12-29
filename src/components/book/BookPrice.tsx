import { formatPrice } from '../../services/pricing'
import { percentOff } from '../../services/flashSale'

/** The normal price of a deal, struck through, and how much is saved. */
export function OldPrice({ price, normal }: { price: number; normal: number }) {
  const percent = percentOff(price, normal)
  return (
    <>
      <span className="sr-only">Giá gốc </span>
      <s>{formatPrice(normal)}</s>
      {percent > 0 && <strong className="ml-2">−{percent}%</strong>}
    </>
  )
}
