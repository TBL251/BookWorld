/** Five stars, filled from the left in proportion. The number is read out instead of the drawing. */
export function Stars({ rating }: { rating: number }) {
  return (
    <span role="img" aria-label={`${String(rating).replace('.', ',')} trên 5 sao`} className="relative inline-block whitespace-nowrap">
      <span aria-hidden="true" className="opacity-30">
        ★★★★★
      </span>
      <span aria-hidden="true" className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${rating * 20}%` }}>
        ★★★★★
      </span>
    </span>
  )
}
