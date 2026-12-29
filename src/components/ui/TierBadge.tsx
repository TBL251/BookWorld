import { findTier, type TierId } from '../../data/membership'

const colors: Partial<Record<TierId, string>> = {
  silver: 'bg-[#c7cbff] text-ink',
  gold: 'bg-highlight text-ink',
  platinum: 'bg-indigo text-paper',
}

/** Marks a paid tier in the colour it has on the membership page, as large as the text around it. The free tier has none. */
export function TierBadge({ tier }: { tier: TierId }) {
  return colors[tier] ? <span className={`inline-block px-[0.4em] leading-snug font-bold ${colors[tier]}`}>{findTier(tier).name}</span> : null
}
