import { useEffect, useLayoutEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, Flag } from 'lucide-react'
import ApplicationTracker from '../components/ApplicationTracker.jsx'
import CreatorChatLink from '../components/chat/CreatorChatLink.jsx'
import Modal from '../components/Modal.jsx'
import Spinner from '../components/Spinner.jsx'
import ReportListingModal from '../components/ReportListingModal.jsx'
import { btnPrimary, btnText, inputClass } from '../components/ui.js'
import { focusRing } from '../components/brand/brandStyles.js'
import { Counter } from '../components/ProfileForm.jsx'
import { formatDaysAgo, formatDeadline } from '../lib/format.js'
import { fetchJob, formatJobLocation, formatJobPay, isJobOpen, jobTypeLabel } from '../lib/jobs.js'
import { MAX_PITCH, applyToJob, fetchMyApplication } from '../lib/applications.js'
import { useAuth } from '../lib/auth.jsx'
import { loginPath } from '../lib/redirect.js'

// Brand look, shared with the landing page and Find opportunities.
const column = 'mx-auto w-full max-w-[744px] px-6'
const pageRoot = 'min-h-screen bg-brand-bg font-brand text-brand-navy'
const backLinkClass = `inline-flex items-center gap-1.5 rounded text-base font-bold text-brand-rust hover:underline ${focusRing}`
const bodyText = 'text-[17px] font-medium leading-[28px] text-brand-navy md:text-lg md:leading-[30px]'
const bulletList = `list-disc space-y-2 pl-[22px] marker:text-brand-navy ${bodyText}`
// The apply pop-up's send button in brand navy (the rest of the pop-up isn't restyled yet).
const btnSend = `${btnPrimary.replace('bg-accent', 'bg-brand-navy')} ${focusRing}`
const barButton = `inline-flex h-12 shrink-0 items-center justify-center whitespace-nowrap rounded-full px-6 text-base font-extrabold transition-opacity duration-200 ease-in-out hover:opacity-90 disabled:cursor-default disabled:opacity-50 sm:h-[52px] sm:px-10 sm:text-lg ${focusRing}`

function Section({ title, children }) {
  return (
    <section className="border-t border-brand-border py-8 md:py-10">
      <h2 className="text-xl font-extrabold tracking-[-0.015em] text-brand-navy md:text-[22px]">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  )
}

function Chips({ items }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((item) => (
        <li
          key={item}
          className="inline-flex h-9 items-center rounded-full border border-brand-border bg-white px-4 text-[15px] font-semibold text-brand-navy"
        >
          {item}
        </li>
      ))}
    </ul>
  )
}

