import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigationType, useSearchParams } from 'react-router-dom'
import { Search, SlidersHorizontal, X } from 'lucide-react'
import BottomSheet from '../components/BottomSheet.jsx'
import Modal from '../components/Modal.jsx'
import ApplicationTracker from '../components/ApplicationTracker.jsx'
import CreatorChatLink from '../components/chat/CreatorChatLink.jsx'
import Spinner from '../components/Spinner.jsx'
import { btnNavy, container, focusRing, outlinePill } from '../components/brand/brandStyles.js'
import {
  EXPERIENCE_LEVELS,
  JOB_TYPES,
  experienceLabel,
  fetchOpenJobs,
  formatJobLocation,
  formatJobPay,
  jobTypeLabel,
} from '../lib/jobs.js'
import { getListScroll, saveListScroll } from '../lib/storage.js'
import { fetchMyApplications } from '../lib/applications.js'
import { useAuth } from '../lib/auth.jsx'

// param is the URL query key, so searches and filters survive navigation and can be shared.
const LOCATION_FILTER = { Remote: 'remote', 'On-site': 'city', Hybrid: 'hybrid' }
const FILTERS = [
  { key: 'jobType', param: 'type', label: 'Job type', options: ['All', ...JOB_TYPES.map((t) => t.label)] },
  { key: 'experience', param: 'experience', label: 'Experience', options: ['All', ...EXPERIENCE_LEVELS.map((e) => e.label)] },
  { key: 'location', param: 'mode', label: 'Work mode', options: ['All', ...Object.keys(LOCATION_FILTER)] },
  { key: 'pay', param: 'pay', label: 'Pay', options: ['All', 'Paid', 'Unpaid'] },
]

// Last list fetched, so coming back to this page shows it straight away (and can restore
// the scroll position) while a fresh copy loads.
let cachedJobs = null

function filtersFromParams(params) {
  return Object.fromEntries(
    FILTERS.map(({ key, param, options }) => {
      const value = params.get(param)
      return [key, options.includes(value) ? value : 'All']
    }),
  )
}

function matchesFilters(job, filters) {
  if (filters.jobType !== 'All' && jobTypeLabel(job.job_type) !== filters.jobType) return false
  if (filters.experience !== 'All' && experienceLabel(job.experience_required) !== filters.experience) return false
  if (filters.location !== 'All' && job.location_type !== LOCATION_FILTER[filters.location]) return false
  if (filters.pay === 'Paid' && job.pay_type === 'unpaid') return false
  if (filters.pay === 'Unpaid' && job.pay_type !== 'unpaid') return false
  return true
}

const statusText = 'mt-12 text-center text-[17px] font-medium text-brand-slate'

// One filter as a row of pills. Clicking a pill sets that option in the URL.
function FilterGroup({ label, options, value, onSelect }) {
  return (
    <div role="group" aria-label={label}>
      <p className="text-sm font-bold text-brand-navy">{label}</p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {options.map((option) => {
          const active = option === value
          return (
            <button
              key={option}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(option)}
              className={`inline-flex h-11 items-center whitespace-nowrap rounded-full border px-4 text-[15px] font-semibold transition-colors duration-200 ease-in-out md:h-9 ${focusRing} ${
                active
                  ? 'border-brand-navy bg-brand-navy text-white'
                  : 'border-brand-border bg-white text-brand-navy hover:border-brand-navy'
              }`}
            >
              {option}
            </button>
          )
        })}
      </div>
    </div>
  )
}

const cardChip = 'inline-flex h-7 items-center rounded-full bg-brand-lilac px-3 text-[13px] font-semibold text-brand-navy'

