import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Bell, Check, Clock, MessageCircle, Plus } from 'lucide-react'
import Spinner from '../components/Spinner.jsx'
import BrandAvatar from '../components/brand/BrandAvatar.jsx'
import {
  btnNavy,
  card,
  emptyCard,
  emptyIcon,
  eyebrow,
  outlinePill,
  pageRoot,
  pillRow,
  tabPill,
  textButton,
} from '../components/brand/brandStyles.js'
import { useAuth } from '../lib/auth.jsx'
import { fetchNotifications, markNotificationsRead, subscribeToNotifications } from '../lib/notifications.js'
import { daysAgo, formatClock, formatListTime } from '../lib/chat/display.jsx'
import { messagePath } from '../lib/chat/chatService.js'
import { track } from '../lib/analytics.js'

const GROUPS = [
  { key: null, label: 'All', types: null },
  { key: 'applications', label: 'Applications', types: ['new_application', 'application_status'] },
  { key: 'messages', label: 'Messages', types: ['new_message'] },
  { key: 'listings', label: 'Listings', types: ['job_closing_soon', 'job_expired', 'job_closed'] },
]
const LISTING_TYPES = GROUPS[3].types
// Secondary action: the outline pill with a light border.
const quietPill = outlinePill.replace('border-brand-navy', 'border-brand-border hover:border-brand-navy')

// The card's buttons: a little smaller on phones.
const actionSize = 'max-md:h-11 max-md:px-[18px] max-md:text-[15px] md:h-12 md:px-6'

const BADGE_ICON = {
  new_application: Plus,
  new_message: MessageCircle,
  application_status: Check,
}

// "10:20 today", "Yesterday", "Mon", then "29 Oct" (same as the chat list).
const formatWhen = (iso) => (daysAgo(iso) <= 0 ? `${formatClock(iso)} today` : formatListTime(iso))

// Older application bodies were saved in quotes: “…”.
const stripQuotes = (text = '') => text.trim().replace(/^[“"](.*)[”"]$/s, '$1')

// The buttons for each type: { label, to, state } for primary and secondary.
function actionsFor(item) {
  switch (item.type) {
    case 'new_application':
      return {
        primary: { label: 'View application', to: item.link, state: { source: 'notification' } },
        secondary: item.actor_id ? { label: 'Message', to: messagePath(item.actor_id, item.job_id) } : null,
      }
    case 'new_message':
      return { primary: { label: 'Reply', to: item.conversation_id ? `/chat/${item.conversation_id}` : item.link } }
    case 'job_closing_soon':
      return item.job_id
        ? {
            primary: { label: 'Review applicants', to: `/recruiter/jobs/${item.job_id}/applicants` },
            secondary: { label: 'Edit listing', to: `/recruiter/jobs/${item.job_id}/edit` },
          }
        : { primary: { label: 'Review applicants', to: item.link } }
    case 'job_expired':
      return { primary: { label: 'See closed listings', to: '/recruiter/jobs?tab=closed' } }
    default: // application_status, job_closed
      return { primary: { label: 'View job', to: item.link } }
  }
}

function NotificationAvatar({ item }) {
  const listing = LISTING_TYPES.includes(item.type)
  const Icon = listing ? Clock : (BADGE_ICON[item.type] ?? Bell)
  return (
    <span className="relative shrink-0 self-start" aria-hidden="true">
      {listing ? (
        <BrandAvatar url={item.job_image_url} name={item.job_title ?? ''} id={item.job_id ?? item.id} size={52} />
      ) : (
        <BrandAvatar url={item.actor_avatar_url} name={item.actor_name ?? ''} id={item.actor_id ?? item.id} size={52} />
      )}
      <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-brand-navy text-white ring-[1.5px] ring-white">
        <Icon size={14} strokeWidth={2.5} />
      </span>
    </span>
  )
}

