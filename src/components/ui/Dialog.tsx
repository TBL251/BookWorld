import { useEffect, useRef, type ReactNode } from 'react'

interface DialogProps {
  open: boolean
  onClose: () => void
  labelledBy: string
  className: string
  children: ReactNode
}

/** Native modal: the browser handles focus, Escape and returning focus to the opener. */
export function Dialog({ open, onClose, labelledBy, className, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const pressed = useRef<EventTarget>(null)

  useEffect(() => {
    const dialog = ref.current!
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      className={className}
      // Escape: closed from above like any other way. By itself the browser tells of it a moment later, and a press that
      // opened it again meanwhile would be undone.
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
      onClose={() => {
        if (!ref.current!.open) onClose()
      }}
      onPointerDown={(event) => {
        pressed.current = event.target
      }}
      onClick={(event) => {
        // Children cover the dialog, so only the backdrop reports the dialog itself. So does a press that began inside,
        // such as selecting text, and ended on the backdrop.
        if (event.target === event.currentTarget && pressed.current === event.currentTarget) onClose()
      }}
    >
      {children}
    </dialog>
  )
}
