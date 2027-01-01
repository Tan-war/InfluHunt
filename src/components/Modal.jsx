import { useEffect, useId, useRef, useState } from 'react'
import { X } from 'lucide-react'

// The little bar at the top of a phone sheet.
export function SheetHandle() {
  return <span aria-hidden="true" className="mx-auto mb-4 block h-1 w-10 rounded-full bg-brand-haze md:hidden" />
}

// Soft fade-in pop-up. Closes with the close button or Escape,
// and on a backdrop click when closeOnBackdrop is set.
// brand: the navy/orange look (My job listings): 480px wide, an icon above the title, no
// close button on the web (the pop-up's own buttons and Escape close it).
// On phones both looks are a sheet that slides up from the bottom of the screen.
export default function Modal({ title, onClose, closeOnBackdrop = false, brand = false, icon = null, children }) {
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

  const slide = `transition-transform duration-200 ease-in-out ${shown ? 'translate-y-0' : 'translate-y-full md:translate-y-0'}`

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center transition-opacity duration-200 ease-in-out md:items-center md:p-4 ${
        brand ? 'bg-brand-navy/40' : 'bg-black/40'
      } ${shown ? 'opacity-100' : 'opacity-0'}`}
      onMouseDown={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) onClose()
      }}
    >
      {brand ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className={`relative max-h-[90dvh] w-full overflow-y-auto rounded-t-[24px] bg-white px-4 pb-safe pt-3 font-brand text-brand-navy shadow-xl md:max-w-[480px] md:rounded-[24px] md:p-8 ${slide}`}
        >
          <SheetHandle />
          {icon}
          <h2 id={titleId} className={`${icon ? 'mt-4 pr-10 md:mt-5 web:pr-0 ' : 'pr-10 web:pr-0 '}text-[22px] font-extrabold leading-tight tracking-[-0.015em] text-brand-navy md:text-[24px]`}>
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-2 top-5 flex h-11 w-11 items-center justify-center rounded-full text-brand-navy transition-colors duration-200 ease-in-out hover:bg-brand-bg md:right-5 md:top-6 web:hidden"
          >
            <X size={22} />
          </button>
          {children}
        </div>
      ) : (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`max-h-[90dvh] w-full overflow-y-auto rounded-t-[24px] bg-white px-4 pb-safe pt-3 shadow-xl md:max-w-xl md:rounded-card md:p-6 ${slide}`}
      >
        <SheetHandle />
        <div className="flex items-start justify-between gap-4">
          <h2 id={titleId} className="text-xl font-semibold tracking-tight">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="-mr-2 -mt-1 flex h-11 w-11 shrink-0 md:h-9 md:w-9 items-center justify-center rounded-full text-muted transition-colors duration-200 ease-in-out hover:bg-page hover:text-ink"
          >
            <X size={20} />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
      )}
    </div>
  )
}
