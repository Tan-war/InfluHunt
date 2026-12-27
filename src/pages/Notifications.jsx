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
    <span className="relative shrink-0" aria-hidden="true">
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
    <li className={`${card} relative p-5 sm:p-7`}>
      {unread && (
        <span className="absolute left-3.5 top-3.5 h-2 w-2 rounded-full bg-brand-orange">
          <span className="sr-only">Unread</span>
        </span>
      )}
      <div className="flex gap-4">
        <NotificationAvatar item={item} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
            <h3 className={`min-w-0 break-words text-lg leading-snug sm:text-xl ${unread ? 'font-extrabold' : 'font-medium'}`}>
              {item.title}
            </h3>
            <p className="shrink-0 whitespace-nowrap text-[15px] font-medium leading-snug text-brand-slate sm:text-base">
              {formatWhen(item.created_at)}
            </p>
          </div>
          {body && (
            <p className="mt-2.5 break-words border-l-2 border-brand-border pl-4 text-base font-medium leading-normal text-brand-slate sm:text-lg">
              {body}
            </p>
          )}
          <div className="mt-[18px] flex flex-wrap items-center gap-3">
            {primary?.to && (
              <Link to={primary.to} state={primary.state} onClick={() => onAction(item, 'primary')} className={btnNavy}>
                {primary.label}
              </Link>
            )}
            {secondary?.to && (
              <Link
                to={secondary.to}
                onClick={() => onAction(item, 'secondary')}
                className={`${quietPill} h-12 px-6`}
              >
                {secondary.label}
              </Link>
            )}
            {unread && (
              <button type="button" onClick={() => onAction(item, 'mark_read')} className={`${textButton} ml-1 text-base`}>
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
      <section key={section.label} className="mt-8">
        <h2 className={`${eyebrow} mb-4 text-brand-slate`}>{section.label}</h2>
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
      <div className="mx-auto w-full max-w-[816px] px-6 pb-20 pt-12">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div className="min-w-0">
            <h1 className="text-[38px] font-extrabold leading-[1.1] tracking-[-0.03em] sm:text-[56px]">Notifications</h1>
            {items && (
              <p className="mt-2 text-[17px] font-medium leading-snug text-brand-slate sm:text-[19px]">
                {unreadTotal > 0 ? `${unreadTotal} new since you last checked` : "You're all caught up"}
              </p>
            )}
          </div>
          {unreadTotal > 0 && (
            <button type="button" onClick={markAllRead} className={outlinePill}>
              Mark all as read
            </button>
          )}
        </div>

        <div role="tablist" aria-label="Show" className="mt-7 flex flex-wrap gap-2">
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
                className={`${tabPill(active)} h-12 px-5 text-[17px] sm:text-[19px]`}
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
