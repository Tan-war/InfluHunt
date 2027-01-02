import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Users } from 'lucide-react'
import Spinner from '../../components/Spinner.jsx'
import Toast, { useToast } from '../../components/Toast.jsx'
import { CloseModal, EmptyState, JobChips, ReopenModal } from './MyJobs.jsx'
import { backLinkClass, btnNavy, card, focusRing, pageRoot, tabPill, textButton } from '../../components/brand/brandStyles.js'
import { useAuth } from '../../lib/auth.jsx'
import { closeJob, experienceLabel, fetchJob, formatJobPay, jobTypeLabel, reopenJob } from '../../lib/jobs.js'
import { fetchJobApplicants, setApplicationStatus } from '../../lib/applications.js'
import { formatCreatorType } from '../../lib/candidates.js'
import { formatDaysAgo } from '../../lib/format.js'
import { messagePath } from '../../lib/chat/chatService.js'
import { track } from '../../lib/analytics.js'

// ?status= value → which applications it shows. New = still at Applied; Viewed shows under All only.
const FILTERS = [
  { key: 'all', label: 'All', matches: () => true, empty: '' },
  { key: 'new', label: 'New', matches: (a) => a.status === 'applied', empty: 'No new applicants.' },
  { key: 'shortlisted', label: 'Shortlisted', matches: (a) => a.status === 'shortlisted', empty: 'No one shortlisted yet.' },
  {
    key: 'not_selected',
    label: 'Not selected',
    matches: (a) => a.status === 'not_selected',
    empty: 'No one marked as not a fit.',
  },
]

const column = 'mx-auto w-full max-w-[1024px] px-4 md:px-6'
// Edit / Close listing / Reopen in the job card: same look as on the My job listings cards.
const linkAction = `${textButton} max-md:inline-flex max-md:h-11 max-md:items-center`
const smallChip = 'inline-flex h-7 max-w-full items-center whitespace-nowrap rounded-full px-2.5 text-[13px] font-bold text-brand-navy'
const actionPill = `inline-flex h-11 items-center justify-center whitespace-nowrap rounded-full border px-[18px] text-[15px] md:text-base font-bold text-brand-navy transition-colors duration-200 ease-in-out ${focusRing}`

// Not a fit and Undo: outlined buttons on phones, quiet text from 768px.
const quietAction = `${textButton} h-11 rounded-full border border-brand-border text-[15px] md:h-auto md:rounded md:border-0 md:text-base`

const STATUS_PILL = {
  shortlisted: { label: 'Shortlisted', className: 'bg-brand-green-bg text-brand-green' },
  not_selected: { label: 'Not selected', className: 'bg-brand-border text-brand-slate' },
}

// ← My job listings: back in history when we came from there (so its tab is kept), else a link.
function BackToListings() {
  const location = useLocation()
  const navigate = useNavigate()
  return (
    <Link
      to="/recruiter/jobs"
      onClick={(e) => {
        if (!location.state?.fromListings) return
        e.preventDefault()
        navigate(-1)
      }}
      className={`${backLinkClass} max-md:hidden`}
    >
      <ArrowLeft size={16} aria-hidden="true" />
      My job listings
    </Link>
  )
}

