import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, ChevronLeft } from 'lucide-react'

// "‹ Back": returns to the previous page in the app (so the listings page comes back
// with its search, filters and scroll). With no previous page, e.g. opened from a
// shared link, it goes to the opportunities page instead.
// With `to`, it always goes to that page instead, labelled `label`.
// fallback: where to go when there's no previous page (default /find).
// className: a different look (the brand pages pass theirs); it also swaps the chevron for an
// arrow, unless chevron is set (the job form keeps a small chevron).
export default function BackLink({ to, fallback = '/find', label = 'Back', className, chevron = false }) {
  const navigate = useNavigate()
  // React Router numbers its history entries (idx 0 = first page of this visit; a
  // redirect that replaces a page keeps its number). Above 0 means an in-app page is
  // behind this one, so "back" won't leave the site (e.g. towards Google after sign-in).
  const hasPrevious = (window.history.state?.idx ?? 0) > 0

  return (
    <Link
      to={to ?? fallback}
      onClick={(e) => {
        if (to || !hasPrevious) return
        e.preventDefault()
        navigate(-1)
      }}
      className={
        className ??
        '-ml-1 inline-flex items-center gap-0.5 text-sm text-accent transition-opacity duration-200 ease-in-out hover:opacity-80'
      }
    >
      {className ? (
        chevron ? <ChevronLeft size={16} aria-hidden="true" /> : <ArrowLeft size={16} aria-hidden="true" />
      ) : (
        <ChevronLeft size={18} />
      )}
      {label}
    </Link>
  )
}
