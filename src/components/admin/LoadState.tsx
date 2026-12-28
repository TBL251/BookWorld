/** Why the last request failed. */
export function LoadState({ error, onRetry }: { error: string; onRetry: () => Promise<void> }) {
  if (!error) return null
  return (
    <p role="alert" className="mt-6 font-medium text-error">
      {error}{' '}
      <button type="button" className="min-h-11 underline" onClick={() => void onRetry()}>
        Thử lại
      </button>
    </p>
  )
}