function ApplicantCard({ applicant: a, jobId, onStatus }) {
  const pill = STATUS_PILL[a.status]
  const meta = [a.city?.trim(), a.experience_level && experienceLabel(a.experience_level)].filter(Boolean).join(' · ')
  const initial = (a.full_name?.trim()[0] ?? '?').toUpperCase()
  const applied = <p className="text-sm font-medium text-brand-slate">Applied {formatDaysAgo(a.applied_at)}</p>
  const reviewed = a.status === 'shortlisted' || a.status === 'not_selected'

  return (
    <li className={`${card} p-4 md:p-6`}>
      <div className="flex items-start gap-3.5">
        {a.avatar_url ? (
          <img
            src={a.avatar_url}
            alt=""
            referrerPolicy="no-referrer"
            className="h-[52px] w-[52px] shrink-0 rounded-full object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full bg-brand-peach text-[22px] font-extrabold text-brand-navy"
          >
            {initial}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h3 className="min-w-0 break-words text-lg font-extrabold text-brand-navy md:text-xl">{a.full_name}</h3>
            {pill && (
              <span className={`inline-flex h-6 items-center whitespace-nowrap rounded-full px-2.5 text-[13px] font-bold ${pill.className}`}>
                {pill.label}
              </span>
            )}
          </div>
          {meta && <p className="mt-0.5 text-[15px] font-medium text-brand-slate">{meta}</p>}
          <div className="mt-0.5 md:hidden">{applied}</div>
        </div>
        <div className="hidden shrink-0 md:block">{applied}</div>
      </div>

      {(a.roles?.length > 0 || a.skills?.length > 0) && (
        <ul className="mt-3.5 flex flex-wrap gap-2">
          {(a.roles ?? []).map((role) => (
            <li key={`role-${role}`} className={`${smallChip} bg-brand-lilac`}>
              <span className="truncate">{formatCreatorType([role], a.role_other)}</span>
            </li>
          ))}
          {(a.skills ?? []).map((skill) => (
            <li key={`skill-${skill}`} className={`${smallChip} border border-brand-border bg-white`}>
              <span className="truncate">{skill}</span>
            </li>
          ))}
        </ul>
      )}

      {a.bio?.trim() && (
        <p className="mt-3.5 line-clamp-2 text-base font-medium leading-[26px] text-brand-navy">{a.bio}</p>
      )}

      {a.no_work_yet && a.starting_note?.trim() && (
        <div className="mt-3.5 rounded-[14px] bg-brand-bg px-4 py-3.5">
          <p className="text-[13px] font-extrabold text-brand-slate">Just starting. What they'd like to try:</p>
          <p className="mt-1 text-base font-medium text-brand-navy">{a.starting_note}</p>
        </div>
      )}

      {a.pitch?.trim() && (
        <p className="mt-3.5 text-[15px] font-medium italic text-brand-slate">“{a.pitch}”</p>
      )}

      <div className="mt-4 flex flex-col gap-2 border-t border-brand-border pt-4 md:mt-5 md:flex-row md:items-center md:justify-between">
        <div className="grid grid-cols-2 gap-2 md:flex">
          <Link
            to={`/recruiter/candidates/${a.applicant_id}?application=${a.application_id}`}
            state={{ source: 'applicants' }}
            className={`${actionPill} border-brand-navy hover:bg-brand-navy hover:text-white`}
          >
            View profile
          </Link>
          <Link
            to={messagePath(a.applicant_id, jobId)}
            aria-label={`Message ${a.full_name ?? 'applicant'}`}
            className={`${actionPill} border-brand-border hover:border-brand-navy`}
          >
            Message
          </Link>
        </div>
        {/* Phones: full-size buttons, two to a row. */}
        <div className={`grid gap-2 md:flex md:items-center md:justify-end md:gap-6 ${reviewed ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {reviewed ? (
            <button type="button" onClick={() => onStatus(a, 'viewed')} className={quietAction}>
              Undo
            </button>
          ) : (
            <>
              <button type="button" onClick={() => onStatus(a, 'not_selected')} className={quietAction}>
                Not a fit
              </button>
              <button type="button" onClick={() => onStatus(a, 'shortlisted')} className={`${btnNavy} max-md:h-11 px-[18px] text-[15px] md:text-base`}>
                Shortlist
              </button>
            </>
          )}
        </div>
      </div>
    </li>
  )
}

// /recruiter/jobs/:id/applicants: everyone who applied, newest first. No ranking, no bulk actions.
// Applicants' email and phone are never fetched or shown: Message is how to reach them.
export default function JobApplicants() {
  const { id } = useParams()
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const filter = FILTERS.find((f) => f.key === params.get('status')) ?? FILTERS[0]
  const [data, setData] = useState(undefined) // undefined: loading; null: not found
  const [toastVisible, showToast] = useToast()
  const [toastText, setToastText] = useState({ text: '', error: false })
  const [closing, setClosing] = useState(false) // Close pop-up open
  const [reopening, setReopening] = useState(false) // Reopen pop-up open
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    Promise.all([fetchJob(id), fetchJobApplicants(id)])
      .then(([job, applicants]) => active && setData(job && job.recruiter_id === user.id ? { job, applicants } : null))
      .catch(() => active && setData(null))
    return () => {
      active = false
    }
  }, [id, user.id])

  const viewedRef = useRef(false)
  useEffect(() => {
    if (!data || viewedRef.current) return
    viewedRef.current = true
    track('applicants_viewed', { job_id: id })
  }, [data, id])

  if (data === undefined) {
    return (
      <div className={`${pageRoot} pt-10`}>
        <Spinner label="Loading applicants" />
      </div>
    )
  }
  if (!data) {
    return (
      <div className={pageRoot}>
        <div className={`${column} pb-20 pt-10`}>
          <BackToListings />
          <h1 className="mt-6 text-[28px] font-extrabold tracking-[-0.02em] text-brand-navy">This job isn't available</h1>
        </div>
      </div>
    )
  }

  const { job, applicants } = data
  const countOf = (f) => applicants.filter(f.matches).length
  const shown = applicants.filter(filter.matches)
  const shortlisted = applicants.filter((a) => a.status === 'shortlisted').length

  const setStatusLocally = (applicationId, status) =>
    setData((d) => ({
      ...d,
      applicants: d.applicants.map((x) => (x.application_id === applicationId ? { ...x, status } : x)),
    }))

  // Saves straight away, showing the change at once; puts it back if saving fails.
  async function changeStatus(applicant, to) {
    const from = applicant.status
    setStatusLocally(applicant.application_id, to)
    try {
      await setApplicationStatus(applicant.application_id, to)
      if (to === 'viewed') track('application_status_undone', { from })
      else track('application_status_changed', { from, to })
    } catch {
      setStatusLocally(applicant.application_id, from)
      toast("That didn't save. Please try again.", true)
    }
  }

  function toast(text, error = false) {
    setToastText({ text, error })
    showToast()
  }

  // After closing or reopening, reload the job so its dates and buttons are current.
  async function refreshJob() {
    const fresh = await fetchJob(job.id)
    if (fresh) setData((d) => ({ ...d, job: fresh }))
  }

  async function confirmClose(notify) {
    try {
      await closeJob(job.id, notify)
      track('job_closed', { job_id: job.id, notified_applicants: notify })
      setClosing(false)
      await refreshJob()
      toast('Listing closed')
      return true
    } catch (error) {
      console.error('Closing the listing failed:', error)
      return false
    }
  }

  async function confirmReopen(applyBy) {
    try {
      await reopenJob(job.id, applyBy)
      track('job_reopened', { job_id: job.id, edited: false })
      setReopening(false)
      await refreshJob()
      toast('Listing reopened')
      return true
    } catch (error) {
      console.error('Reopening the listing failed:', error)
      return false
    }
  }

  return (
    <div className={pageRoot}>
      <div className={`${column} pb-8 pt-5 md:pb-20 md:pt-10`}>
        <BackToListings />

        <section className={`${card} p-4 md:mt-5 md:p-8`}>
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between md:gap-6">
            <div className="min-w-0">
              <p className="text-sm font-bold text-brand-slate">Applicants for</p>
              <h1 className="mt-1 break-words text-2xl font-extrabold leading-tight tracking-[-0.025em] text-brand-navy md:text-[32px] web:text-[40px]">
                <Link to={`/jobs/${job.id}`} className={`rounded hover:underline ${focusRing}`}>
                  {job.title}
                </Link>
              </h1>
              <p className="mt-2 text-base font-medium text-brand-slate">
                {jobTypeLabel(job.job_type)} · {formatJobPay(job)}
              </p>
              <div className="mt-2.5">
                <JobChips job={job} />
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 border-t border-brand-border max-md:-mb-2 pt-3 md:flex-col md:items-end md:gap-4 md:self-stretch md:border-t-0 md:pt-0">
            <dl className="flex gap-5 md:gap-7">
              <div className="flex flex-row-reverse items-baseline gap-1.5 md:block">
                <dt className="text-[14px] md:text-[15px] font-medium text-brand-slate">Applied</dt>
                <dd className="text-xl font-extrabold leading-none md:mt-1 md:text-[28px] text-brand-navy">{applicants.length}</dd>
              </div>
              <div className="flex flex-row-reverse items-baseline gap-1.5 md:block">
                <dt className="text-[14px] md:text-[15px] font-medium text-brand-slate">Shortlisted</dt>
                <dd className="text-xl font-extrabold leading-none md:mt-1 md:text-[28px] text-brand-navy">{shortlisted}</dd>
              </div>
            </dl>
            {/* Same actions as the card on My job listings: Edit and Close while open, Reopen once closed. */}
            <div className="flex h-11 items-center gap-5 text-[15px] md:h-[26px] md:gap-6">
              {job.is_open ? (
                <>
                  <Link to={`/recruiter/jobs/${job.id}/edit`} className={linkAction}>
                    Edit
                  </Link>
                  <button type="button" onClick={() => setClosing(true)} className={linkAction}>
                    Close listing
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => setReopening(true)} className={linkAction}>
                  Reopen
                </button>
              )}
            </div>
            </div>
          </div>
        </section>

        <section className="mt-6 md:mt-7" aria-labelledby="applicants-heading">
          <div className="flex flex-col gap-3 md:gap-4 web:flex-row web:items-center web:justify-between">
            <h2 id="applicants-heading" className="text-xl font-extrabold text-brand-navy md:text-2xl">
              Applicants
            </h2>
            {applicants.length > 0 && (
              // Scrolls sideways on narrow screens instead of wrapping.
              <div className="pill-scroll -mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
                <div role="tablist" aria-label="Filter by status" className="flex w-max gap-2 p-0.5">
                  {FILTERS.map((f) => (
                    <button
                      key={f.key}
                      type="button"
                      role="tab"
                      aria-selected={filter.key === f.key}
                      onClick={() => setParams(f.key === 'all' ? {} : { status: f.key }, { replace: true })}
                      className={tabPill(filter.key === f.key)}
                    >
                      {f.label} · {countOf(f)}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="mt-4">
            {applicants.length === 0 ? (
              <EmptyState Icon={Users} title="No applicants yet" text="Share your job, or find people yourself.">
                <Link to="/recruiter/talent" className={`${btnNavy} mt-5 h-11`}>
                  Find talent
                </Link>
              </EmptyState>
            ) : shown.length === 0 ? (
              <p className="mt-8 text-center text-base font-medium text-brand-slate">{filter.empty}</p>
            ) : (
              <ul className="space-y-3">
                {shown.map((a) => (
                  <ApplicantCard key={a.application_id} applicant={a} jobId={job.id} onStatus={changeStatus} />
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>

      {closing && (
        <CloseModal job={job} applicants={applicants.length} onCancel={() => setClosing(false)} onConfirm={confirmClose} />
      )}
      {reopening && (
        <ReopenModal
          job={job}
          applicants={applicants.length}
          onCancel={() => setReopening(false)}
          onConfirm={confirmReopen}
          onEditFirst={() => navigate(`/recruiter/jobs/${job.id}/edit?reopen=1`)}
        />
      )}

      <div className="font-sans text-ink">
        <Toast show={toastVisible} error={toastText.error}>
          {toastText.text}
        </Toast>
      </div>
    </div>
  )
}
