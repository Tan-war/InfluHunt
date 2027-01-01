import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Bell, BriefcaseBusiness, MessageCircle, Plus, Users } from 'lucide-react'
import Avatar from './Avatar.jsx'
import { LogoMark } from './brand/Logo.jsx'
import BackBar, { backBarFor } from './brand/BackBar.jsx'
import TabBar, { hasTabBar } from './brand/TabBar.jsx'
import { btnPrimary } from './ui.js'
import { focusRing } from './brand/brandStyles.js'
import { useAuth } from '../lib/auth.jsx'
import { loginPath } from '../lib/redirect.js'
import { homeFor } from '../lib/roles.js'
import { useUnreadCount } from '../lib/chat/useUnreadCount.js'
import { useUnreadNotifications } from '../lib/notifications.js'

const iconLinkClass =
  'relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink transition-colors duration-200 ease-in-out hover:bg-page'

// On the candidate profile, Messages and Notifications: brand circles with a border, and the
// one for the page you're on filled navy.
const brandIconClass = (current) =>
  `relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition-colors duration-200 ease-in-out ${
    current ? 'border-brand-navy bg-brand-navy text-white' : 'border-brand-border text-brand-navy hover:border-brand-navy'
  }`

// The web links (1200px and up); tablets use TABLET_LINKS and phones the tab bar.
const navLinkClass =
  'flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-ink transition-colors duration-200 ease-in-out hover:bg-page'

// active: the page you're on (My job listings, View applicants, Find talent and the candidate profile). Navy, bold, with a
// 3px orange bar 8px under the text.
function NavLink({ to, label, Icon, active = false }) {
  const bar = <span aria-hidden="true" className="absolute inset-x-0 -bottom-2 h-[3px] rounded-full bg-brand-orange" />
  return (
    <Link
      to={to}
      aria-label={label}
      aria-current={active ? 'page' : undefined}
      className={`${navLinkClass} ${active ? 'text-brand-navy' : ''}`}
    >
      <span className="relative flex">
        <Icon size={22} strokeWidth={active ? 2.25 : 1.75} />
      </span>
      <span className={`relative text-sm ${active ? 'font-bold' : 'font-medium'}`}>
        {label}
        {active && bar}
      </span>
    </Link>
  )
}

// On these pages the nav shows View jobs posted (marked as the current page) and Find talent.
const JOB_LISTING_PAGE = /^\/recruiter\/jobs(\/[^/]+\/applicants)?$/
// These show all three links (Find talent marked on Find talent and the candidate profile).
const ALL_LINKS_PAGE = /^\/(recruiter\/talent$|recruiter\/candidates\/|chat(\/|$)|notifications$)/
const FIND_TALENT_ACTIVE = /^\/recruiter\/(talent$|candidates\/)/
// The candidate profile, Messages and Notifications get the brand icon circles.
const BRAND_ICONS_PAGE = /^\/(recruiter\/candidates\/|chat(\/|$)|notifications$)/

const RECRUITER_LINKS = [
  { to: '/recruiter/jobs', label: 'View jobs posted', Icon: BriefcaseBusiness },
  { to: '/recruiter/talent', label: 'Find talent', Icon: Users },
  { to: '/recruiter/jobs/new', label: 'Post an opportunity', Icon: Plus },
]

// Tablets (768 to 1199px): every link as text, with the page you're on underlined.
const TABLET_LINKS = {
  recruiter: [
    { to: '/recruiter/jobs', label: 'View jobs posted', active: JOB_LISTING_PAGE },
    { to: '/recruiter/jobs/new', label: 'Post an opportunity', active: /^\/recruiter\/jobs\/(new|[^/]+\/edit)$/ },
    { to: '/recruiter/talent', label: 'Find talent', active: FIND_TALENT_ACTIVE },
  ],
  applicant: [{ to: '/find', label: 'Find work', active: /^\/find$/ }],
}
function TabletLinks({ role, pathname }) {
  return (TABLET_LINKS[role] ?? []).map(({ to, label, active }) => {
    const current = active.test(pathname)
    return (
      <Link
        key={to}
        to={to}
        aria-current={current ? 'page' : undefined}
        className={`relative flex h-11 items-center whitespace-nowrap rounded px-1 font-brand text-sm lg:text-[15px] font-bold text-brand-navy transition-opacity duration-200 ease-in-out ${focusRing} ${current ? '' : 'hover:opacity-70'}`}
      >
        {label}
        {current && <span aria-hidden="true" className="absolute inset-x-1 bottom-1 h-[3px] rounded-full bg-brand-orange" />}
      </Link>
    )
  })
}

// Unread count on the chat and bell icons; "9+" past nine.
function CountBadge({ count }) {
  if (count <= 0) return null
  return (
    <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand-orange px-1 text-[11px] font-extrabold leading-none text-white ring-2 ring-white">
      {count > 9 ? '9+' : count}
    </span>
  )
}

const menuItemClass =
  'block w-full rounded-input px-3 py-2 text-left text-base text-ink transition-colors duration-200 ease-in-out hover:bg-page'

