import { Link } from 'react-router-dom'
import { focusRing } from './brandStyles.js'

// Two joined loops, like an infinity sign. Scales with width; height follows the 30:16 ratio.
export function LogoMark({ width = 30, left = 'stroke-brand-navy', right = 'stroke-brand-orange', className = '' }) {
  return (
    <svg
      viewBox="0 0 30 16"
      width={width}
      height={(width * 16) / 30}
      fill="none"
      strokeWidth="3"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <ellipse cx="8.5" cy="8" rx="6.5" ry="5.5" className={left} />
      <ellipse cx="21.5" cy="8" rx="6.5" ry="5.5" className={right} />
    </svg>
  )
}

// onNavy: white and orange version for navy backgrounds (sign-in page).
export function Logo({ small = false, onNavy = false }) {
  return (
    <Link to="/" className={`inline-flex items-center gap-2.5 rounded-md ${focusRing}`} aria-label="InfluHunt home">
      <LogoMark width={onNavy ? 34 : small ? 22 : 30} left={onNavy ? 'stroke-white' : undefined} />
      <span className={`${small ? 'text-lg' : 'text-2xl'} font-extrabold tracking-[-0.02em]`}>
        <span className={onNavy ? 'text-white' : 'text-brand-navy'}>Influ</span>
        <span className="text-brand-orange">Hunt</span>
      </span>
    </Link>
  )
}
