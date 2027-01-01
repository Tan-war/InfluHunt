import { useEffect, useId, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { SheetHandle } from './Modal.jsx'

// A panel that slides up from the bottom of the screen (phones). Closes with the close
// button, Escape or a tap on the backdrop. brand: the navy/orange look. footer stays pinned below the scrolling content.
export default function BottomSheet({ title, onClose, footer, brand = false, children }) {
  const [shown, setShown] = useState(false)
  const titleId = useId()
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(true))
    const onKey = (e) => {
      if (e.key === 'Escape') onCloseRef.current()
    }
    document.addEventListener('keydown', onKey)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
    }
  }, [])

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end transition-opacity duration-200 ease-in-out ${brand ? 'bg-brand-navy/40' : 'bg-black/40'} ${
        shown ? 'opacity-100' : 'opacity-0'
      }`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`flex max-h-[90dvh] w-full flex-col rounded-t-[24px] bg-white pt-3 transition-transform duration-200 ease-in-out ${brand ? 'font-brand text-brand-navy' : ''} ${
          shown ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <SheetHandle />
        <div className="flex items-center justify-between gap-4 px-4 pb-1">
          <h2 id={titleId} className={`text-xl tracking-tight ${brand ? 'font-extrabold' : 'font-semibold'}`}>
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={`-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors duration-200 ease-in-out ${
              brand ? 'text-brand-navy hover:bg-brand-bg' : 'text-muted hover:bg-page hover:text-ink'
            }`}
          >
            <X size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 pb-4 pt-2">{children}</div>
        {footer && <div className="border-t border-brand-border px-4 pt-3 pb-safe">{footer}</div>}
      </div>
    </div>
  )
}
