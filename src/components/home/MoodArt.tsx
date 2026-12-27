import type { MoodId } from '../../data/books'

const lines = (from: number, to: number, step: number) =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step)

/** Left-hand page of each spread, drawn only with ruled lines and highlighter. */
const art: Record<MoodId, React.ReactNode> = {
  // A lamp going down behind the ruled lines.
  'cham-lai': (
    <>
      <circle cx="150" cy="205" r="82" fill="var(--color-highlight)" />
      {lines(200, 400, 14).map((y, i) => (
        <path key={y} d={`M0 ${y}H300`} stroke="var(--color-indigo)" strokeWidth={2 + i * 0.9} />
      ))}
    </>
  ),
  // One life marked among many.
  'ngam-doi': (
    <>
      {lines(0, 4, 1).flatMap((row) =>
        lines(0, 11, 1).map((col) => {
          const marked = row === 2 && col === 7
          return (
            <path
              key={`${row}-${col}`}
              d={`M${35 + col * 21} ${62 + row * 62}v42`}
              stroke={marked ? 'var(--color-highlight)' : 'var(--color-soft)'}
              strokeOpacity={marked ? 1 : 0.45}
              strokeWidth={marked ? 11 : 3}
            />
          )
        }),
      )}
    </>
  ),
  // Quotation marks for eyes, a highlighter stroke for the grin.
  'cuoi-cho-nhe': (
    <>
      <g fill="var(--color-paper)">
        <path d="M62 118h40v34q0 30-34 38v-16q14-6 14-20H62z" />
        <path d="M198 118h40v34q0 30-34 38v-16q14-6 14-20h-20z" />
      </g>
      <path d="M58 236q92 108 184-8" fill="none" stroke="var(--color-highlight)" strokeWidth="26" />
    </>
  ),
  // A list with things already done.
  'bat-tay-lam': (
    <>
      {lines(0, 3, 1).map((row) => (
        <g key={row} transform={`translate(48 ${78 + row * 68})`} fill="none">
          <path d="M0 0h34v34H0z" stroke="var(--color-paper)" strokeWidth="4" />
          <path d={`M58 17h${[130, 96, 144, 74][row]}`} stroke="var(--color-soft)" strokeWidth="4" />
          {row < 3 && <path d="M5 14l12 14L42-10" stroke="var(--color-highlight)" strokeWidth="9" />}
        </g>
      ))}
    </>
  ),
}

export function MoodArt({ mood }: { mood: MoodId }) {
  return (
    <svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" className="size-full bg-indigo">
      {art[mood]}
    </svg>
  )
}
