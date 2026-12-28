import { validateRecipient, type RecipientErrors } from '../../services/orders'
import type { Recipient } from '../../types'

/** Reads and checks the RecipientFields of a form, and focuses the first wrong one. */
export function readRecipient(form: HTMLFormElement): { recipient: Recipient; errors: RecipientErrors; valid: boolean } {
  const data = new FormData(form)
  const read = (name: keyof Recipient) => String(data.get(name) ?? '').trim()
  const recipient: Recipient = {
    name: read('name'),
    phone: read('phone'),
    address: read('address'),
    note: read('note'),
    // Only the online form asks for these.
    ...(data.has('provinceId') && { provinceId: read('provinceId'), ward: read('ward') }),
  }
  const errors = validateRecipient(recipient)
  const [firstWrong] = Object.keys(errors)
  if (firstWrong) form.querySelector<HTMLElement>(`[name=${firstWrong}]`)!.focus()
  return { recipient, errors, valid: !firstWrong }
}