export default function JobDetails() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const { user, role, profile, loading } = useAuth()
  const [modal, setModal] = useState(null) // null | 'apply' | 'success' | 'tracker' | 'report'
  const [pitch, setPitch] = useState('')
  const [sending, setSending] = useState(false)
  const [applyError, setApplyError] = useState('')
  // The signed-in applicant's application to this job: undefined while loading, null if none.
  const [myApplication, setMyApplication] = useState(undefined)
  const [job, setJob] = useState(undefined) // undefined: loading; null: not found

  useEffect(() => {
    let active = true
    setJob(undefined)
    fetchJob(id)
      .then((row) => active && setJob(row))
      .catch(() => active && setJob(null))
    return () => {
      active = false
    }
  }, [id])

  // Open each listing at the top, not at the listings page's scroll position.
  // Braces matter: newer browsers return a Promise from scrollTo, and an effect
  // may only return a cleanup function.
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [id])

  useEffect(() => {
    if (loading) return
    if (role !== 'applicant' || !job) {
      setMyApplication(null)
      return
    }
    let active = true
    fetchMyApplication(job.id)
      .then((row) => active && setMyApplication(row))
      .catch(() => active && setMyApplication(null))
    return () => {
      active = false
    }
  }, [loading, role, job])

  // ?apply=1: back from sign-in (and the profile, if it was new), so carry on applying.
  // Waits until sign-in state is known; the flag is dropped so a refresh won't re-apply.
  useEffect(() => {
    if (loading || !job || myApplication === undefined || params.get('apply') !== '1') return
    // Recruiters can't apply: the apply flow sends them to their own home page.
    if (role === 'recruiter') {
      navigate('/recruiter/jobs', { replace: true })
      return
    }
    const rest = new URLSearchParams(params)
    rest.delete('apply')
    setParams(rest, { replace: true, state: location.state })
    if (isJobOpen(job) && !myApplication) handleApply()
    // Only when the flag is seen once sign-in state, the job and any application have loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, id, job, myApplication])

  // Came from the listings page: step back in history so its search, filters and
  // scroll position come back exactly as left (same as the browser back button).
  function backToOpportunities(e) {
    if (location.state?.fromList) {
      e?.preventDefault()
      navigate(-1)
    } else if (!e) {
      navigate('/find')
    }
  }

  if (job === undefined) {
    return (
      <div className={`${pageRoot} pt-20`}>
        <Spinner label="Loading opportunity" />
      </div>
    )
  }

  if (!job) {
    return (
      <div className={pageRoot}>
        <div className={`${column} pt-12`}>
          <h1 className="text-[38px] font-extrabold leading-[1.1] tracking-[-0.035em] text-brand-navy">
            This opportunity is no longer available
          </h1>
          <Link to="/find" className={`mt-5 ${backLinkClass}`}>
            <ArrowLeft size={16} aria-hidden="true" />
            Back to opportunities
          </Link>
        </div>
      </div>
    )
  }

  const applied = !!myApplication
  const open = isJobOpen(job)
  const learnings = (job.what_you_learn ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)

  function handleApply() {
    // Where to come back to so applying carries on automatically.
    const returnTo = `/jobs/${job.id}?apply=1`
    if (!user) {
      // A brand-new account signing in from here becomes an applicant.
      navigate(loginPath(returnTo, 'applicant'))
    } else if (!role) {
      navigate(`/welcome?next=${encodeURIComponent(returnTo)}`)
    } else if (!profile?.profile_completed) {
      navigate(`/profile?next=${encodeURIComponent(returnTo)}`)
    } else {
      // Signed in with a complete profile: one optional line, then it goes to the recruiter.
      setApplyError('')
      setModal('apply')
    }
  }

  async function sendApplication(e) {
    e.preventDefault()
    if (sending || pitch.length > MAX_PITCH) return
    setSending(true)
    setApplyError('')
    try {
      const result = await applyToJob(user.id, job.id, pitch)
      if (result === 'closed') {
        setApplyError('Applications just closed for this job.')
      } else {
        setMyApplication(await fetchMyApplication(job.id))
        setPitch('')
        setModal('success')
      }
    } catch {
      setApplyError("We couldn't send your application. Please try again.")
    } finally {
      setSending(false)
    }
  }

  const metaItems = [
    job.niche && ['Niche', job.niche],
    ['Location', formatJobLocation(job)],
    ['Job type', jobTypeLabel(job.job_type)],
    ['Pay', formatJobPay(job)],
  ].filter(Boolean)

  return (
    <div className={pageRoot}>
      <div className={`${column} pb-[140px] pt-10`}>
        <Link to="/find" onClick={backToOpportunities} className={backLinkClass}>
          <ArrowLeft size={16} aria-hidden="true" />
          Back to opportunities
        </Link>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
          {/* Who's hiring: taps through to their public recruiter profile. */}
          <Link to={`/recruiters/${job.recruiter_id}`} className={`group flex min-w-0 items-center rounded-xl ${focusRing}`}>
            {job.logo_url ? (
              <img src={job.logo_url} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
            ) : (
              <span
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-peach text-[22px] font-extrabold text-brand-navy"
                aria-hidden="true"
              >
                {job.brand_name.charAt(0).toUpperCase()}
              </span>
            )}
            <span className="ml-3.5 truncate text-xl font-extrabold tracking-[-0.01em] text-brand-navy group-hover:underline">
              {job.brand_name}
            </span>
            {job.platforms[0] && (
              <span className="ml-3 inline-flex h-[26px] shrink-0 items-center rounded-full bg-brand-lilac px-3 text-[13px] font-semibold text-brand-navy">
                {job.platforms[0]}
              </span>
            )}
          </Link>
          <a
            href={job.primary_link}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-brand-navy px-5 text-base font-bold text-brand-navy transition-colors duration-200 ease-in-out hover:bg-brand-navy hover:text-white ${focusRing}`}
          >
            Visit channel
            <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </div>

        <h1 className="mt-5 text-[38px] font-extrabold leading-[1.05] tracking-[-0.035em] text-brand-navy md:text-[56px]">
          {job.title}
        </h1>
        <p className="mt-4 text-[17px] font-medium text-brand-slate">
          {metaItems.map(([label, value], i) => (
            <span key={label}>
              {i > 0 && ' · '}
              <span className="sr-only">{label}: </span>
              {value}
            </span>
          ))}
        </p>
        <p className="mt-2 pb-10 text-sm font-medium text-brand-slate">
          Posted {formatDaysAgo(job.created_at)} ·{' '}
          {open ? `Apply by ${formatDeadline(job.apply_by)}` : 'Applications closed'}
        </p>

        <Section title="About the role">
          <p className={`whitespace-pre-line ${bodyText}`}>{job.about_role}</p>
        </Section>

        {learnings.length > 0 && (
          <Section title="What you'll learn">
            {/* One point per line, as the recruiter typed them. */}
            {learnings.length === 1 ? (
              <p className={bodyText}>{learnings[0]}</p>
            ) : (
              <ul className={bulletList}>
                {learnings.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            )}
          </Section>
        )}

        <Section title="Skills & tools">
          <h3 className="mb-2.5 text-sm font-bold text-brand-slate">Skills you'll use</h3>
          <Chips items={job.skills} />
          {job.tools?.length > 0 && (
            <>
              <h3 className="mb-2.5 mt-6 text-sm font-bold text-brand-slate">Tools</h3>
              <Chips items={job.tools} />
            </>
          )}
        </Section>

        {job.platforms.length > 0 && (
          <Section title="Platforms">
            <ul className={bulletList}>
              {job.platforms.map((platform) => (
                <li key={platform}>{platform}</li>
              ))}
            </ul>
          </Section>
        )}

        {/* No contact email here: creators' emails aren't shown publicly (PRD), so applying stays on InfluHunt. */}
        <Section title="How applying works">
          <p className="rounded-card bg-brand-lilac px-6 py-5 text-base font-medium leading-[26px] text-brand-navy">
            Your profile and your one-line note go straight to {job.brand_name}. If it's a fit, they'll get in touch
            through InfluHunt. Your profile is only shared with creators you apply to.
          </p>
        </Section>

        <div className="border-t border-brand-border pt-6">
          <button
            type="button"
            onClick={() => setModal('report')}
            className={`inline-flex items-center gap-1.5 rounded text-sm font-semibold text-brand-slate transition-colors duration-200 ease-in-out hover:text-brand-navy ${focusRing}`}
          >
            <Flag size={14} aria-hidden="true" />
            Report this listing
          </button>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-brand-border bg-white">
        <div className="mx-auto flex w-full max-w-[744px] items-center justify-between gap-4 px-5 py-3.5 sm:px-6 sm:py-[18px]">
          <div className="min-w-0">
            <p className="truncate text-[17px] font-extrabold text-brand-navy">{job.title}</p>
            <p className="truncate text-[15px] font-medium text-brand-slate">
              {job.brand_name} · {formatJobPay(job)}
            </p>
          </div>
          {role === 'recruiter' ? (
            <p className="shrink-0 text-[15px] font-medium text-brand-slate">Recruiter accounts can't apply.</p>
          ) : !open && !applied ? (
            <p className="shrink-0 text-[15px] font-semibold text-brand-slate">Applications closed</p>
          ) : (
            <button
              type="button"
              onClick={applied ? () => setModal('tracker') : handleApply}
              disabled={loading || (user && myApplication === undefined)}
              className={`${barButton} ${
                applied ? 'border border-brand-navy bg-white text-brand-navy' : 'bg-brand-navy text-white'
              }`}
            >
              {applied ? 'View application' : 'Apply now'}
            </button>
          )}
        </div>
      </div>

      {/* Not restyled yet: the pop-ups keep the app's system font and colours inside the brand page. */}
      <div className="font-sans text-ink">
        {modal === 'success' && (
          <Modal title="Application sent" onClose={() => setModal(null)}>
            <p className="text-muted">The recruiter will reach out if they are interested.</p>
            <div className="mt-6 flex justify-end">
              <button type="button" onClick={() => backToOpportunities()} className={`${btnPrimary} w-full sm:w-auto`}>
                Back to opportunities
              </button>
            </div>
          </Modal>
        )}

        {modal === 'apply' && (
          <Modal title={`Apply for ${job.title}`} onClose={() => setModal(null)}>
            <form onSubmit={sendApplication} noValidate>
              <label htmlFor="apply-pitch" className="mb-1.5 block text-sm font-medium">
                Why you? <span className="font-normal text-muted">(one line, optional)</span>
              </label>
              <textarea
                id="apply-pitch"
                rows={2}
                value={pitch}
                onChange={(e) => setPitch(e.target.value)}
                placeholder="e.g. I edit 20+ reels a month for a food page."
                className={inputClass(pitch.length > MAX_PITCH)}
              />
              <Counter length={pitch.length} max={MAX_PITCH} />
              <p className="mt-2 text-[13px] text-muted">The creator sees your profile with this line.</p>
              {applyError && <p className="mt-3 text-sm text-red-600">{applyError}</p>}
              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button type="button" onClick={() => setModal(null)} className={btnText}>
                  Cancel
                </button>
                <button type="submit" disabled={sending || pitch.length > MAX_PITCH} className={btnSend}>
                  {sending ? 'Sending…' : 'Send application'}
                </button>
              </div>
            </form>
          </Modal>
        )}

        {modal === 'tracker' && myApplication && (
          <Modal title="Your application" onClose={() => setModal(null)} closeOnBackdrop>
            <p className="font-medium">{job.title}</p>
            <p className="text-sm text-muted">{job.brand_name}</p>
            <div className="mt-6">
              <ApplicationTracker status={myApplication.status} />
            </div>
            {myApplication.pitch && <p className="mt-4 text-center text-sm text-muted">Your line: “{myApplication.pitch}”</p>}
            <CreatorChatLink recruiterId={job.recruiter_id} status={myApplication.status} />
          </Modal>
        )}

        {modal === 'report' && <ReportListingModal jobId={job.id} onClose={() => setModal(null)} />}
      </div>
    </div>
  )
}
