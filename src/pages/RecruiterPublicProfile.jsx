import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowRight, Briefcase, ExternalLink, MapPin } from 'lucide-react'
import BackLink from '../components/BackLink.jsx'
import Spinner from '../components/Spinner.jsx'
import { platformIcon } from '../components/ProfileForm.jsx'
import { backLinkClass, card, emptyCard, emptyIcon, focusRing, outlinePill, pageRoot, pillRow } from '../components/brand/brandStyles.js'
import { fetchPublicRecruiterProfile, visitButtonLabel } from '../lib/recruiterProfiles.js'
import { JOB_TYPES, fetchJobsByRecruiter, formatJobLocation, formatJobPay, formatJobPayShort, jobTypeLabel } from '../lib/jobs.js'
import { formatDaysAgo } from '../lib/format.js'

// Brand look; pageRoot, card, backLinkClass, outlinePill and the empty card are shared (brandStyles.js).
const column = 'mx-auto w-full max-w-[864px] px-4 md:px-6'
const headerChip =
  'inline-flex h-[30px] max-w-full items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-semibold text-brand-navy'
const filterPill = (active) =>
  `inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-[15px] font-semibold transition-colors duration-200 ease-in-out md:h-9 ${focusRing} ${
    active ? 'border-brand-navy bg-brand-navy text-white' : 'border-brand-border bg-white text-brand-navy hover:border-brand-navy'
  }`

const TYPE_FILTERS = ['All', ...JOB_TYPES.map((t) => t.label)]
const compactNumber = new Intl.NumberFormat('en', { notation: 'compact' })

function BrowseAllGigs({ className = '' }) {
  return (
    <Link to="/find" className={`${outlinePill} ${className}`}>
      Browse all gigs
    </Link>
  )
}

function Stat({ label, value }) {
  return (
    <div>
      <p className="text-sm font-medium text-brand-slate">{label}</p>
      <p className="mt-1 text-[22px] font-extrabold text-brand-navy">{value}</p>
    </div>
  )
}

function GigCard({ job }) {
  const type = jobTypeLabel(job.job_type)
  const payShort = <span className="whitespace-nowrap text-xl font-extrabold text-brand-navy">{formatJobPayShort(job)}</span>
  return (
    <Link
      to={`/jobs/${job.id}`}
      aria-label={`${job.title}, ${type}, ${formatJobPay(job)}`}
      className={`group flex items-center gap-4 rounded-[20px] border border-brand-border bg-white p-4 transition duration-200 ease-in-out hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(23,20,46,0.08)] md:px-[26px] md:py-5 ${focusRing}`}
    >
      <div className="min-w-0 flex-1">
        <p className="text-lg font-extrabold leading-tight tracking-[-0.01em] md:text-[20px] text-brand-navy">{job.title}</p>
        <p className="mt-1 text-[15px] font-medium text-brand-slate">
          {type} · {formatJobPay(job)}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className="inline-flex h-[26px] max-w-full items-center whitespace-nowrap rounded-full bg-brand-lilac px-2.5 text-[13px] font-bold text-brand-navy">
            <span className="truncate">{formatJobLocation(job)}</span>
          </span>
          <span className="text-[13px] font-medium text-brand-slate">Posted {formatDaysAgo(job.created_at)}</span>
        </div>
      </div>
      <div className="hidden md:block">{payShort}</div>
      <span
        aria-hidden="true"
        className="flex h-10 w-10 shrink-0 md:h-12 md:w-12 items-center justify-center rounded-full border border-brand-border text-brand-navy transition-colors duration-200 ease-in-out group-hover:border-brand-navy"
      >
        <ArrowRight size={18} />
      </span>
    </Link>
  )
}

