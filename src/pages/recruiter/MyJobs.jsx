import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Archive, Briefcase, BriefcaseBusiness, FilePen, Plus, RotateCcw } from 'lucide-react'
import Modal from '../../components/Modal.jsx'
import Spinner from '../../components/Spinner.jsx'
import Toast, { useToast } from '../../components/Toast.jsx'
import { DEFAULT_TIME, applyByIso, inIndia, todayInIndia } from '../../components/JobForm.jsx'
import { brandInput } from '../../components/brand/brandForm.jsx'
import {
  btnNavy,
  card,
  emptyCard,
  emptyIcon,
  focusRing,
  pageRoot,
  tabPill,
  textButton,
} from '../../components/brand/brandStyles.js'
import { useAuth } from '../../lib/auth.jsx'
import {
  closeJob,
  experienceLabel,
  fetchJobsByRecruiter,
  formatJobLocation,
  formatJobPay,
  jobTypeLabel,
  reopenJob,
} from '../../lib/jobs.js'
import { deleteDraft, fetchDrafts } from '../../lib/jobDrafts.js'
import { draftStatus } from '../../lib/jobRequirements.js'
import { formatClosingDateTime, formatDaysAgo } from '../../lib/format.js'
import { fetchApplicantCounts } from '../../lib/applications.js'
import { track } from '../../lib/analytics.js'

const TABS = [
  { key: 'open', label: 'Open' },
  { key: 'closed', label: 'Closed' },
  { key: 'drafts', label: 'Drafts' },
]

const column = 'mx-auto w-full max-w-[1024px] px-6'
const navyPill = `${btnNavy} disabled:cursor-default disabled:opacity-50`
const modalOutline = `inline-flex h-12 items-center justify-center whitespace-nowrap rounded-full border border-brand-navy bg-white px-6 text-base font-bold text-brand-navy transition-colors duration-200 ease-in-out hover:bg-brand-navy hover:text-white ${focusRing}`
const chipBase = 'inline-flex h-[26px] items-center whitespace-nowrap rounded-full px-2.5 text-[13px] font-bold text-brand-navy'

const plural = (n, one, many) => (n === 1 ? one : many)

// When a closed listing stopped taking applications: closed by hand, or its date passed.
function closedAt(job) {
  const deadline = new Date(job.apply_by)
  if (job.closed_at && new Date(job.closed_at) < deadline) return new Date(job.closed_at)
  return deadline
}

function dateLine(job) {
  if (job.is_open) return `Closes ${formatClosingDateTime(job.apply_by)}`
  const at = closedAt(job)
  return Date.now() - at.getTime() < 60_000 ? 'Closed just now' : `Closed on ${formatClosingDateTime(at)}`
}

// Location, first platform and level, then the date line. Also used by View applicants.
export function JobChips({ job }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className={`${chipBase} bg-brand-lilac`}>{formatJobLocation(job)}</span>
      {job.platforms?.[0] && <span className={`${chipBase} bg-brand-border`}>{job.platforms[0]}</span>}
      <span className={`${chipBase} bg-brand-border`}>{experienceLabel(job.experience_required)}</span>
      <span className="text-sm font-medium text-brand-slate">{dateLine(job)}</span>
    </div>
  )
}

function StatCard({ label, value, dot = false }) {
  return (
    <div className={`${card} p-6`}>
      <p className="text-[15px] font-medium text-brand-slate">{label}</p>
      <p className="mt-1.5 flex items-center gap-3 text-[34px] font-extrabold leading-none text-brand-navy">
        {value}
        {dot && (
          <span className="h-2.5 w-2.5 rounded-full bg-brand-orange">
            <span className="sr-only">(new)</span>
          </span>
        )}
      </p>
    </div>
  )
}

export function EmptyState({ Icon, title, text, children }) {
  return (
    <div className={emptyCard}>
      <span className={emptyIcon}>
        <Icon size={26} aria-hidden="true" />
      </span>
      <p className="mt-4 text-[22px] font-extrabold text-brand-navy">{title}</p>
      <p className="mx-auto mt-2 max-w-[460px] text-base font-medium leading-[26px] text-brand-slate">{text}</p>
      {children}
    </div>
  )
}

