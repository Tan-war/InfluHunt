import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { ExternalLink, Lightbulb, Lock, MapPin, MessageCircle } from 'lucide-react'
import BackLink from '../../components/BackLink.jsx'
import Spinner from '../../components/Spinner.jsx'
import Toast, { useToast } from '../../components/Toast.jsx'
import BrandAvatar from '../../components/brand/BrandAvatar.jsx'
import {
  backLinkClass,
  btnNavy,
  card,
  chip,
  emptyCard,
  pageRoot,
  statusChip,
  textButton,
} from '../../components/brand/brandStyles.js'
import { fetchCandidate, fetchCandidateApplications, setApplicationStatus } from '../../lib/applications.js'
import { fetchCandidateChannel, firstName, formatCreatorType, linkLabel } from '../../lib/candidates.js'
import { experienceLabel, jobTypeLabel } from '../../lib/jobs.js'
import { formatDate } from '../../lib/format.js'
import { messagePath } from '../../lib/chat/chatService.js'
import { track } from '../../lib/analytics.js'

const linkOut = { target: '_blank', rel: 'noopener noreferrer nofollow' }
const column = 'mx-auto w-full max-w-[1024px] px-4 pb-28 pt-5 md:px-6 md:pb-20 md:pt-10'
const cardPad = `${card} p-4 md:p-6 web:px-9 web:py-8`
const cardTitle = 'text-lg md:text-[22px] font-extrabold leading-tight tracking-[-0.01em]'
const asideTitle = 'text-lg md:text-[19px] font-extrabold leading-tight'
const groupLabel = 'text-[13px] font-bold text-brand-slate'
const smallChip = `${chip} h-[30px] max-w-full whitespace-nowrap bg-brand-bg text-sm font-bold text-brand-navy`

// Not a fit and Undo: outlined buttons on phones, quiet text from 768px.
const quietAction = `${textButton} h-11 rounded-full border border-brand-border text-[15px] md:h-auto md:rounded md:border-0 md:text-base`

// Applicants for <job> / Messages / Notifications / Find talent: one link, from where the
// recruiter came from.
function Back({ source, applicationRow }) {
  if (applicationRow) {
    return (
      <BackLink
        to={`/recruiter/jobs/${applicationRow.job_id}/applicants`}
        label={`Applicants for ${applicationRow.jobs?.title ?? 'your job'}`}
        className={`${backLinkClass} max-w-full`}
        chevron
      />
    )
  }
  if (source === 'chat') return <BackLink fallback="/chat" label="Messages" className={backLinkClass} chevron />
  if (source === 'notification') return <BackLink to="/notifications" label="Notifications" className={backLinkClass} chevron />
  // Back in history only when we came from Find talent, so its filters come back.
  return source === 'talent' ? (
    <BackLink fallback="/recruiter/talent" label="Find talent" className={backLinkClass} chevron />
  ) : (
    <BackLink to="/recruiter/talent" label="Find talent" className={backLinkClass} chevron />
  )
}

function ChannelValue({ channel }) {
  if (!channel) return <p className="text-base font-medium text-brand-slate">Not added yet.</p>
  if (/^https?:\/\//i.test(channel)) {
    return (
      <a
        href={channel}
        {...linkOut}
        className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded text-base font-semibold text-brand-navy hover:underline"
      >
        <span className="min-w-0 truncate">{linkLabel(channel)}</span>
        <ExternalLink size={14} className="shrink-0" aria-hidden="true" />
      </a>
    )
  }
  return <p className="break-words text-base font-semibold text-brand-navy">{channel}</p>
}

