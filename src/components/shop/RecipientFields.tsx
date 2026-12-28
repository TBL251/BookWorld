import type { RecipientErrors } from '../../services/orders'
import type { Recipient } from '../../types'

const fields = [
  { name: 'name', label: 'Họ tên', type: 'text', autoComplete: 'name' },
  { name: 'phone', label: 'Số điện thoại', type: 'tel', autoComplete: 'tel' },
  { name: 'address', label: 'Địa chỉ', type: 'text', autoComplete: 'street-address' },
  { name: 'note', label: 'Ghi chú (không bắt buộc)', type: 'text', autoComplete: 'off' },
] as const

interface RecipientFieldsProps {
  errors: RecipientErrors
  defaults?: Partial<Recipient>
  withNote?: boolean
}

/** Uncontrolled inputs; read them with `readRecipient`. */
export function RecipientFields({ errors, defaults, withNote }: RecipientFieldsProps) {
  return fields
    .filter(({ name }) => name !== 'note' || withNote)
    .map(({ name, label, type, autoComplete }) => (
      <div key={name} className="mt-5">
        <label htmlFor={name} className="font-medium">
          {label}
        </label>
        <input
          id={name}
          name={name}
          type={type}
          defaultValue={defaults?.[name]}
          autoComplete={autoComplete}
          maxLength={200}
          required={name !== 'note'}
          aria-invalid={errors[name] ? true : undefined}
          aria-describedby={errors[name] ? `${name}-error` : undefined}
          className="field mt-1"
        />
        {errors[name] && (
          <p id={`${name}-error`} className="mt-1 text-sm font-medium text-error">
            {errors[name]}
          </p>
        )}
      </div>
    ))
}