function ProfileMenu() {
  const { user, profile, role, recruiterProfile, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const navigate = useNavigate()
  const location = useLocation()

  // Close on route change, outside click or Escape.
  useEffect(() => {
    setOpen(false)
  }, [location.pathname])
  useEffect(() => {
    if (!open) return
    const onPointer = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label="Profile menu"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border border-line bg-page transition-colors duration-200 ease-in-out hover:border-ink"
      >
        <Avatar
          url={
            recruiterProfile?.logo_url || profile?.avatar_url || user.user_metadata?.avatar_url || user.user_metadata?.picture
          }
          name={
            recruiterProfile?.display_name || profile?.full_name || user.user_metadata?.full_name || user.email || ''
          }
          className="h-full w-full"
        />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 w-48 rounded-card border border-line bg-white p-1.5 shadow-lg"
        >
          <Link role="menuitem" to={role === 'recruiter' ? '/recruiter/profile' : '/profile'} className={menuItemClass}>
            My profile
          </Link>
          <button
            role="menuitem"
            type="button"
            onClick={async () => {
              await signOut()
              // replace: a protected page may already have redirected to /login on sign-out.
              navigate('/', { replace: true })
            }}
            className={menuItemClass}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  )
}

export default function TopBar() {
  const { user, role, loading } = useAuth()
  const { pathname, search } = useLocation()
  const isRecruiter = role === 'recruiter'
  const brandIcons = BRAND_ICONS_PAGE.test(pathname)
  const onChat = /^\/chat(\/|$)/.test(pathname)
  const onNotifications = pathname === '/notifications'
  const unread = useUnreadCount(role ? user?.id : null)
  const unreadNotifications = useUnreadNotifications(role ? user?.id : null)

  // On phones, pages one level down get a back bar instead of the logo bar.
  const backBar = backBarFor(pathname)

  return (
    <>
    {backBar && <BackBar {...backBar} />}
    <header className={`sticky top-0 z-30 border-b border-line bg-white/80 backdrop-blur ${backBar ? 'hidden md:block' : ''}`}>
      <div className="flex h-14 w-full items-center justify-between px-4 md:h-16 md:px-6">
        <Link
          to={user && role ? homeFor(role) : '/find'}
          aria-label="InfluHunt home"
          className="flex items-center gap-2.5 font-brand text-[22px] font-extrabold leading-8 md:max-lg:gap-2 md:max-lg:text-xl web:text-2xl tracking-[-0.02em]"
        >
          {/* Same logo as the brand pages (src/components/brand/Logo.jsx). */}
          <LogoMark width={30} />
          <span>
            <span className="text-brand-navy">Influ</span>
            <span className="text-brand-orange">Hunt</span>
          </span>
        </Link>
        <div className="flex items-center gap-3">
          {loading ? (
            // Placeholder while sign-in state loads, so the logged-out UI doesn't flash.
            <span className="h-11 w-11 rounded-full bg-page" aria-hidden="true" />
          ) : user ? (
            <>
              <nav aria-label="Main" className="hidden items-center gap-2.5 md:flex lg:mr-1 lg:gap-4 web:hidden">
                <TabletLinks role={role} pathname={pathname} />
              </nav>
              <div className="hidden items-center gap-3 web:flex">
              {isRecruiter &&
                (JOB_LISTING_PAGE.test(pathname)
                  ? RECRUITER_LINKS.slice(0, 2).map((link, i) => <NavLink key={link.to} {...link} active={i === 0} />)
                  : ALL_LINKS_PAGE.test(pathname)
                    ? // All three, Find talent last.
                      [RECRUITER_LINKS[0], RECRUITER_LINKS[2], RECRUITER_LINKS[1]].map((link) => (
                        <NavLink
                          key={link.to}
                          {...link}
                          active={link.to === '/recruiter/talent' && FIND_TALENT_ACTIVE.test(pathname)}
                        />
                      ))
                    : // Two of the three: the page you're on drops out. Elsewhere, the first two.
                    RECRUITER_LINKS.filter((link) => link.to !== pathname)
                      .slice(0, 2)
                      .map((link) => <NavLink key={link.to} {...link} />))}
              </div>
              <div className="hidden items-center gap-3 md:flex">
              <Link
                to="/chat"
                aria-label={unread > 0 ? `Chat, ${unread} unread` : 'Chat'}
                aria-current={onChat ? 'page' : undefined}
                className={brandIcons ? brandIconClass(onChat) : iconLinkClass}
              >
                <MessageCircle size={brandIcons ? 20 : 24} strokeWidth={1.75} />
                <CountBadge count={unread} />
              </Link>
              <Link
                to="/notifications"
                aria-label={unreadNotifications > 0 ? `Notifications, ${unreadNotifications} unread` : 'Notifications'}
                aria-current={onNotifications ? 'page' : undefined}
                className={brandIcons ? brandIconClass(onNotifications) : iconLinkClass}
              >
                <Bell size={brandIcons ? 20 : 24} strokeWidth={1.75} />
                <CountBadge count={unreadNotifications} />
              </Link>
              </div>
              <ProfileMenu />
            </>
          ) : (
            pathname !== '/login' &&
            pathname !== '/auth/callback' && (
              <Link to={loginPath(pathname + search)} className={`${btnPrimary} px-5 py-2 text-sm`}>
                Sign in
              </Link>
            )
          )}
        </div>
      </div>
    </header>
    {user && role && hasTabBar(pathname) && (
      <TabBar role={role} messages={unread} alerts={unreadNotifications} />
    )}
    </>
  )
}
