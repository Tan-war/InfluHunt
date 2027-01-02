import { useEffect } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import Spinner from '../components/Spinner.jsx'
import BrandNav from '../components/brand/BrandNav.jsx'
import { Logo, LogoMark } from '../components/brand/Logo.jsx'
import { btnNavy, btnOrange, chip, container, eyebrow, sectionHeading } from '../components/brand/brandStyles.js'
import { useAuth } from '../lib/auth.jsx'
import { loginPath } from '../lib/redirect.js'
import { homeFor } from '../lib/roles.js'

// Brand look (navy and orange, Plus Jakarta Sans), shared with Find opportunities through
// src/components/brand/.

const STEPS_ESTABLISHED = [
  { title: 'Post a role', text: 'Describe the help you need, from editing to channel management.' },
  { title: 'Meet talent', text: 'Browse profiles that lead with real work samples.' },
  { title: 'Hire and grow', text: 'Work together, leave reviews, and keep your best people close.' },
]

const STEPS_RISING = [
  { title: 'Show your work', text: 'Build a profile around what you have made, not your follower count.' },
  { title: 'Apply to real roles', text: 'Work with influencers you already watch and admire.' },
  { title: 'Grow together', text: 'Earn references and badges, and move from first gig to core team.' },
]

const SURVEY_STATS = [
  {
    number: '69%',
    title: 'see real value in InfluHunt',
    text: 'of respondents rated the platform 4 or 5 out of 5 for usefulness.',
  },
  {
    number: '55%',
    title: "can't find the right help",
    text: "of growing creators have never sought help, simply because they didn't know where to look.",
  },
  {
    number: '58%',
    title: 'of Rookies are held back',
    text: 'by low pay or not knowing where creator roles are posted.',
  },
]

const SURVEY_URL = 'https://tally.so/r/M1KyGl'

// Decorative preview cards beside the hero (not on phones). Nothing in them is interactive.
function HeroCards() {
  return (
    <div className="hidden md:mt-6 md:block md:w-[300px] md:shrink-0 lg:mt-[54px] lg:w-[440px]">
      <div className="rounded-card border border-brand-border bg-white p-5" aria-hidden="true">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-lilac text-xs text-brand-slate">
            Photo
          </div>
          <div className="min-w-0">
            <p className="text-base font-bold text-brand-navy">[Name]</p>
            <p className="text-sm font-medium text-brand-slate">Video editor · Reels and Shorts</p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className={`${chip} bg-brand-lilac text-brand-navy`}>Premiere Pro</span>
          <span className={`${chip} bg-brand-lilac text-brand-navy`}>Captions</span>
        </div>
        <div className="mt-3.5 flex items-center justify-between gap-3">
          <span className={`${chip} bg-brand-green-bg text-brand-green`}>Open to work</span>
          <span className="text-sm font-bold text-brand-rust underline">View profile</span>
        </div>
      </div>

      <div className="mt-4 rounded-card bg-brand-navy p-5 md:ml-5 lg:ml-auto lg:w-[400px]" aria-hidden="true">
        <p className={`${eyebrow} text-brand-haze`}>New role</p>
        <p className="mt-2 max-w-[300px] text-[19px] font-bold leading-6 text-white">Thumbnail designer for a travel channel</p>
        <p className="mt-2.5 text-sm font-medium text-brand-haze">Remote · Part-time · [Budget]</p>
      </div>
    </div>
  )
}

