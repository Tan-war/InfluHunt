import { Link, useNavigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { focusRing } from './brandStyles.js'

// Pages one level down: on phones a bar with a back arrow and the page's name replaces the
// logo bar. fallback: where back goes when there's no earlier page (a shared link); to: always there.
const BACK_BARS = [
  { test: /^\/recruiter\/jobs\/new$/, title: 'Post an opportunity', fallback: '/recruiter/jobs' },
  { test: /^\/recruiter\/jobs\/[^/]+\/edit$/, title: 'Edit job', fallback: '/recruiter/jobs' },
  { test: /^\/recruiter\/jobs\/[^/]+\/applicants$/, title: 'My job listings', to: '/recruiter/jobs' },
  { test: /^\/recruiter\/candidates\/[^/]+$/, title: 'Applicant', fallback: '/recruiter/talent' },
  { test: /^\/recruiter\/profile$/, title: 'Recruiter profile', fallback: '/recruiter/jobs' },
  { test: /^\/jobs\/[^/]+$/, title: 'Opportunity', fallback: '/find' },
  { test: /^\/recruiters\/[^/]+$/, title: 'Creator', fallback: '/find' },
]
export const backBarFor = (pathname) => BACK_BARS.find((bar) => bar.test.test(pathname)) ?? null

// Pages can add a button on the right (Save draft on the job form) through this element.
export const BACK_BAR_ACTION_ID = 'back-bar-action'

export default function BackBar({ title, to, fallback }) {
  const navigate = useNavigate()
  return (
    <header className="sticky top-0 z-30 border-b border-brand-border bg-white font-brand text-brand-navy md:hidden">
      <div className="flex h-14 items-center gap-1 pl-1 pr-4">
        <Link
          to={to ?? fallback}
          onClick={(e) => {
            // idx 0: the first page of this visit, so "back" would leave the site.
            if (to || !((window.history.state?.idx ?? 0) > 0)) return
            e.preventDefault()
            navigate(-1)
          }}
          aria-label={to ? `Back to ${title}` : 'Back'}
          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${focusRing}`}
        >
          <ChevronLeft size={24} />
        </Link>
        <p className="min-w-0 flex-1 truncate text-base font-bold">{title}</p>
        <div id={BACK_BAR_ACTION_ID} className="flex shrink-0 items-center" />
      </div>
    </header>
  )
}
