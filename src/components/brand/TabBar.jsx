import { Link, useLocation } from 'react-router-dom'
import { Bell, BriefcaseBusiness, MessageCircle, Plus, Search, UserRound, Users } from 'lucide-react'
import { focusRing } from './brandStyles.js'

const RECRUITER_TABS = [
  { to: '/recruiter/jobs', label: 'Jobs', Icon: BriefcaseBusiness, active: /^\/recruiter\/jobs(\/[^/]+\/applicants)?$/ },
  { to: '/recruiter/talent', label: 'Talent', Icon: Users, active: /^\/recruiter\/talent$/ },
  { to: '/recruiter/jobs/new', label: 'Post', Icon: Plus, post: true },
  { to: '/chat', label: 'Messages', Icon: MessageCircle, active: /^\/chat$/, count: 'messages' },
  { to: '/notifications', label: 'Alerts', Icon: Bell, active: /^\/notifications$/, count: 'alerts' },
]
const APPLICANT_TABS = [
  { to: '/find', label: 'Find work', Icon: Search, active: /^\/(find|recruiters\/[^/]+)$/ },
  { to: '/chat', label: 'Messages', Icon: MessageCircle, active: /^\/chat$/, count: 'messages' },
  { to: '/notifications', label: 'Alerts', Icon: Bell, active: /^\/notifications$/, count: 'alerts' },
  { to: '/profile', label: 'Profile', Icon: UserRound, active: /^\/profile$/ },
]

// Pages with their own bar at the bottom of the phone screen (Apply, Publish, Save, the message box).
const NO_TAB_BAR =
  /^\/(jobs\/|chat\/|welcome$|auth\/|login$|recruiter\/(onboarding$|profile$|candidates\/|jobs\/new$|jobs\/[^/]+\/edit$))/
export const hasTabBar = (pathname) => pathname !== '/' && !NO_TAB_BAR.test(pathname)

// The phone navigation at the bottom of the screen, with a label under every icon.
export default function TabBar({ role, messages, alerts }) {
  const { pathname } = useLocation()
  const counts = { messages, alerts }
  const tabs = role === 'recruiter' ? RECRUITER_TABS : APPLICANT_TABS
  return (
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 flex h-[var(--tab-bar)] border-t border-brand-border bg-white pb-[env(safe-area-inset-bottom,0px)] font-brand md:hidden"
      >
        {tabs.map(({ to, label, Icon, active, post, count }) => {
          const current = active?.test(pathname) ?? false
          const unread = count ? counts[count] : 0
          return (
            <Link
              key={to}
              to={to}
              aria-current={current ? 'page' : undefined}
              aria-label={unread > 0 ? `${label}, ${unread} unread` : label}
              className={`relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] leading-none ${focusRing} ${
                current ? 'font-extrabold text-brand-navy' : 'font-bold text-brand-slate'
              }`}
            >
              {current && <span aria-hidden="true" className="absolute top-0 h-[3px] w-8 rounded-full bg-brand-orange" />}
              <span
                className={`relative flex h-6 items-center justify-center ${post ? 'w-10 rounded-full bg-brand-orange text-brand-navy' : ''}`}
              >
                <Icon size={post ? 20 : 22} strokeWidth={current || post ? 2.25 : 1.75} aria-hidden="true" />
                {unread > 0 && (
                  <span className="absolute -right-2.5 -top-1.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-brand-peach px-1 text-[10px] font-extrabold leading-none text-brand-navy ring-2 ring-white">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </span>
              {label}
            </Link>
          )
        })}
      </nav>
  )
}
