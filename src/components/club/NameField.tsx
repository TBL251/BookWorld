export function NameField({ name, onName }: { name: string; onName: (name: string) => void }) {
  return (
    <label className="mt-4 block font-medium">
      Tên hiển thị (mọi người thấy)
      <input value={name} maxLength={50} autoComplete="nickname" className="field mt-1" onChange={(event) => onName(event.target.value)} />
    </label>
  )
}