function OpportunityCard({ job, applied, onViewApplication }) {
  return (
    <li className="flex flex-col overflow-hidden rounded-card border border-brand-border bg-white transition duration-200 ease-in-out hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(23,20,46,0.08)]">
      <div className="flex h-[52px] items-center justify-between gap-3 bg-brand-peach px-4 max-md:h-11 md:px-5">
        <span className="truncate text-[15px] font-extrabold text-brand-navy">{job.brand_name}</span>
        {job.platforms[0] && (
          <span className="inline-flex h-6 shrink-0 items-center rounded-full bg-white px-2.5 text-[13px] font-semibold text-brand-navy">
            {job.platforms[0]}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4 md:p-5">
        <h2 className="text-xl font-extrabold leading-[1.2] tracking-[-0.02em] text-brand-navy md:text-[24px]">{job.title}</h2>
        {job.niche && <p className="mt-2 text-[15px] font-medium text-brand-slate">{job.niche}</p>}
        <div className="mt-2 flex flex-wrap gap-2">
          <span className={cardChip}>{formatJobLocation(job)}</span>
          <span className={cardChip}>{jobTypeLabel(job.job_type)}</span>
        </div>

        <div className="mt-auto">
          <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-brand-border pt-3">
            <p className="text-lg font-extrabold text-brand-navy">{formatJobPay(job)}</p>
            <Link
              to={`/jobs/${job.id}`}
              state={{ fromList: true }}
              className={`inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-full bg-brand-navy px-5 text-[15px] font-bold text-white md:px-[22px] md:text-base transition-opacity duration-200 ease-in-out hover:opacity-90 ${focusRing}`}
            >
              View details
            </Link>
          </div>
          {applied && (
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={onViewApplication}
                className={`rounded text-sm font-semibold max-md:h-11 text-brand-rust hover:underline ${focusRing}`}
              >
                View application
              </button>
            </div>
          )}
        </div>
      </div>
    </li>
  )
}

export default function FindOpportunities() {
  const { role } = useAuth()
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const filters = filtersFromParams(params)
  const [sheetOpen, setSheetOpen] = useState(false) // the phone filters
  const [trackedJob, setTrackedJob] = useState(null) // job whose application pop-up is open
  // The applicant's applications by job id, for "View application" and the tracker.
  const [applications, setApplications] = useState({})
  useEffect(() => {
    if (role !== 'applicant') {
      setApplications({})
      return
    }
    let active = true
    fetchMyApplications()
      .then((rows) => active && setApplications(Object.fromEntries(rows.map((a) => [a.job_id, a]))))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [role])
  const [jobs, setJobs] = useState(cachedJobs)
  const [loadError, setLoadError] = useState(false)

  // Open jobs only: closed ones (by the recruiter, or past apply-by) never show here.
  useEffect(() => {
    let active = true
    fetchOpenJobs()
      .then((list) => {
        cachedJobs = list
        if (active) setJobs(list)
      })
      .catch(() => {
        if (active && !cachedJobs) setLoadError(true)
      })
    return () => {
      active = false
    }
  }, [])

  const q = query.trim().toLowerCase()
  const results = (jobs ?? []).filter(
    (job) =>
      (job.title.toLowerCase().includes(q) || job.brand_name.toLowerCase().includes(q)) && matchesFilters(job, filters),
  )
  const activeFilters = FILTERS.filter(({ key }) => filters[key] !== 'All')
  const hasActiveFilter = Object.values(filters).some((value) => value !== 'All')

  const clearFilters = () => updateParams(Object.fromEntries(FILTERS.map(({ param }) => [param, null])))

  // replace, not push, so typing doesn't fill the back button history.
  function updateParams(changes) {
    const next = new URLSearchParams(params)
    for (const [param, value] of Object.entries(changes)) {
      if (value && value !== 'All') next.set(param, value)
      else next.delete(param)
    }
    setParams(next, { replace: true })
  }

  // Keep the scroll position, and restore it when coming back (Back link or browser back).
  const { search } = useLocation()
  const navigationType = useNavigationType()
  const loaded = jobs !== null
  const restoredRef = useRef(false)
  useLayoutEffect(() => {
    // Once, as soon as the list is on screen; later search/filter changes keep the position.
    if (!loaded || restoredRef.current) return
    restoredRef.current = true
    const saved = getListScroll()
    if (navigationType === 'POP' && saved && saved.search === search) window.scrollTo(0, saved.y)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded])
  // Layout effect so the listener is gone before the next page resets its scroll. Starts
  // once the list has loaded, so the short loading page doesn't overwrite a saved position.
  useLayoutEffect(() => {
    if (!loaded) return
    const onScroll = () => saveListScroll(search, window.scrollY)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [search, loaded])

  return (
    <div className="min-h-screen bg-brand-bg font-brand text-brand-navy">
      <div className={`${container} pb-8 pt-5 md:pb-20 md:pt-10 web:pt-[50px]`}>
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-6 web:gap-10">
          <div>
            <h1 className="text-[26px] font-extrabold leading-[1.1] tracking-[-0.03em] text-brand-navy md:text-[36px] web:text-[52px] web:leading-[1.05] web:tracking-[-0.035em]">
              Find opportunities
            </h1>
            <p className="mt-1 text-[15px] font-medium text-brand-slate md:mt-1.5 md:text-base web:text-lg">Work with influencers you already watch.</p>
          </div>
          <div className="w-full md:w-[300px] md:shrink-0 web:w-[420px]">
            <label htmlFor="job-search" className="block text-sm font-bold text-brand-navy max-md:sr-only">
              Search
            </label>
            <div className="flex items-center gap-2">
            <span className="relative block min-w-0 flex-1 md:mt-2">
            <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-brand-slate web:hidden" aria-hidden="true" />
            <input
              id="job-search"
              type="search"
              value={query}
              onChange={(e) => updateParams({ q: e.target.value })}
              placeholder="Search role or channel"
              className={`h-12 w-full rounded-[14px] border border-brand-border bg-white pl-11 pr-3 text-[16px] web:px-[18px] web:text-[17px] font-medium text-brand-navy placeholder:text-brand-slate transition-colors duration-200 ease-in-out focus:border-brand-navy ${focusRing}`}
            />
            </span>
            {/* Phones: the filters are in a sheet behind this button. */}
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              aria-label={activeFilters.length > 0 ? `Filters, ${activeFilters.length} on` : 'Filters'}
              aria-haspopup="dialog"
              className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] border border-brand-navy bg-white text-brand-navy md:hidden ${focusRing}`}
            >
              <SlidersHorizontal size={20} aria-hidden="true" />
              {activeFilters.length > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-peach px-1 text-[11px] font-extrabold ring-2 ring-brand-bg">
                  {activeFilters.length}
                </span>
              )}
            </button>
            </div>
          </div>
        </div>

        <div className="mt-5 hidden gap-5 rounded-[20px] bg-brand-lilac p-5 md:grid md:grid-cols-2 web:flex web:flex-row web:flex-wrap web:gap-x-6 web:px-6">
          {FILTERS.map(({ key, param, label, options }) => (
            <FilterGroup
              key={key}
              label={label}
              options={options}
              value={filters[key]}
              onSelect={(option) => updateParams({ [param]: option })}
            />
          ))}
        </div>

        {activeFilters.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2 md:hidden" aria-label="Filters on">
            {activeFilters.map(({ key, param }) => (
              <li key={key}>
                <button
                  type="button"
                  onClick={() => updateParams({ [param]: null })}
                  aria-label={`Remove ${filters[key]}`}
                  className={`inline-flex h-11 items-center gap-1.5 rounded-full bg-brand-lilac px-4 text-sm font-bold text-brand-navy ${focusRing}`}
                >
                  {filters[key]}
                  <X size={15} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 flex items-center justify-between gap-4 md:mt-6">
          <p className="text-[15px] font-medium text-brand-slate">
            {loaded ? `Showing ${results.length} ${results.length === 1 ? 'opportunity' : 'opportunities'}` : ' '}
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={clearFilters}
              className={`rounded text-[15px] font-semibold text-brand-rust hover:underline ${focusRing}`}
            >
              Clear filters
            </button>
          )}
        </div>

        {loadError ? (
          <p className={statusText}>Couldn't load opportunities. Please refresh to try again.</p>
        ) : !loaded ? (
          <div className="mt-12">
            <Spinner label="Loading opportunities" />
          </div>
        ) : jobs.length === 0 ? (
          <p className={statusText}>No opportunities yet. New gigs are added every week.</p>
        ) : results.length === 0 ? (
          <p className={statusText}>No opportunities match. Try clearing a filter.</p>
        ) : (
          <ul className="mt-3.5 grid grid-cols-1 gap-3 md:mt-5 md:grid-cols-2 md:gap-4 web:grid-cols-3">
            {results.map((job) => (
              <OpportunityCard
                key={job.id}
                job={job}
                applied={Boolean(applications[job.id])}
                onViewApplication={() => setTrackedJob(job)}
              />
            ))}
          </ul>
        )}
      </div>

      {sheetOpen && (
        <BottomSheet
          brand
          title="Filters"
          onClose={() => setSheetOpen(false)}
          footer={
            <div className="flex gap-3">
              <button type="button" onClick={clearFilters} className={`${outlinePill} h-12`}>
                Clear all
              </button>
              <button type="button" onClick={() => setSheetOpen(false)} className={`${btnNavy} min-w-0 flex-1 px-3`}>
                Show {results.length} {results.length === 1 ? 'opportunity' : 'opportunities'}
              </button>
            </div>
          }
        >
          {/* Each tap filters the list straight away, so the button can say how many match. */}
          <div className="space-y-5">
            {FILTERS.map(({ key, param, label, options }) => (
              <FilterGroup
                key={key}
                label={label}
                options={options}
                value={filters[key]}
                onSelect={(option) => updateParams({ [param]: option })}
              />
            ))}
          </div>
        </BottomSheet>
      )}

      {/* Not restyled yet: keeps the app's system font and colours inside the brand page. */}
      {trackedJob && (
        <div className="font-sans text-ink">
          <Modal
            title="Your application"
            onClose={() => setTrackedJob(null)}
            closeOnBackdrop
          >
            <p className="font-medium">{trackedJob.title}</p>
            <p className="text-sm text-muted">{trackedJob.brand_name}</p>
            <div className="mt-6">
              <ApplicationTracker status={applications[trackedJob.id]?.status ?? 'applied'} />
            </div>
            <CreatorChatLink recruiterId={trackedJob.recruiter_id} status={applications[trackedJob.id]?.status} />
          </Modal>
        </div>
      )}
    </div>
  )
}
