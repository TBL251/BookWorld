/** For the six digits of an email. */
export function CodeField({ autoFocus }: { autoFocus?: boolean }) {
  return (
    <label className="mt-5 block font-medium">
      Mã 6 chữ số
      <input
        name="code"
        required
        autoFocus={autoFocus}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="\s*(\d\s*){6}"
        title="Mã gồm 6 chữ số"
        className="field mt-1 text-2xl font-bold tracking-[0.3em] tabular-nums"
      />
    </label>
  )
}