function ApplicationRow({ app, highlighted, rowRef, onChange }) {
  const chipInfo = statusChip(app.status)
  const decided = app.status === 'shortlisted' || app.status === 'not_selected'
  return (
    <li
      ref={rowRef}
      className={`flex flex-col gap-3 py-5 md:flex-row md:items-center md:justify-between md:gap-6 ${
        highlighted ? '-mx-3 rounded-xl bg-brand-lilac/50 px-3' : ''
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 truncate text-base font-extrabold leading-snug md:text-[18px]">{app.jobs?.title ?? 'Your job'}</p>
          <span className={`${chipInfo.className} md:hidden`}>{chipInfo.label}</span>
        </div>
        <p className="mt-0.5 text-[15px] font-medium leading-normal text-brand-slate">Applied {formatDate(app.created_at)}</p>
        {app.pitch && <p className="mt-1.5 text-[15px] italic leading-normal text-brand-slate">“{app.pitch}”</p>}
      </div>
      {/* Phones: full-size buttons under the job, its status beside the title. */}
      <div className={`grid shrink-0 gap-2 md:flex md:flex-wrap md:items-center md:gap-6 ${decided ? 'grid-cols-1' : 'grid-cols-2'}`}>
        <span className={`${chipInfo.className} max-md:hidden`}>{chipInfo.label}</span>
        {decided ? (
          <button type="button" onClick={() => onChange(app, 'viewed')} className={quietAction}>
            Undo
          </button>
        ) : (
          <>
            <button type="button" onClick={() => onChange(app, 'not_selected')} className={quietAction}>
              Not a fit
            </button>
            <button type="button" onClick={() => onChange(app, 'shortlisted')} className={`${btnNavy} max-md:h-11 text-[15px] md:text-base`}>
              Shortlist
            </button>
          </>
        )}
      </div>
    </li>
  )
}

// /recruiter/candidates/:userId[?application=<id>]: an applicant's public profile (never email
// or phone), plus every application they made to my jobs with Shortlist / Not a fit / Undo.
// Opening it moves all their New applications to Viewed.
export default function CandidateProfile() {
  const { userId } = useParams()
  const [params] = useSearchParams()
  const location = useLocation()
  const source = location.state?.source
  const applicationId = params.get('application')
  const [candidate, setCandidate] = useState(undefined) // undefined: loading; null: unavailable
  const [applications, setApplications] = useState([])
  const [channel, setChannel] = useState(null)
  const [toastVisible, showToast] = useToast()

  useEffect(() => {
    let active = true
    setCandidate(undefined)
    async function load() {
      try {
        const person = await fetchCandidate(userId)
        const [applied, own] = person
          ? await Promise.all([fetchCandidateApplications(userId), fetchCandidateChannel(userId).catch(() => null)])
          : [[], null]
        if (!active) return
        setApplications(applied)
        setChannel(own)
        setCandidate(person)
      } catch {
        if (active) setCandidate(null)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [userId])

  // The recruiter can see every application here, so all New ones become Viewed (silently).
  const markedRef = useRef(null)
  const viewedSaves = useRef(Promise.resolve())
  useEffect(() => {
    if (!candidate || markedRef.current === userId) return
    markedRef.current = userId
    const fresh = applications.filter((a) => a.status === 'applied')
    if (fresh.length === 0) return
    setApplications((list) => list.map((a) => (a.status === 'applied' ? { ...a, status: 'viewed' } : a)))
    // Kept so a Shortlist clicked straight away waits for these. Otherwise the two saves can
    // reach the database in either order, and a late Viewed would undo the Shortlist.
    viewedSaves.current = Promise.all(
      fresh.map((a) =>
        setApplicationStatus(a.id, 'viewed')
          .then(() => track('application_status_changed', { from: 'applied', to: 'viewed' }))
          .catch(() => {}),
      ),
    )
  }, [candidate, applications, userId])

  const trackedRef = useRef(false)
  useEffect(() => {
    if (!candidate || trackedRef.current) return
    trackedRef.current = true
    track('candidate_profile_viewed', { source: source ?? (applicationId ? 'applicants' : 'talent') })
  }, [candidate, applicationId, source])

  // Scroll the ?application row into view once the page has loaded.
  const highlightRef = useRef(null)
  useEffect(() => {
    if (candidate && highlightRef.current) highlightRef.current.scrollIntoView({ block: 'center' })
  }, [candidate])

  // Saves at once; puts it back with a short toast if it fails.
  async function changeStatus(app, to) {
    const from = app.status
    setApplications((list) => list.map((a) => (a.id === app.id ? { ...a, status: to } : a)))
    try {
      await viewedSaves.current
      await setApplicationStatus(app.id, to)
      if (to === 'viewed') track('application_status_undone', { from })
      else track('application_status_changed', { from, to })
    } catch {
      setApplications((list) => list.map((a) => (a.id === app.id ? { ...a, status: from } : a)))
      showToast()
    }
  }

  const applicationRow = applicationId ? applications.find((a) => a.id === applicationId) : null
  const back = <Back source={source} applicationRow={applicationRow} />

  if (candidate === undefined) {
    return (
      <div className={pageRoot}>
        <div className="pt-20">
          <Spinner label="Loading profile" />
        </div>
      </div>
    )
  }
  if (!candidate) {
    return (
      <div className={pageRoot}>
        <div className={column}>
          <div className="max-md:hidden">{back}</div>
          <div className={`${emptyCard} mt-6`}>
            <h1 className="text-[22px] font-extrabold leading-tight">This profile isn't available</h1>
          </div>
        </div>
      </div>
    )
  }

  const name = candidate.full_name ?? ''
  const creatorType = formatCreatorType(candidate.roles, candidate.role_other)
  const placeLine = [candidate.city, candidate.experience_level && experienceLabel(candidate.experience_level)]
    .filter(Boolean)
    .join(' · ')
  const jobTypes = candidate.job_types ?? []
  const platforms = candidate.platforms ?? []
  const skills = candidate.skills ?? []
  const workLinks = candidate.work_links ?? []
  const lookingForEmpty = !candidate.experience_level && jobTypes.length === 0 && platforms.length === 0

  const aside = (
    <div className="flex flex-col gap-3 md:gap-5 lg:gap-6">
      <section className={cardPad}>
        <h2 className={asideTitle}>What they're looking for</h2>
        {lookingForEmpty ? (
          <p className="mt-4 text-base font-medium text-brand-slate">Not added yet.</p>
        ) : (
          <div className="mt-4 flex flex-col gap-4">
            {candidate.experience_level && (
              <div>
                <p className={groupLabel}>Experience</p>
                <p className="mt-1 text-[17px] font-bold">{experienceLabel(candidate.experience_level)}</p>
              </div>
            )}
            {jobTypes.length > 0 && (
              <div>
                <p className={groupLabel}>Job types they're open to</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {jobTypes.map((t) => (
                    <li key={t} className={smallChip}>
                      {jobTypeLabel(t)}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {platforms.length > 0 && (
              <div>
                <p className={groupLabel}>Platforms they've worked on</p>
                <ul className="mt-2 flex flex-wrap gap-2">
                  {platforms.map((p) => (
                    <li key={p} className={smallChip}>
                      <span className="truncate">{p}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </section>

      <section className={cardPad}>
        <h2 className={asideTitle}>Their own channel or page</h2>
        <div className="mt-3 min-w-0">
          <ChannelValue channel={channel} />
        </div>
      </section>

      <div className="flex gap-3 rounded-[20px] bg-brand-border/60 px-4 py-4 md:px-6 md:py-5">
        <Lock size={18} className="mt-0.5 shrink-0 text-brand-slate" aria-hidden="true" />
        <p className="min-w-0 text-[15px] font-medium leading-normal text-brand-slate">
          Email and phone number stay private. Use Message to get in touch.
        </p>
      </div>
    </div>
  )

  return (
    <div className={pageRoot}>
      <div className={column}>
        <div className="min-w-0 max-md:hidden">{back}</div>

        {/* Header card */}
        <section className={`${card} relative overflow-hidden p-4 pt-5 md:mt-6 md:p-6 web:px-9 web:py-8`}>
          <div className="absolute inset-x-0 top-0 h-1 bg-brand-orange" aria-hidden="true" />
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:gap-7">
            <div className="flex min-w-0 flex-1 items-center gap-4 md:gap-7">
              <BrandAvatar
                url={candidate.avatar_url}
                name={name}
                id={userId}
                size={112}
                className="hidden md:flex"
                colour="bg-brand-lilac"
              />
              <BrandAvatar
                url={candidate.avatar_url}
                name={name}
                id={userId}
                size={72}
                className="md:hidden"
                colour="bg-brand-lilac"
              />
              <div className="min-w-0 flex-1">
                <h1 className="break-words text-[22px] font-extrabold leading-[1.15] tracking-[-0.025em] md:text-[32px] web:text-[40px] web:leading-[1.1]">
                  {name}
                  {candidate.is_just_starting && (
                    <span
                      className={`${chip} max-web:mt-1.5 max-web:flex max-web:w-fit web:ml-3 whitespace-nowrap bg-brand-peach/40 align-middle font-bold tracking-normal text-brand-rust`}
                    >
                      New creator
                    </span>
                  )}
                </h1>
                {creatorType && (
                  <p className="mt-1 text-[15px] font-semibold md:mt-2 md:text-[17px] leading-snug text-brand-slate">{creatorType}</p>
                )}
                {placeLine && (
                  <p className="mt-1 flex items-center gap-1.5 text-[15px] md:mt-1.5 md:text-[16px] font-medium leading-snug text-brand-slate">
                    <MapPin size={16} className="shrink-0" aria-hidden="true" />
                    <span className="min-w-0">{placeLine}</span>
                  </p>
                )}
              </div>
            </div>
            <Link
              to={messagePath(userId, applicationRow?.job_id)}
              className={`${btnNavy} shrink-0 gap-2 max-md:hidden`}
            >
              <MessageCircle size={18} aria-hidden="true" />
              Message {firstName(name)}
            </Link>
          </div>
        </section>

        {/* Main column, then the aside on the right (below Skills on smaller screens). */}
        <div className="mt-3 grid grid-cols-1 gap-3 md:mt-5 md:gap-5 lg:mt-6 lg:gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="flex min-w-0 flex-col gap-3 md:gap-5 lg:gap-6 lg:col-start-1 lg:row-start-1">
            {candidate.bio && (
              <section className={cardPad}>
                <h2 className={cardTitle}>Short bio</h2>
                <p className="mt-3 whitespace-pre-line break-words text-base md:mt-4 md:text-[17px] font-medium leading-[1.6]">{candidate.bio}</p>
              </section>
            )}

            {candidate.is_just_starting ? (
              <section className="rounded-[20px] bg-brand-lilac p-4 md:p-6 web:px-9 web:py-8">
                <h2 className={`${cardTitle} flex items-start gap-2.5`}>
                  <Lightbulb size={22} className="mt-0.5 shrink-0" aria-hidden="true" />
                  <span className="min-w-0">What they'd like to try first</span>
                </h2>
                <p className="mt-2 text-sm font-bold leading-normal text-brand-slate">Just starting out, so no past work yet.</p>
                {candidate.starting_note && (
                  <p className="mt-3 whitespace-pre-line break-words text-[17px] md:mt-4 md:text-[19px] font-semibold leading-normal">
                    “{candidate.starting_note}”
                  </p>
                )}
              </section>
            ) : (
              workLinks.length > 0 && (
                <section className={cardPad}>
                  <h2 className={cardTitle}>Their work</h2>
                  <ul className="mt-4 space-y-2">
                    {workLinks.map((url) => (
                      <li key={url} className="min-w-0">
                        <a
                          href={url}
                          {...linkOut}
                          className="inline-flex max-w-full items-center gap-1.5 rounded text-base font-semibold hover:underline"
                        >
                          <span className="min-w-0 truncate">{linkLabel(url)}</span>
                          <ExternalLink size={14} className="shrink-0" aria-hidden="true" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              )
            )}

            {skills.length > 0 && (
              <section className={cardPad}>
                <h2 className={cardTitle}>Skills</h2>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {skills.map((s) => (
                    <li key={s} className={`${chip} h-[38px] max-w-full whitespace-nowrap bg-brand-lilac px-4 text-[15px] font-bold text-brand-navy`}>
                      <span className="truncate">{s}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          <aside className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">{aside}</aside>

          {applications.length > 0 && (
            <section className={`${cardPad} min-w-0 lg:col-start-1 lg:row-start-2 lg:self-start`}>
              <div className="flex items-baseline justify-between gap-4 border-b border-brand-border pb-4">
                <h2 className={`${cardTitle} min-w-0`}>Applied to your jobs</h2>
                <p className="shrink-0 whitespace-nowrap text-[15px] font-medium text-brand-slate">
                  {applications.length} {applications.length === 1 ? 'application' : 'applications'}
                </p>
              </div>
              <ul className="divide-y divide-brand-border">
                {applications.map((app) => (
                  <ApplicationRow
                    key={app.id}
                    app={app}
                    highlighted={app.id === applicationId}
                    rowRef={app.id === applicationId ? highlightRef : undefined}
                    onChange={changeStatus}
                  />
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>

      {/* Phones: Message stays at the bottom of the screen. */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-brand-border bg-white px-4 pb-safe pt-3 md:hidden">
        <Link to={messagePath(userId, applicationRow?.job_id)} className={`${btnNavy} w-full gap-2`}>
          <MessageCircle size={18} aria-hidden="true" />
          Message {firstName(name)}
        </Link>
      </div>

      <div className="font-sans text-ink">
        <Toast show={toastVisible} error>
          That didn't save. Please try again.
        </Toast>
      </div>
    </div>
  )
}
