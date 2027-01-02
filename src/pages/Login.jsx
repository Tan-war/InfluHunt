import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom'
import { Check } from 'lucide-react'
import Spinner from '../components/Spinner.jsx'
import { Logo, LogoMark } from '../components/brand/Logo.jsx'
import { focusRing, pageRoot } from '../components/brand/brandStyles.js'
import { useAuth } from '../lib/auth.jsx'
import { loginPath, safeNext } from '../lib/redirect.js'
import { isIntent, routeAfterSignIn } from '../lib/roles.js'
import { track } from '../lib/analytics.js'

// The versions of the page: signing up to find gigs, signing up to hire, signing up without
// having said which (Join InfluHunt, Sign up), or logging in.
const COPY = {
  applicant: {
    headline: 'Land opportunities with creators you love.',
    bullets: [
      'Apply to real gigs from YouTube and Instagram creators',
      "No experience? Tell them what you'd like to try first",
      'Chat directly. Your email and phone stay private',
    ],
    title: 'Join InfluHunt',
    subtext: 'One tap with Google. No passwords to remember.',
    choice: 'Find gigs',
    documentTitle: 'Join InfluHunt',
  },
  recruiter: {
    headline: 'Find the editor, writer or designer your channel needs.',
    bullets: [
      'Post an opportunity in under five minutes',
      'Search creators by skill, type and experience',
      'Shortlist and message applicants in one place',
    ],
    title: 'Join InfluHunt',
    subtext: 'One tap with Google. No passwords to remember.',
    choice: 'Hire creators',
    documentTitle: 'Join InfluHunt',
  },
  join: {
    headline: 'Where influencers grow together.',
    bullets: [
      'Apply to real gigs from creators you watch',
      'Hire editors, writers and designers for your channel',
      'Chat directly. Your email and phone stay private',
    ],
    title: 'Join InfluHunt',
    subtext: "It's free. Sign up with Google, then tell us if you want to find gigs or hire creators.",
    choice: null,
    documentTitle: 'Join InfluHunt',
  },
  login: {
    headline: 'Where creators find their next collaborator.',
    bullets: [
      'Apply to real gigs from creators you watch',
      'Hire editors, writers and designers for your channel',
      'Chat directly. Your email and phone stay private',
    ],
    title: 'Welcome back',
    subtext: 'Log in with the Google account you signed up with.',
    choice: null,
    documentTitle: 'Log in · InfluHunt',
  },
}

const ERRORS = {
  cancelled: "Sign-in was cancelled. Try again whenever you're ready.",
  failed: 'Something went wrong signing you in. Please try again.',
}

const linkClass = `rounded text-brand-navy hover:underline ${focusRing}`