function JobCard({ job, applicants, onClose, onReopen }) {
  return (
    <li className={`${card} px-6 py-7`}>
      <div className="flex flex-col gap-4 md:flex-row md:justify-between md:gap-6">
        <div className="min-w-0">
          <h2 className="text-[22px] font-extrabold leading-tight tracking-[-0.01em] text-brand-navy">
            <Link to={`/jobs/${job.id}`} className={`rounded hover:underline ${focusRing}`}>
              {job.title}
            </Link>
          </h2>
          <p className="mt-2 text-base font-medium text-brand-slate">
            {jobTypeLabel(job.job_type)} · {formatJobPay(job)}
          </p>
          <div className="mt-2.5">
            <JobChips job={job} />
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-3 md:items-end md:justify-between">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-baseline gap-1">
              <span className="text-[22px] font-extrabold text-brand-navy">{applicants}</span>
              <span className="text-base font-medium text-brand-slate">{plural(applicants, 'applicant', 'applicants')}</span>
            </p>
            <Link
              to={`/recruiter/jobs/${job.id}/applicants`}
              state={{ fromListings: true }}
              className={`${btnNavy} h-11 px-5`}
            >
              View applicants
            </Link>
          </div>
          <div className="flex gap-6 text-[15px]">
            {job.is_open ? (
              <>
                <Link to={`/recruiter/jobs/${job.id}/edit`} className={textButton}>
                  Edit
                </Link>
                <button type="button" onClick={() => onClose(job)} className={textButton}>
                  Close listing
                </button>
              </>
            ) : (
              <button type="button" onClick={() => onReopen(job)} className={textButton}>
                Reopen
              </button>
            )}
          </div>
        </div>
      </div>
    </li>
  )
}

// Chips on a draft card, keyed by the checklist item (see jobRequirements.js). FILLED: the
// "Label: value" chip once an item is done (job role, description and skills have none). ADD: the dashed chip while it isn't.
const FILLED = {
  jobType: { label: 'Type', value: (f) => jobTypeLabel(f.job_type) },
  experience: { label: 'Level', value: (f) => experienceLabel(f.experience_required) },
  pay: { label: 'Pay', value: (f) => formatJobPay(f) },
  location: { label: 'Mode', value: (f) => formatJobLocation(f) },
  applyBy: { label: 'Closes', value: (f) => formatClosingDateTime(f.apply_by) },
  platforms: { label: 'Platform', value: (f) => f.platforms.join(', ') },
}
const ADD = {
  title: 'Add job role',
  jobType: 'Add job type',
  experience: 'Add experience',
  pay: 'Add pay',
  location: 'Add location',
  applyBy: 'Add closing date',
  about: 'Add description',
  skills: 'Add skills',
  platforms: 'Add platform',
}
const addText = (item) =>
  item.reason === 'past' ? 'Pick a new closing date' : item.reason === 'tooLong' ? 'Shorten description' : ADD[item.field]