function StepList({ steps, dark }) {
  return (
    <ol className="mt-6 space-y-6">
      {steps.map((step, i) => (
        <li key={step.title} className="flex gap-4">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[15px] font-extrabold ${
              dark ? 'bg-brand-orange text-brand-navy' : 'bg-brand-navy text-white'
            }`}
            aria-hidden="true"
          >
            {i + 1}
          </span>
          <div>
            <h4 className={`text-[19px] font-bold leading-6 ${dark ? 'text-white' : 'text-brand-navy'}`}>{step.title}</h4>
            <p
              className={`max-w-[400px] text-[15px] font-medium leading-6 ${
                dark ? 'text-brand-dim' : 'text-brand-navy'
              }`}
            >
              {step.text}
            </p>
          </div>
        </li>
      ))}
    </ol>
  )
}

export default function Landing() {
  const { user, role, loading } = useAuth()
  const { hash } = useLocation()

  // Arriving from another page's "How it works" link (/#how-it-works): scroll to the section
  // once it is on screen.
  const showPage = !loading && !user
  useEffect(() => {
    if (showPage && hash === '#how-it-works') document.getElementById('how-it-works')?.scrollIntoView()
  }, [showPage, hash])

  // Signed-in people go straight to their home page (or pick a role first).
  if (loading) return <Spinner />
  if (user) return <Navigate to={homeFor(role)} replace />

  const howCard = 'flex flex-col rounded-[24px] px-6 py-6 md:px-7 md:py-8 lg:px-10 lg:pb-10 lg:pt-11'
  const howTitle = 'mt-5 text-[26px] font-extrabold leading-tight tracking-[-0.02em] md:text-[30px]'

  return (
    <div className="min-h-screen bg-brand-bg font-brand text-brand-navy antialiased">
      <BrandNav ctaLabel="Log in" ctaTo="/login" />

      <main>
        {/* Hero */}
        <section className={`${container} flex flex-col gap-12 pb-12 pt-7 md:flex-row md:items-start md:justify-between md:gap-8 md:py-12 lg:gap-10 web:py-[72px]`}>
          <div className="min-w-0 max-w-[600px] flex-1">
            <span className="inline-flex h-7 items-center rounded-full bg-brand-lilac px-3 text-[13px] font-semibold text-brand-navy">
              For influencers at every stage
            </span>
            <h1 className="mt-4 max-w-[600px] text-[36px] font-extrabold leading-[1.1] tracking-[-0.035em] text-brand-navy md:mt-6 md:text-[42px] md:leading-[1.05] lg:max-w-[572px] lg:text-[64px]">
              Established or brand new, there's a place for <span className="text-brand-rust">you</span>.
            </h1>
            <p className="mt-4 max-w-[525px] text-base font-medium leading-[26px] md:mt-7 md:text-[17px] md:leading-7 lg:text-[19px] lg:leading-[30px] text-brand-slate">
              Where influencers grow together. Established influencers find editors, managers and collaborators. Rising
              influencers find their first real break.
            </p>
            <div className="mt-5 flex flex-col gap-3 md:mt-7 md:flex-row">
              <Link to={loginPath('/recruiter/onboarding', 'recruiter')} className={`${btnNavy} max-md:h-[52px] md:max-lg:px-5`}>
                I'm building a team
              </Link>
              <Link to="/find" className={`${btnOrange} max-md:h-[52px] md:max-lg:px-5`}>
                I'm looking for work
              </Link>
            </div>
          </div>
          <HeroCards />
        </section>

        {/* How it works */}
        <section id="how-it-works" className={`${container} scroll-mt-[76px] md:scroll-mt-24 web:scroll-mt-6`} aria-labelledby="how-heading">
          <h2 id="how-heading" className={sectionHeading}>
            How InfluHunt works
          </h2>
          <div className="mt-5 grid gap-4 md:mt-8 md:gap-5 md:grid-cols-2 web:gap-6">
            <div className={`${howCard} bg-brand-navy`}>
              <p className={`${eyebrow} text-[#D1D0D5]`}>For the OGs</p>
              <h3 className={`${howTitle} text-white`}>Build your team</h3>
              <StepList steps={STEPS_ESTABLISHED} dark />
              <div className="mt-auto pt-7">
                <Link to={loginPath('/recruiter/jobs/new', 'recruiter')} className={`${btnOrange} max-md:h-[52px] max-md:w-full max-md:text-lg`}>
                  Post a role
                </Link>
              </div>
            </div>
            <div className={`${howCard} bg-brand-peach`}>
              <p className={`${eyebrow} text-[#453440]`}>For the Rookies</p>
              <h3 className={`${howTitle} text-brand-navy`}>Get your first break</h3>
              <StepList steps={STEPS_RISING} />
              <div className="mt-auto pt-7">
                <Link to={loginPath('/profile', 'applicant')} className={`${btnNavy} max-md:h-[52px] max-md:w-full max-md:text-lg`}>
                  Create your profile
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Survey results */}
        <section className={`${container} mt-12 md:mt-16 web:mt-20`} aria-labelledby="survey-heading">
          <h2 id="survey-heading" className={sectionHeading}>
            What creators told us
          </h2>
          <p className="mt-2 text-[15px] font-medium leading-6 text-brand-slate md:mt-3 md:text-[17px] web:leading-[25.5px]">
            Insights from our survey of influencers and creative talent across India.
          </p>
          <div className="mt-5 grid gap-3 md:mt-8 md:grid-cols-3 md:gap-4">
            {SURVEY_STATS.map((stat) => (
              <div
                key={stat.number}
                className="rounded-card border border-t-4 border-brand-border border-t-brand-orange bg-white px-4 py-4 max-md:flex max-md:items-center max-md:gap-5 md:px-5 md:pb-7 md:pt-6 web:px-7 web:pb-9 web:pt-8"
              >
                <p className="text-[38px] font-extrabold leading-none tracking-[-0.03em] text-brand-navy max-md:w-[84px] max-md:shrink-0 md:text-[48px] web:text-[56px]">
                  {stat.number}
                </p>
                <div className="min-w-0">
                  <h3 className="text-[16px] font-bold text-brand-navy md:mt-5 md:text-[19px]">{stat.title}</h3>
                  <p className="mt-1 text-sm font-medium leading-5 text-brand-slate md:mt-3 md:text-base md:leading-[26px]">{stat.text}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-col gap-4 rounded-card bg-brand-lilac p-4 md:mt-6 md:flex-row md:items-center md:justify-between md:py-4 md:pl-[22px] md:pr-5">
            <p className="text-base font-medium text-brand-navy">
              Are you a creator, or aspiring to be one? Add your voice to our survey.
            </p>
            <a
              href={SURVEY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={`${btnNavy} shrink-0 px-[22px]`}
            >
              Fill out the form
            </a>
          </div>
          <p className="mt-4 text-[13px] font-medium md:mt-7 text-brand-slate">
            Source: InfluHunt creator survey, November to December 2026.
          </p>
        </section>

        {/* Call to action band */}
        <section className="mt-12 border-t border-[#D0CFD8] bg-brand-navy py-12 md:mt-[72px] md:py-14 web:py-[72px]" aria-labelledby="cta-heading">
          <div className={`${container} flex flex-col gap-6 md:flex-row md:items-center md:justify-between`}>
            <div className="flex flex-col items-start gap-6 md:flex-row md:items-center">
              <LogoMark width={64} left="stroke-white" />
              <div>
                <h2
                  id="cta-heading"
                  className="text-[28px] font-extrabold leading-tight tracking-[-0.025em] text-white md:text-[34px]"
                >
                  Where influencers grow together.
                </h2>
                <p className="mt-1.5 text-[15px] font-medium text-brand-haze md:text-[17px]">
                  Join free, whether you are hiring or getting started.
                </p>
              </div>
            </div>
            <Link to={loginPath('/recruiter/onboarding', 'recruiter')} className={`${btnOrange} shrink-0 text-[17px] max-md:h-[52px]`}>
              Join InfluHunt
            </Link>
          </div>
        </section>
      </main>

      <footer className="bg-brand-bg pb-8 pt-7 md:pb-12">
        <div className={`${container} flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between`}>
          <Logo small />
          <p className="text-sm font-medium text-brand-slate">Made in India for influencers everywhere.</p>
        </div>
      </footer>
    </div>
  )
}
