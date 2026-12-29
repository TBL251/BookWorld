import { useState, type ReactNode } from 'react'
import { useShipping } from '../../hooks/useShipping'
import { isRemote } from '../../lib/supabase'
import type { RecipientErrors } from '../../services/orders'
import type { Recipient } from '../../types'

interface RecipientFieldsProps {
  errors: RecipientErrors
  defaults?: Partial<Recipient>
  withNote?: boolean
  /** Given by a page that needs the province itself; otherwise the choice is kept here. */
  provinceId?: string
  onProvince?: (id: string) => void
}

type FieldName = keyof RecipientErrors

/** Read the values with `readRecipient`. Online orders have a province and ward; the test version has one address line. */
export function RecipientFields({ errors, defaults, withNote, provinceId, onProvince }: RecipientFieldsProps) {
  const { shipping, failed } = useShipping()
  // Controlled, because the list arrives after the first drawing.
  const [ownProvince, setProvince] = useState(defaults?.provinceId ?? '')
  const province = provinceId ?? ownProvince

  const wrap = (name: FieldName, label: string, children: ReactNode) => (
    <div key={name} className="mt-5">
      <label htmlFor={name} className="font-medium">
        {label}
      </label>
      {children}
      {errors[name] && (
        <p id={`${name}-error`} className="mt-1 text-sm font-medium text-error">
          {errors[name]}
        </p>
      )}
    </div>
  )
  const shared = (name: FieldName) => ({
    id: name,
    name,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `${name}-error` : undefined,
    className: 'field mt-1',
  })
  const input = (name: Exclude<FieldName, 'provinceId' | 'province'>, label: string, autoComplete: string, type = 'text') =>
    wrap(
      name,
      label,
      <input
        {...shared(name)}
        type={type}
        defaultValue={defaults?.[name]}
        autoComplete={autoComplete}
        maxLength={name === 'ward' ? 100 : 200}
        required={name !== 'note'}
      />,
    )

  return (
    <>
      {input('name', 'Họ tên', 'name')}
      {input('phone', 'Số điện thoại', 'tel', 'tel')}
      {isRemote ? (
        <>
          {wrap(
            'provinceId',
            'Tỉnh, thành phố',
            <select
              {...shared('provinceId')}
              value={shipping ? province : ''}
              required
              onChange={(event) => {
                setProvince(event.target.value)
                onProvince?.(event.target.value)
              }}
            >
              <option value="">{shipping ? 'Chọn nơi nhận' : failed ? 'Chưa tải được danh sách' : 'Đang tải…'}</option>
              {shipping?.provinces.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>,
          )}
          {failed && <p className="mt-1 text-sm font-medium text-error">Kiểm tra kết nối mạng rồi tải lại trang để chọn tỉnh.</p>}
          {input('ward', 'Phường, xã', 'address-level3')}
          {input('address', 'Số nhà, tên đường', 'street-address')}
        </>
      ) : (
        input('address', 'Địa chỉ', 'street-address')
      )}
      {withNote && input('note', 'Ghi chú (không bắt buộc)', 'off')}
    </>
  )
}