// Which COPY to show: the intent, or a guess from where they were headed. Only changes the
// wording; the role a new account gets still comes from intent alone.
function versionFor(intent, next) {
  if (intent) return intent
  const path = next.split(/[?#]/)[0]
  // Not /recruiters/:id, the public recruiter page that applicants read.
  if (path === '/recruiter' || path.startsWith('/recruiter/')) return 'recruiter'
  if (path === '/profile' || path.startsWith('/jobs/')) return 'applicant'
  return 'login'
}

// Google's multicolour "G", as in Google's sign-in button guidelines.
function GoogleLogo() {
  return (
    <svg width="22" height="22" viewBox="0 0 48 48" className="shrink-0" aria-hidden="true" focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

export default function Login() {
  const { user, role, profile, recruiterProfile, loading, configured, signInWithGoogle } = useAuth()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  // From "Post an Opportunity" (recruiter) or Apply (applicant): the role a new account gets.
  // 'join' gives none, so /welcome asks.
  const intent = isIntent(params.get('intent')) ? params.get('intent') : null
  // "Log in" sets this state, so a next like /recruiter/jobs doesn't bring the sign-up version back.
  const { state } = useLocation()
  const version = state?.logIn ? 'login' : versionFor(intent, next)
  const copy = COPY[version]
  const errorMessage = ERRORS[params.get('error')]
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState('')

  const viewedRef = useRef(false)
  useEffect(() => {
    if (viewedRef.current) return
    viewedRef.current = true
    track('sign_in_viewed', { next, intent })
  }, [next, intent])

  // Other pages don't set a title, so put the old one back on the way out.
  useEffect(() => {
    const previous = document.title
    document.title = copy.documentTitle
    return () => {
      document.title = previous
    }
  }, [copy.documentTitle])

  if (loading) {
    return (
      <div className={pageRoot}>
        <Spinner />
      </div>
    )
  }
  // Already signed in: carry on to where they were headed, or their home page.
  if (user) return <Navigate to={routeAfterSignIn({ role, profile, recruiterProfile, next })} replace />

  async function handleGoogle() {
    track('sign_in_clicked', { method: 'google', intent })
    setStarting(true)
    setStartError('')
    // On success the browser leaves for Google, so the button stays in its loading state.
    const { error } = await signInWithGoogle(next, intent)
    if (error) {
      setStarting(false)
      setStartError(ERRORS.failed)
    }
  }

  return (
    <div className={`${pageRoot} max-md:!min-h-[100dvh] flex flex-col md:flex-row`}>
      <section
        aria-label="Why InfluHunt"
        className="relative overflow-hidden bg-brand-navy px-4 pb-12 pt-5 text-white md:w-1/2 md:px-[clamp(24px,5vw,72px)] md:py-10 web:py-12"
      >
        <LogoMark
          width={520}
          left="stroke-white/10"
          right="stroke-brand-orange/45"
          className="pointer-events-none absolute -bottom-[140px] -right-[160px] opacity-50 max-md:w-[300px] max-md:-bottom-[70px] max-md:-right-[110px]"
        />
        <div className="relative flex h-full flex-col items-start gap-7 md:justify-between md:gap-12">
          <Logo onNavy />
          <div className="flex max-w-[480px] flex-col gap-7">
            <p className="text-[28px] font-extrabold leading-[1.15] tracking-[-0.02em] md:text-[length:clamp(32px,4vw,48px)] md:leading-[1.1]">
              {copy.headline}
            </p>
            <ul className="hidden flex-col gap-4 md:flex">
              {copy.bullets.map((bullet) => (
                <li key={bullet} className="flex items-start gap-3 text-[15px] leading-[1.6] text-white/85">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-orange text-brand-navy">
                    <Check size={14} strokeWidth={3} aria-hidden="true" />
                  </span>
                  {bullet}
                </li>
              ))}
            </ul>
          </div>
          <p className="hidden text-[13px] text-brand-haze md:block">Made for India's creator economy.</p>
        </div>
      </section>

      {/* Phones: a sheet with rounded corners over the navy. */}
      <main className="relative flex justify-center bg-brand-bg px-4 pb-8 pt-7 max-md:-mt-6 max-md:flex-1 max-md:rounded-t-[28px] md:w-1/2 md:items-center md:px-6 md:py-12">
        <div className="flex w-full max-w-[440px] flex-col gap-5 md:gap-7">
          <div className="flex flex-col gap-1.5 md:gap-2.5">
            <h1 className="text-[28px] font-extrabold leading-tight md:text-[32px] web:text-[40px] tracking-[-0.02em]">{copy.title}</h1>
            <p className="text-base leading-[1.6] text-brand-slate">{copy.subtext}</p>
          </div>

          {copy.choice && (
            <div className="flex flex-wrap items-center justify-between gap-x-3 rounded-2xl border border-brand-border bg-white px-[18px] py-3.5">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-peach/30 text-brand-rust">
                  <Check size={18} strokeWidth={2.5} aria-hidden="true" />
                </span>
                <p>
                  <span className="block text-xs text-brand-slate">You're signing up to</span>
                  <span className="block text-[15px] font-bold">{copy.choice}</span>
                </p>
              </div>
              <Link
                to="/"
                className={`inline-flex min-h-[44px] items-center rounded text-sm font-bold text-brand-rust hover:underline ${focusRing}`}
              >
                Change
              </Link>
            </div>
          )}

          {(errorMessage || startError) && (
            <p role="alert" className="text-sm font-medium text-red-600">
              {startError || errorMessage}
            </p>
          )}

          {configured ? (
            <button
              type="button"
              onClick={handleGoogle}
              disabled={starting}
              aria-busy={starting}
              className={`flex h-14 w-full items-center justify-center gap-3 whitespace-nowrap rounded-full border-[1.5px] border-brand-haze bg-white px-4 text-base font-bold text-brand-navy transition-colors duration-200 ease-in-out hover:border-brand-navy hover:bg-brand-bg disabled:cursor-wait disabled:opacity-70 ${focusRing}`}
            >
              {starting ? (
                <span
                  className="h-5 w-5 animate-spin rounded-full border-2 border-brand-border border-t-brand-navy"
                  aria-hidden="true"
                />
              ) : (
                <GoogleLogo />
              )}
              {starting ? 'Opening Google…' : 'Continue with Google'}
            </button>
          ) : (
            <p role="alert" className="text-sm font-medium text-red-600">
              Sign-in isn't configured yet, see .env.example
            </p>
          )}

          <ul className="flex flex-col gap-3 md:hidden">
            {copy.bullets.map((bullet) => (
              <li key={bullet} className="flex items-start gap-3 text-[15px] font-medium leading-[1.5]">
                <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-brand-orange text-brand-navy">
                  <Check size={13} strokeWidth={3} aria-hidden="true" />
                </span>
                {bullet}
              </li>
            ))}
          </ul>

          {/* Later: "Continue with email" (email OTP) goes here, under the Google button. */}

          <p className="text-center text-[13px] leading-[1.6] max-md:mt-auto max-md:pt-4 text-brand-slate">
            By continuing, you agree to our{' '}
            <Link to="/terms" className={`${linkClass} font-bold`}>
              Terms
            </Link>{' '}
            and{' '}
            <Link to="/privacy" className={`${linkClass} font-bold`}>
              Privacy Policy
            </Link>
            . We never post anything on your behalf.
          </p>

          <p className="border-t border-brand-border pt-5 text-center text-sm text-brand-slate">
            {version === 'login' ? 'New to InfluHunt?' : 'Already on InfluHunt?'}{' '}
            {version === 'login' ? (
              <Link to={loginPath(next, 'join')} className={`${linkClass} font-extrabold`}>
                Sign up
              </Link>
            ) : (
              <Link
                to={params.has('next') ? loginPath(next) : '/login'}
                state={{ logIn: true }}
                className={`${linkClass} font-extrabold`}
              >
                Log in
              </Link>
            )}
          </p>
        </div>
      </main>
    </div>
  )
}
