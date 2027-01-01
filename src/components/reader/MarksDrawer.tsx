import { X } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Chapter } from '../../data/ebooks'
import { useSaved } from '../../hooks/useSaved'
import type { Mark } from '../../services/reading'
import { Dialog } from '../ui/Dialog'

interface MarksDrawerProps {
  open: boolean
  onClose: () => void
  chapters: Chapter[]
  marks: Mark[]
  /** As the page of the reader. */
  dark: boolean
  linkTo: (mark: Mark) => string
  /** False when the browser refuses to store it. */
  onNote: (mark: Mark, note: string) => boolean
  onRemove: (mark: Mark) => void
}

const excerpt = (text: string) => (text.length > 110 ? `${text.slice(0, 110).trimEnd()}…` : text)

export function MarksDrawer({ open, onClose, chapters, marks, dark, linkTo, onNote, onRemove }: MarksDrawerProps) {
  return (
    <Dialog open={open} onClose={onClose} labelledBy="marks-title" className={`drawer ${dark ? 'bg-ink text-paper' : ''}`}>
      <div data-theme={dark ? 'dark' : 'light'} className="flex h-full flex-col">
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <h2 id="marks-title" className="text-2xl font-extrabold tracking-tight">
            Dấu trang
          </h2>
          <button type="button" aria-label="Đóng dấu trang" className="grid size-11 place-items-center" onClick={onClose}>
            <X aria-hidden="true" />
          </button>
        </div>
        {marks.length === 0 ? (
          <p className="px-5 py-6">Chưa có dấu trang. Đọc tới đoạn bạn thích rồi bấm “Đánh dấu đoạn này”.</p>
        ) : (
          <ul data-lenis-prevent className="flex-1 divide-y divide-current/20 overflow-y-auto overscroll-contain px-5">
            {marks.map((mark) => {
              const id = `note-${mark.chapter}-${mark.block}`
              return (
                <li key={id} className="py-5">
                  <Link to={linkTo(mark)} className="block hover:underline" onClick={onClose}>
                    <span className="font-bold">{chapters[mark.chapter]?.title}</span>
                    <br />
                    {excerpt(chapters[mark.chapter]?.blocks[mark.block] ?? '')}
                  </Link>
                  <NoteField id={id} note={mark.note} dark={dark} onNote={(note) => onNote(mark, note)} />
                  <button type="button" className="min-h-11 text-sm font-medium underline" onClick={() => onRemove(mark)}>
                    Xóa dấu trang này
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Dialog>
  )
}

function NoteField({ id, note, dark, onNote }: { id: string; note: string; dark: boolean; onNote: (note: string) => boolean }) {
  const [saved, report] = useSaved()
  return (
    <>
      <label htmlFor={id} className="mt-3 block text-sm font-medium">
        Ghi chú
      </label>
      <textarea
        id={id}
        rows={2}
        maxLength={500}
        className={`field mt-1 ${dark ? 'border-soft bg-transparent text-paper' : ''}`}
        value={note}
        onChange={(event) => report(onNote(event.target.value))}
      />
      <p role="status" className="min-h-6 text-sm">
        {saved}
      </p>
    </>
  )
}
