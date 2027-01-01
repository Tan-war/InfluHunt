import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronRight, Menu, X } from 'lucide-react'
import { Logo } from './Logo.jsx'
import { btnNavy, container, focusRing, outlinePill } from './brandStyles.js'
import { loginPath } from '../../lib/redirect.js'

const navLink = `rounded-md text-[15px] font-semibold text-brand-navy transition-opacity duration-200 ease-in-out hover:opacity-70 ${focusRing}`

function scrollToHowItWorks(e) {
  const target = document.getElementById('how-it-works')
  if (!target) return
  e.preventDefault()
  target.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const menuLink = `flex h-14 items-center justify-between border-b border-brand-border text-base font-bold text-brand-navy ${focusRing}`
const menuButton = `-mr-2.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-brand-navy transition-colors duration-200 ease-in-out hover:bg-brand-bg md:hidden ${focusRing}`

// The full-screen menu behind the three lines on phones. Closes with ×, Escape or any link.
function PhoneMenu({ signUpTo, onHowItWorks, onClose }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
    }
  }, [onClose])

  const arrow = <ChevronRight size={18} className="text-brand-slate" aria-hidden="true" />
  return (
    <div role="dialog" aria-modal="true" aria-label="Menu" className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-white px-4 pb-safe md:hidden">
      <div className="flex h-14 shrink-0 items-center justify-between">
        <Logo />
        <button type="button" onClick={onClose} aria-label="Close menu" autoFocus className={menuButton}>
          <X size={24} />
        </button>
      </div>
      <nav className="mt-1" aria-label="Menu">
        {onHowItWorks ? (
          <a
            href="#how-it-works"
            onClick={(e) => {
              e.preventDefault()
              onClose()
              // After the menu has gone, so the page can scroll again.
              setTimeout(onHowItWorks, 50)
            }}
            className={menuLink}
          >
            How it works {arrow}
          </a>
        ) : (
          <Link to="/#how-it-works" onClick={onClose} className={menuLink}>
            How it works {arrow}
          </Link>
        )}
        <Link to={loginPath('/recruiter/talent', 'recruiter')} onClick={onClose} className={menuLink}>
          Find talent {arrow}
        </Link>
        <Link to="/find" onClick={onClose} className={menuLink}>
          Find work {arrow}
        </Link>
      </nav>
      <div className="mt-auto flex flex-col gap-3 pt-8">
        <Link to={signUpTo} onClick={onClose} className={`${btnNavy} h-[52px]`}>
          Sign up
        </Link>
        <Link to="/login" state={{ logIn: true }} onClick={onClose} className={`${outlinePill} h-[52px]`}>
          Log in
        </Link>
      </div>
    </div>
  )
}

// Logged-out nav for the brand pages. On phones the links move into a menu. ctaLabel/ctaTo set the pill button on the right.
export default function BrandNav({ ctaLabel, ctaTo }) {
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <header className="sticky top-0 z-30 border-b border-brand-border bg-white font-brand web:static">
      <nav className={`${container} flex h-14 items-center justify-between gap-3 md:h-[76px] md:gap-6`} aria-label="Main">
        <Logo />
        <div className="flex items-center gap-1.5 md:gap-6">
          {pathname === '/' ? (
            <a href="#how-it-works" onClick={scrollToHowItWorks} className={`${navLink} hidden md:inline`}>
              How it works
            </a>
          ) : (
            <Link to="/#how-it-works" className={`${navLink} hidden md:inline`}>
              How it works
            </Link>
          )}
          <Link to={loginPath('/recruiter/talent', 'recruiter')} className={`${navLink} hidden md:inline`}>
            Find talent
          </Link>
          {/* Hidden on the opportunities page itself: the visitor is already there. */}
          {pathname !== '/find' && (
            <Link to="/find" className={`${navLink} hidden md:inline`}>
              Find work
            </Link>
          )}
          <Link to={ctaTo} className={`${btnNavy} h-11 max-md:h-10 px-[18px] text-[15px] md:px-6 md:text-base`}>
            {ctaLabel}
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            className={menuButton}
          >
            <Menu size={24} />
          </button>
        </div>
      </nav>
      {menuOpen && (
        <PhoneMenu
          signUpTo={pathname === '/' ? loginPath('/find', 'applicant') : ctaTo}
          onHowItWorks={
            pathname === '/'
              ? () => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              : null
          }
          onClose={() => setMenuOpen(false)}
        />
      )}
    </header>
  )
}

// Placeholder while auth loads, so neither nav flashes: same bar, logo only.
export function BrandNavPlaceholder() {
  return (
    <header className="border-b border-brand-border bg-white font-brand">
      <div className={`${container} flex h-14 items-center md:h-[76px]`}>
        <Logo />
      </div>
    </header>
  )
}