function DraftCard({ draft, onDelete }) {
  const fields = draft.fields ?? {}
  // Same nine details and rules as the job form's Ready to publish checklist.
  const status = draftStatus(fields)
  const filled = status.filter((item) => item.done)
  const missing = status.filter((item) => !item.done)
  const editPath = `/recruiter/jobs/new?draft=${draft.id}`
  const title = fields.title?.trim()

  return (
    <li className={`${card} px-6 py-7`}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <h2
            className={`break-words text-[22px] font-extrabold leading-tight tracking-[-0.01em] ${
              title ? 'text-brand-navy' : 'text-brand-slate'
            }`}
          >
            {title || 'Untitled draft'}
          </h2>
          <p className="mt-1.5 text-base font-medium text-brand-slate">Last edited {formatDaysAgo(draft.updated_at)}</p>
        </div>
        <div className="w-full shrink-0 sm:w-[180px]">
          <p className="text-[15px] font-bold text-brand-navy sm:text-right">
            {filled.length} of {status.length} details added
          </p>
          <div
            role="progressbar"
            aria-label="Details added"
            aria-valuemin={0}
            aria-valuemax={status.length}
            aria-valuenow={filled.length}
            className="mt-2.5 h-2 overflow-hidden rounded-full bg-brand-lilac"
          >
            <div
              className="h-full rounded-full bg-brand-navy"
              style={{ width: `${(filled.length / status.length) * 100}%` }}
            />
          </div>
        </div>
      </div>

      <ul className="mt-5 flex flex-wrap gap-2">
        {filled
          .filter((item) => FILLED[item.field])
          .map((item) => (
            <li
              key={item.field}
              className="inline-flex h-[34px] items-center whitespace-nowrap rounded-full bg-brand-lilac px-3.5 text-[15px]"
            >
              <span className="font-medium text-brand-slate">{FILLED[item.field].label}:</span>&nbsp;
              <span className="font-bold text-brand-navy">{FILLED[item.field].value(fields)}</span>
            </li>
          ))}
        {missing.map((item) => (
          <li key={item.field}>
            <Link
              to={editPath}
              className={`inline-flex h-[34px] items-center whitespace-nowrap rounded-full border border-dashed border-brand-haze px-3.5 text-[15px] font-bold text-brand-slate transition-colors duration-200 ease-in-out hover:border-brand-navy hover:text-brand-navy ${focusRing}`}
            >
              + {addText(item)}
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-6 flex flex-col gap-4 border-t border-brand-border pt-5 sm:flex-row sm:items-center sm:justify-between">
        {missing.length === 0 ? (
          <span className="inline-flex h-7 w-fit items-center whitespace-nowrap rounded-full bg-brand-green-bg px-3 text-sm font-bold text-brand-green">
            Ready to post
          </span>
        ) : (
          <p className="text-base font-medium text-brand-slate">Fill in the missing details to post this job.</p>
        )}
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:gap-6">
          <button
            type="button"
            onClick={() => onDelete(draft)}
            className={`h-11 whitespace-nowrap rounded text-base font-bold text-brand-slate transition-colors duration-200 ease-in-out hover:text-brand-rust sm:h-auto ${focusRing}`}
          >
            Delete draft
          </button>
          <Link to={editPath} className={`${btnNavy} h-11 px-6 text-[17px] font-extrabold`}>
            Continue editing
          </Link>
        </div>
      </div>
    </li>
  )
}

function ModalIcon({ Icon, className }) {
  return (
    <span className={`flex h-12 w-12 items-center justify-center rounded-full ${className}`} aria-hidden="true">
      <Icon size={22} />
    </span>
  )
}

const modalButtons = 'mt-7 flex flex-col-reverse gap-3 min-[480px]:flex-row min-[480px]:justify-end'

export function CloseModal({ job, applicants, onCancel, onConfirm }) {
  const [notify, setNotify] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function confirm() {
    setBusy(true)
    setError('')
    if (!(await onConfirm(notify))) {
      setBusy(false)
      setError("That didn't work. Please try again.")
    }
  }

  return (
    <Modal
      brand
      title={`Close the ${job.title} listing?`}
      onClose={onCancel}
      icon={<ModalIcon Icon={BriefcaseBusiness} className="bg-brand-peach/30 text-brand-rust" />}
    >
      <ul className="mt-4 list-disc space-y-1 pl-5 text-base font-medium leading-[26px] text-brand-navy">
        <li>It will be hidden from your profile and no one new can apply.</li>
        {applicants > 0 && (
          <li>
            {applicants === 1
              ? 'The 1 person who already applied stays in View applicants.'
              : `The ${applicants} people who already applied stay in View applicants.`}
          </li>
        )}
        <li>You can reopen it later.</li>
      </ul>
      <label className="mt-6 flex cursor-pointer items-center gap-2.5 text-base font-medium text-brand-navy">
        <input
          type="checkbox"
          checked={notify}
          onChange={(e) => setNotify(e.target.checked)}
          className={`h-5 w-5 shrink-0 rounded accent-brand-navy ${focusRing}`}
        />
        Let applicants know this role is closed
      </label>
      {error && <p className="mt-4 text-sm font-medium text-red-600">{error}</p>}
      <div className={modalButtons}>
        <button type="button" onClick={onCancel} className={modalOutline}>
          Keep it open
        </button>
        <button type="button" onClick={confirm} disabled={busy} className={`${navyPill} h-12 px-6`}>
          {busy ? 'Closing…' : 'Close listing'}
        </button>
      </div>
    </Modal>
  )
}

export function ReopenModal({ job, applicants, onCancel, onConfirm, onEditFirst }) {
  // Past its date: pick a new one (11:59 PM by default). Closed early by hand: keep the old one.
  const passed = new Date(job.apply_by) <= new Date()
  const [date, setDate] = useState(() => (passed ? '' : inIndia(new Date(job.apply_by)).date))
  const [time, setTime] = useState(() => (passed ? DEFAULT_TIME : inIndia(new Date(job.apply_by)).time))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function confirm() {
    if (!date || new Date(applyByIso(date, time)) <= new Date()) {
      setError('Pick a date and time after now.')
      return
    }
    setError('')
    setBusy(true)
    if (!(await onConfirm(new Date(applyByIso(date, time)).toISOString()))) {
      setBusy(false)
      setError("That didn't work. Please try again.")
    }
  }

  return (
    <Modal
      brand
      title={`Reopen the ${job.title} listing?`}
      onClose={onCancel}
      icon={<ModalIcon Icon={RotateCcw} className="bg-brand-green-bg text-brand-green" />}
    >
      <p className="mt-3.5 text-base font-medium leading-[26px] text-brand-navy">
        It will show on your profile and in Find work again, and people can apply.
        {applicants === 1 && ' Its 1 earlier applicant stays where they are.'}
        {applicants > 1 && ` Its ${applicants} earlier applicants stay where they are.`}
      </p>

      <fieldset className="mt-6">
        <legend className="text-base font-extrabold text-brand-navy">New closing date and time</legend>
        <div className="mt-2.5 grid grid-cols-1 gap-3 min-[480px]:grid-cols-[1.4fr_1fr]">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-brand-slate">Date</span>
            <input
              type="date"
              min={todayInIndia()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-invalid={!!error}
              className={brandInput(!!error)}
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-brand-slate">Time</span>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              aria-invalid={!!error}
              className={brandInput(!!error)}
            />
          </label>
        </div>
        {passed && <p className="mt-2 text-sm font-medium text-brand-slate">The old date has passed, so pick a new one.</p>}
        {error && <p className="mt-2 text-sm font-medium text-red-600">{error}</p>}
      </fieldset>

      <div className="mt-5 flex flex-col gap-3 rounded-2xl bg-brand-bg px-[22px] py-[18px] min-[480px]:flex-row min-[480px]:items-center min-[480px]:justify-between">
        <div>
          <p className="text-base font-extrabold text-brand-navy">Want to update it first?</p>
          <p className="text-sm font-medium text-brand-slate">Pay, details or skills may have changed since you closed it.</p>
        </div>
        <button
          type="button"
          onClick={onEditFirst}
          className={`inline-flex h-11 w-fit shrink-0 items-center whitespace-nowrap rounded-full border border-brand-navy bg-white px-[22px] text-base font-bold text-brand-navy transition-colors duration-200 ease-in-out hover:bg-brand-navy hover:text-white ${focusRing}`}
        >
          Edit first
        </button>
      </div>

      <div className="mt-6 flex flex-col-reverse gap-3 min-[480px]:flex-row min-[480px]:justify-end">
        <button type="button" onClick={onCancel} className={modalOutline}>
          Cancel
        </button>
        <button type="button" onClick={confirm} disabled={busy} className={`${navyPill} h-12 px-6`}>
          {busy ? 'Reopening…' : 'Reopen as is'}
        </button>
      </div>
    </Modal>
  )
}

function DeleteDraftModal({ onCancel, onConfirm }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function confirm() {
    setBusy(true)
    setError('')
    if (!(await onConfirm())) {
      setBusy(false)
      setError("That didn't work. Please try again.")
    }
  }
  return (
    <Modal brand title="Delete this draft?" onClose={onCancel}>
      <p className="mt-3.5 text-base font-medium leading-[26px] text-brand-navy">This can't be undone.</p>
      {error && <p className="mt-4 text-sm font-medium text-red-600">{error}</p>}
      <div className={modalButtons}>
        <button type="button" onClick={onCancel} className={modalOutline}>
          Keep it
        </button>
        <button type="button" onClick={confirm} disabled={busy} className={`${navyPill} h-12 px-6`}>
          {busy ? 'Deleting…' : 'Delete draft'}
        </button>
      </div>
    </Modal>
  )
}

// /recruiter/jobs: the recruiter's home page. Open, Closed and Drafts tabs (?tab=closed / drafts).
export default function MyJobs() {
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const tab = TABS.some((t) => t.key === params.get('tab')) ? params.get('tab') : 'open'
  const [jobs, setJobs] = useState(null)
  const [drafts, setDrafts] = useState([])
  const [counts, setCounts] = useState({})
  const [loadError, setLoadError] = useState(false)
  const [closing, setClosing] = useState(null) // job in the Close pop-up
  const [reopening, setReopening] = useState(null) // job in the Reopen pop-up
  const [deleting, setDeleting] = useState(null) // draft in the Delete pop-up
  const [toastVisible, showToast] = useToast()
  const [toastText, setToastText] = useState('')

  const load = useCallback(async () => {
    try {
      const [list, draftList] = await Promise.all([
        fetchJobsByRecruiter(user.id),
        fetchDrafts().catch((error) => {
          console.error('[InfluHunt] Loading drafts failed', error)
          return []
        }),
      ])
      setCounts(await fetchApplicantCounts(list.map((job) => job.id)))
      setJobs(list)
      setDrafts(draftList)
      setLoadError(false)
    } catch {
      setLoadError(true)
    }
  }, [user.id])

  useEffect(() => {
    load()
  }, [load])

  const toast = useCallback(
    (text) => {
      setToastText(text)
      showToast()
    },
    [showToast],
  )

  // A toast handed over from another page ("Changes saved", "Draft saved", "Listing reopened").
  useEffect(() => {
    if (!location.state?.toast) return
    toast(location.state.toast)
    navigate({ search: location.search }, { replace: true, state: null })
  }, [location.state, location.search, navigate, toast])

  if (loadError && !jobs) {
    return (
      <div className={pageRoot}>
        <p className="px-6 pt-20 text-center text-[17px] font-medium text-brand-slate">
          Couldn't load your jobs. Please refresh to try again.
        </p>
      </div>
    )
  }
  if (!jobs) {
    return (
      <div className={`${pageRoot} pt-10`}>
        <Spinner label="Loading your jobs" />
      </div>
    )
  }

  const applicantsFor = (job) => counts[job.id]?.total ?? 0
  const open = jobs.filter((job) => job.is_open)
  const closed = jobs.filter((job) => !job.is_open).sort((a, b) => closedAt(b) - closedAt(a))
  const totalApplicants = jobs.reduce((sum, job) => sum + applicantsFor(job), 0)
  const newApplicants = open.reduce((sum, job) => sum + (counts[job.id]?.new ?? 0), 0)
  const tabCount = { open: open.length, closed: closed.length, drafts: drafts.length }

  async function confirmClose(notify) {
    try {
      await closeJob(closing.id, notify)
      track('job_closed', { job_id: closing.id, notified_applicants: notify })
      setClosing(null)
      await load()
      toast('Listing closed')
      return true
    } catch (error) {
      console.error('Closing the listing failed:', error)
      return false
    }
  }

  async function confirmReopen(applyBy) {
    try {
      await reopenJob(reopening.id, applyBy)
      track('job_reopened', { job_id: reopening.id, edited: false })
      setReopening(null)
      await load()
      toast('Listing reopened')
      return true
    } catch {
      return false
    }
  }

  async function confirmDelete() {
    try {
      await deleteDraft(deleting.id)
      track('job_draft_deleted', { draft_id: deleting.id })
      setDrafts((list) => list.filter((d) => d.id !== deleting.id))
      setDeleting(null)
      toast('Draft deleted')
      return true
    } catch {
      return false
    }
  }

  const postJob = (
    <Link to="/recruiter/jobs/new" className={`${btnNavy} h-12 w-full gap-2.5 sm:h-[52px] sm:w-auto sm:px-7 sm:text-lg sm:font-extrabold`}>
      <Plus size={20} aria-hidden="true" />
      Post a job
    </Link>
  )

  let list
  if (tab === 'drafts') {
    list =
      drafts.length === 0 ? (
        <EmptyState Icon={FilePen} title="No drafts" text="Jobs you start but don't post are saved here." />
      ) : (
        <ul className="space-y-3">
          {drafts.map((draft) => (
            <DraftCard key={draft.id} draft={draft} onDelete={setDeleting} />
          ))}
        </ul>
      )
  } else {
    const shown = tab === 'open' ? open : closed
    list =
      shown.length === 0 ? (
        tab === 'open' ? (
          <EmptyState Icon={Briefcase} title="No open listings" text="Post a job to start getting applicants.">
            <Link to="/recruiter/jobs/new" className={`${btnNavy} mt-5 h-11`}>
              Post a job
            </Link>
          </EmptyState>
        ) : (
          <EmptyState
            Icon={Archive}
            title="No closed listings"
            text="Listings you close, or that pass their closing date, show up here."
          />
        )
      ) : (
        <ul className="space-y-3">
          {shown.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              applicants={applicantsFor(job)}
              onClose={setClosing}
              onReopen={setReopening}
            />
          ))}
        </ul>
      )
  }

  return (
    <div className={pageRoot}>
      <div className={`${column} pb-20 pt-12`}>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-[34px] font-extrabold leading-[1.1] tracking-[-0.03em] text-brand-navy sm:text-5xl">
            My job listings
          </h1>
          {postJob}
        </div>

        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
          <StatCard label="Open listings" value={open.length} />
          <StatCard label="Total applicants" value={totalApplicants} />
          <StatCard label="New, not yet reviewed" value={newApplicants} dot={newApplicants > 0} />
        </div>

        <div role="tablist" aria-label="Listings" className="mt-7 flex flex-wrap gap-2">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setParams(t.key === 'open' ? {} : { tab: t.key }, { replace: true })}
              className={tabPill(tab === t.key)}
            >
              {t.label} · {tabCount[t.key]}
            </button>
          ))}
        </div>

        <div className="mt-4">{list}</div>
      </div>

      {closing && (
        <CloseModal
          job={closing}
          applicants={applicantsFor(closing)}
          onCancel={() => setClosing(null)}
          onConfirm={confirmClose}
        />
      )}
      {reopening && (
        <ReopenModal
          job={reopening}
          applicants={applicantsFor(reopening)}
          onCancel={() => setReopening(null)}
          onConfirm={confirmReopen}
          onEditFirst={() => navigate(`/recruiter/jobs/${reopening.id}/edit?reopen=1`)}
        />
      )}
      {deleting && <DeleteDraftModal onCancel={() => setDeleting(null)} onConfirm={confirmDelete} />}

      {/* The toast keeps the app's usual font and colours, as on the other brand pages. */}
      <div className="font-sans text-ink">
        <Toast show={toastVisible}>{toastText}</Toast>
      </div>
    </div>
  )
}
