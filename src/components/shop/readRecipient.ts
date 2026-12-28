import { validateRecipient, type RecipientErrors } from '../../services/orders'
import type { Recipient } from '../../types'

/** Reads and checks the RecipientFields of a form, and focuses the first wrong one. */
export function readRecipient(form: HTMLFormElement): { recipient: Recipient; errors: RecipientErrors; valid: boolean } {
  const data = new FormData(form)
  const read = (name: keyof Recipient) => String(data.get(name) ?? '').trim()
  const recipient = { name: read('name'), phone: read('phone'), address: read('address'), note: read('note') }
  const errors = validateRecipient(recipient)
  const [firstWrong] = Object.keys(errors)
  if (firstWrong) form.querySelector<HTMLInputElement>(`[name=${firstWrong}]`)!.focus()
  return { recipient, errors, valid: !firstWrong }
}
