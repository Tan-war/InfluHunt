import { Link, useLocation } from 'react-router-dom'
import { Logo } from './Logo.jsx'
import { btnNavy, container, focusRing } from './brandStyles.js'
import { loginPath } from '../../lib/redirect.js'

const navLink = `rounded-md text-[15px] font-semibold text-brand-navy transition-opacity duration-200 ease-in-out hover:opacity-70 ${focusRing}`

function scrollToHowItWorks(e) {
  const target = document.getElementById('how-it-works')
  if (!target) return
  e.preventDefault()
  target.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

// Logged-out nav for the brand pages. ctaLabel/ctaTo set the pill button on the right.
export default function BrandNav({ ctaLabel, ctaTo }) {
  const { pathname } = useLocation()

  return (
    <header className="border-b border-brand-border bg-white font-brand">
      <nav className={`${container} flex h-[76px] items-center justify-between gap-6`} aria-label="Main">
        <Logo />
        <div className="flex items-center gap-6">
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
          <Link to={ctaTo} className={`${btnNavy} h-11`}>
            {ctaLabel}
          </Link>
        </div>
      </nav>
    </header>
  )
}

// Placeholder while auth loads, so neither nav flashes: same bar, logo only.
export function BrandNavPlaceholder() {
  return (
    <header className="border-b border-brand-border bg-white font-brand">
      <div className={`${container} flex h-[76px] items-center`}>
        <Logo />
      </div>
    </header>
  )
}