// /recruiters/:id: who's hiring, and their open gigs. Public, like the jobs themselves.
// Never shows the recruiter's email or phone: "Visit channel" is the only contact.
export default function RecruiterPublicProfile() {
  const { id } = useParams()
  const [data, setData] = useState(undefined) // undefined: loading; null: not found
  const [typeFilter, setTypeFilter] = useState('All')

  useEffect(() => {
    let active = true
    setTypeFilter('All')
    Promise.all([fetchPublicRecruiterProfile(id), fetchJobsByRecruiter(id, { openOnly: true })])
      .then(([recruiter, jobs]) => active && setData(recruiter?.profile_completed ? { recruiter, jobs } : null))
      .catch(() => active && setData(null))
    return () => {
      active = false
    }
  }, [id])

  if (data === undefined) {
    return (
      <div className={`${pageRoot} pt-20`}>
        <Spinner />
      </div>
    )
  }

  if (!data) {
    return (
      <div className={pageRoot}>
        <div className={`${column} pb-8 pt-5 md:pb-20 md:pt-10`}>
          <BackLink className={`${backLinkClass} max-md:hidden`} />
          <h1 className="mt-6 text-[28px] font-extrabold tracking-[-0.02em] text-brand-navy">This profile isn't available</h1>
          <BrowseAllGigs className="mt-5" />
        </div>
      </div>
    )
  }

  const { recruiter, jobs } = data
  const platforms = recruiter.platforms ?? []
  const links = recruiter.platform_links ?? {}
  const shown = typeFilter === 'All' ? jobs : jobs.filter((job) => jobTypeLabel(job.job_type) === typeFilter)
  const audienceLabel = platforms[0] === 'YouTube' ? 'Subscribers' : 'Followers'

  return (
    <div className={pageRoot}>
      <div className={`${column} pb-8 pt-5 md:pb-20 md:pt-10`}>
        <BackLink className={`${backLinkClass} max-md:hidden`} />

        <section className={`${card} p-4 md:mt-7 md:p-8`}>
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:gap-5">
            {/* Phones: the tags start under the photo and use the card's full width. */}
            <div className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 md:items-center md:gap-x-5">
              {recruiter.logo_url ? (
                <img
                  src={recruiter.logo_url}
                  alt=""
                  className="h-16 w-16 shrink-0 rounded-full object-cover md:row-span-2 md:h-[88px] md:w-[88px]"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full md:row-span-2 bg-brand-peach text-[28px] font-extrabold text-brand-navy md:h-[88px] md:w-[88px] md:text-4xl"
                >
                  {recruiter.brand_name.charAt(0).toUpperCase()}
                </span>
              )}
              <div className="min-w-0 md:self-end">
                <h1 className="break-words text-2xl font-extrabold leading-[1.1] tracking-[-0.03em] text-brand-navy md:text-[36px] web:leading-10">
                  {recruiter.brand_name}
                </h1>
                <p className="mt-1.5 text-base font-medium text-brand-slate">by {recruiter.display_name}</p>
              </div>
              {(recruiter.niche || platforms.length > 0 || recruiter.city) && (
                <ul className="col-span-2 mt-4 flex min-w-0 flex-wrap gap-2 md:col-span-1 md:col-start-2 md:mt-3 md:self-start">
                  {recruiter.niche && <li className={`${headerChip} bg-brand-lilac`}><span className="truncate">{recruiter.niche}</span></li>}
                  {/* A platform with a saved link is a link to it; every link shows here. */}
                  {platforms.map((platform) => {
                    const Icon = platformIcon(platform)
                    const href = links[platform]
                    const inner = (
                      <>
                        {Icon && <Icon size={14} className="shrink-0" aria-hidden="true" />}
                        <span className="truncate">{platform}</span>
                        {href && <ExternalLink size={13} className="shrink-0" aria-hidden="true" />}
                      </>
                    )
                    return (
                      <li key={platform} className="max-w-full">
                        {href ? (
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`${platform} (opens in a new tab)`}
                            className={`${headerChip} bg-brand-border transition-colors duration-200 ease-in-out hover:bg-brand-lilac ${focusRing}`}
                          >
                            {inner}
                          </a>
                        ) : (
                          <span className={`${headerChip} bg-brand-border`}>{inner}</span>
                        )}
                      </li>
                    )
                  })}
                  {recruiter.city && (
                    <li className={`${headerChip} bg-brand-border`}>
                      <MapPin size={14} className="shrink-0" aria-hidden="true" />
                      <span className="truncate">{recruiter.city}</span>
                    </li>
                  )}
                </ul>
              )}
            </div>
            <a
              href={recruiter.primary_link}
              target="_blank"
              rel="noopener noreferrer"
              className={`${outlinePill} order-last md:order-none`}
            >
              {/* The upfront platform is saved first, and primary_link is its link. */}
              {visitButtonLabel(platforms[0])}
              <ExternalLink size={16} aria-hidden="true" />
            </a>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4 border-t border-brand-border pt-4 md:mt-7 md:gap-6 md:pt-7">
            {recruiter.audience_size > 0 && (
              <Stat label={audienceLabel} value={compactNumber.format(recruiter.audience_size)} />
            )}
            <Stat label="Open gigs" value={jobs.length} />
          </div>
        </section>

        {recruiter.bio && (
          <section className={`${card} mt-3 p-4 md:mt-6 md:p-8`} aria-labelledby="about-heading">
            <h2 id="about-heading" className="text-[18px] font-extrabold tracking-[-0.015em] md:text-[22px] text-brand-navy">
              About
            </h2>
            <p className="mt-2 whitespace-pre-line text-base font-medium leading-[26px] md:mt-3 md:text-[17px] md:leading-[29px] text-brand-navy">{recruiter.bio}</p>
          </section>
        )}

        <section className="mt-6 md:mt-10" aria-labelledby="gigs-heading">
          <div className="flex flex-col gap-3 web:flex-row web:items-center web:justify-between">
            <div className="flex items-center gap-2.5">
              <h2 id="gigs-heading" className="text-[22px] font-extrabold tracking-[-0.02em] text-brand-navy md:text-[28px]">
                Open gigs
              </h2>
              <span className="inline-flex h-[26px] min-w-[26px] items-center justify-center rounded-full bg-brand-peach px-2 text-sm font-extrabold text-brand-navy">
                {jobs.length}
              </span>
            </div>
            {jobs.length >= 2 && (
              <div role="group" aria-label="Filter gigs by job type" className={pillRow}>
                {TYPE_FILTERS.map((type) => (
                  <button
                    key={type}
                    type="button"
                    aria-pressed={typeFilter === type}
                    onClick={() => setTypeFilter(type)}
                    className={filterPill(typeFilter === type)}
                  >
                    {type}
                  </button>
                ))}
              </div>
            )}
          </div>

          {jobs.length === 0 ? (
            <div className={`${emptyCard} mt-5`}>
              <span className={emptyIcon}>
                <Briefcase size={26} aria-hidden="true" />
              </span>
              <p className="mt-4 text-[22px] font-extrabold text-brand-navy">No open gigs right now</p>
              <p className="mx-auto mt-2 max-w-[460px] text-base font-medium leading-[26px] text-brand-slate">
                {recruiter.brand_name} isn't hiring at the moment. Check back soon, or explore other creators who are
                hiring.
              </p>
              <BrowseAllGigs className="mt-5" />
            </div>
          ) : shown.length === 0 ? (
            <p className="mt-5 text-base font-medium text-brand-slate">
              No {typeFilter.toLowerCase()} gigs right now.{' '}
              <button
                type="button"
                onClick={() => setTypeFilter('All')}
                className={`whitespace-nowrap rounded font-bold text-brand-rust hover:underline ${focusRing}`}
              >
                Show all
              </button>
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {shown.map((job) => (
                <li key={job.id}>
                  <GigCard job={job} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