function NotificationCard({ item, onAction }) {
  const unread = !item.read_at
  const { primary, secondary } = actionsFor(item)
  const body = item.body ? stripQuotes(item.body) : ''
  return (
    <li className={`${card} relative p-4 md:p-6 web:p-7`}>
      {unread && (
        <span className="absolute left-2 top-2 h-2 w-2 md:left-3.5 md:top-3.5 rounded-full bg-brand-orange">
          <span className="sr-only">Unread</span>
        </span>
      )}
      <div className="flex gap-3 md:gap-4">
        <NotificationAvatar item={item} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3 md:gap-4">
            <h3 className={`min-w-0 break-words text-base leading-snug md:text-[18px] web:text-[20px] web:leading-7 ${unread ? 'font-extrabold' : 'font-medium'}`}>
              {item.title}
            </h3>
            <p className="shrink-0 whitespace-nowrap text-[13px] font-medium leading-snug text-brand-slate max-md:pt-0.5 md:text-[15px] web:text-[16px] web:leading-6">
              <span className="md:hidden">{formatListTime(item.created_at)}</span>
              <span className="max-md:hidden">{formatWhen(item.created_at)}</span>
            </p>
          </div>
          {body && (
            <p className="mt-1.5 break-words text-[15px] font-medium leading-normal text-brand-slate md:mt-2.5 md:border-l-2 md:border-brand-border md:pl-4 md:text-[16px] web:text-[18px] web:leading-7">
              {body}
            </p>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2 md:mt-[18px] md:gap-3">
            {primary?.to && (
              <Link to={primary.to} state={primary.state} onClick={() => onAction(item, 'primary')} className={`${btnNavy} ${actionSize}`}>
                {primary.label}
              </Link>
            )}
            {secondary?.to && (
              <Link
                to={secondary.to}
                onClick={() => onAction(item, 'secondary')}
                className={`${quietPill} ${actionSize}`}
              >
                {secondary.label}
              </Link>
            )}
            {unread && (
              <button type="button" onClick={() => onAction(item, 'mark_read')} className={`${textButton} h-11 px-1 text-[15px] md:ml-1 md:h-auto md:px-0 md:text-base`}>
                Mark as read
              </button>
            )}
          </div>
        </div>
      </div>
    </li>
  )
}

// TODAY / THIS WEEK (the 6 days before today) / EARLIER; empty sections are left out.
function sectionsOf(items) {
  const sections = [
    { label: 'Today', items: [] },
    { label: 'This week', items: [] },
    { label: 'Earlier', items: [] },
  ]
  for (const item of items) {
    const days = daysAgo(item.created_at)
    sections[days <= 0 ? 0 : days <= 6 ? 1 : 2].items.push(item)
  }
  return sections.filter((s) => s.items.length > 0)
}

// /notifications (both roles): newest first, grouped by day, filterable by kind (?type=), live.
export default function Notifications() {
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const [items, setItems] = useState(null)
  const [error, setError] = useState(false)
  const group = GROUPS.find((g) => g.key === params.get('type')) ?? GROUPS[0]

  useEffect(() => {
    let active = true
    const refresh = () =>
      fetchNotifications()
        .then((rows) => {
          if (!active) return
          setItems(rows ?? [])
          setError(false)
        })
        .catch(() => active && setError(true))
    refresh()
    const unsubscribe = subscribeToNotifications(user.id, refresh)
    return () => {
      active = false
      unsubscribe()
    }
  }, [user.id])

  const unreadIn = (types) => (items ?? []).filter((i) => !i.read_at && (!types || types.includes(i.type))).length
  const unreadTotal = unreadIn(null)

  const markLocally = (ids) =>
    setItems((list) =>
      list.map((item) => (!item.read_at && (!ids || ids.includes(item.id)) ? { ...item, read_at: new Date().toISOString() } : item)),
    )

  function markAllRead() {
    markLocally(null)
    markNotificationsRead().catch(() => {})
  }

  function onAction(item, action) {
    track('notification_clicked', { type: item.type, action })
    if (item.read_at) return
    markLocally([item.id])
    markNotificationsRead([item.id]).catch(() => {})
  }

  function pickGroup(key) {
    const next = new URLSearchParams(params)
    if (key) next.set('type', key)
    else next.delete('type')
    setParams(next, { replace: true })
  }

  const shown = (items ?? []).filter((i) => !group.types || group.types.includes(i.type))

  let content
  if (error && !items) {
    content = (
      <p className="mt-12 text-center text-[17px] font-medium text-brand-slate">
        Couldn't load notifications. Please refresh to try again.
      </p>
    )
  } else if (!items) {
    content = (
      <div className="mt-12">
        <Spinner label="Loading notifications" />
      </div>
    )
  } else if (items.length === 0) {
    content = (
      <div className={`${emptyCard} mt-8`}>
        <span className={emptyIcon}>
          <Bell size={26} aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-[22px] font-extrabold leading-tight">No notifications yet</h2>
        <p className="mx-auto mt-2 max-w-[460px] text-base font-medium leading-relaxed text-brand-slate">
          We'll let you know when someone applies or messages you.
        </p>
      </div>
    )
  } else if (shown.length === 0) {
    content = <p className="mt-12 text-center text-base font-medium text-brand-slate">Nothing here yet.</p>
  } else {
    content = sectionsOf(shown).map((section) => (
      <section key={section.label} className="mt-5 md:mt-8">
        <h2 className={`${eyebrow} mb-2.5 md:mb-4 text-brand-slate`}>{section.label}</h2>
        <ul className="flex flex-col gap-3">
          {section.items.map((item) => (
            <NotificationCard key={item.id} item={item} onAction={onAction} />
          ))}
        </ul>
      </section>
    ))
  }

  return (
    <div className={pageRoot}>
      <div className="mx-auto w-full max-w-[816px] px-4 pb-8 pt-5 md:px-6 md:pb-20 md:pt-10 web:pt-12">
        <div className="flex items-end justify-between gap-x-3 md:gap-x-6">
          <div className="min-w-0">
            <h1 className="text-[26px] font-extrabold leading-[1.1] tracking-[-0.03em] md:text-[36px] web:text-[56px]">Notifications</h1>
            {items && (
              <p className="mt-1 text-[15px] font-medium leading-snug text-brand-slate md:mt-2 md:text-[17px] web:text-[19px]">
                {unreadTotal > 0 ? `${unreadTotal} new since you last checked` : "You're all caught up"}
              </p>
            )}
          </div>
          {unreadTotal > 0 && (
            <button type="button" onClick={markAllRead} className={`${outlinePill} max-md:-mb-2.5 max-md:border-0 max-md:px-0 max-md:text-[15px] max-md:text-brand-rust max-md:hover:bg-transparent max-md:hover:text-brand-rust max-md:hover:underline`}>
              Mark all as read
            </button>
          )}
        </div>

        <div role="tablist" aria-label="Show" className={`${pillRow} mt-3 md:mt-7`}>
          {GROUPS.map((g) => {
            const n = unreadIn(g.types)
            const active = g.key === group.key
            return (
              <button
                key={g.label}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => pickGroup(g.key)}
                className={`${tabPill(active)} web:!h-12 web:!px-5 web:!text-[19px]`}
              >
                {g.label}
                {n > 0 ? ` · ${n}` : ''}
              </button>
            )
          })}
        </div>

        {content}
      </div>
    </div>
  )
}
