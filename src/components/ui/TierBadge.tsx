import { findTier, type TierId } from '../../data/membership'

/** Marks a paid tier in the colour it has on the membership page, as large as the text around it. The free tier has none. */
export function TierBadge({ tier }: { tier: TierId }) {
  const { name, price, background, foreground } = findTier(tier)
  return price > 0 ? (
    <span className="inline-block px-[0.4em] leading-snug font-bold" style={{ background, color: foreground }}>
      {name}
    </span>
  ) : null
}
