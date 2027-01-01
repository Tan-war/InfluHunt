import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Search } from 'lucide-react'
import Spinner from '../Spinner.jsx'
import BrandAvatar from '../brand/BrandAvatar.jsx'
import { brandInput } from '../brand/brandForm.jsx'
import { focusRing, outlinePill, tabPill } from '../brand/brandStyles.js'
import { listConversations, subscribeToInbox } from '../../lib/chat/chatService.js'
import { chatPartner, formatListTime } from '../../lib/chat/display.jsx'
import { useAuth } from '../../lib/auth.jsx'
import { track } from '../../lib/analytics.js'

const emptyLine = 'px-4 py-10 text-center text-base font-medium leading-normal text-brand-slate'

// All chats, newest first, with a search box (name and job title, on the loaded list) and
// All / Unread filters (?filter=unread). Works for both roles: each row shows the other person.
export default function ChatList({ activeId }) {
  const { role } = useAuth()
  const [params, setParams] = useSearchParams()
  const unreadOnly = params.get('filter') === 'unread'
  const [conversations, setConversations] = useState(null)
  const [error, setError] = useState(false)
  const [query, setQuery] = useState('')

  const viewedRef = useRef(false)
  useEffect(() => {
    if (viewedRef.current) return
    viewedRef.current = true
    track('chat_list_viewed')
  }, [])

  useEffect(() => {
    let active = true
    const refresh = async () => {
      try {
        const list = await listConversations()
        if (active) {
          setConversations(list)
          setError(false)
        }
      } catch {
        if (active) setError(true)
      }
    }
    refresh()
    const unsubscribe = subscribeToInbox(refresh)
    return () => {
      active = false
      unsubscribe()
    }
  }, [])

  function setFilter(unread) {
    const next = new URLSearchParams(params)
    if (unread) next.set('filter', 'unread')
    else next.delete('filter')
    setParams(next, { replace: true })
  }

  const unreadCount = (conversations ?? []).filter((c) => c.unread_count > 0).length
  const needle = query.trim().toLowerCase()
  const shown = (conversations ?? []).filter(
    (c) =>
      (!unreadOnly || c.unread_count > 0) &&
      (!needle || [c.other_name, c.job_title].some((text) => (text ?? '').toLowerCase().includes(needle))),
  )
  const keep = unreadOnly ? '?filter=unread' : ''

  let body
  if (error) body = <p className={emptyLine}>Couldn't load your chats. Please try again.</p>
  else if (!conversations) body = <Spinner label="Loading chats" />
  else if (conversations.length === 0) {
    body = (
      <div className="px-4 py-10 text-center">
        <p className="text-base font-bold">No messages yet.</p>
        {role === 'recruiter' && (
          <>
            <p className="mt-2 text-[15px] font-medium leading-normal text-brand-slate">
              Message a creator from Find talent or View applicants.
            </p>
            <Link to="/recruiter/talent" className={`${outlinePill} mt-5`}>
              Find talent
            </Link>
          </>
        )}
      </div>
    )
  } else if (shown.length === 0) {
    body = <p className={emptyLine}>{needle ? `No chats match "${query.trim()}".` : "You're all caught up."}</p>
  } else {
    body = (
      <ul className="flex flex-col max-md:divide-y max-md:divide-brand-border md:gap-1">
        {shown.map((c) => {
          const unread = c.unread_count > 0
          const partner = chatPartner(c)
          const open = c.id === activeId
          const mine = c.last_message_sender_role && c.last_message_sender_role === c.my_side
          return (
            <li key={c.id}>
              <Link
                to={`/chat/${c.id}${keep}`}
                aria-current={open ? 'page' : undefined}
                className={`-mx-3 flex items-center gap-3 border-l-[3px] px-3 py-3.5 md:rounded-2xl transition-colors duration-200 ease-in-out ${focusRing} ${
                  open ? 'border-brand-orange bg-brand-lilac' : 'border-transparent hover:bg-brand-bg'
                }`}
              >
                <BrandAvatar url={partner.avatarUrl} name={partner.name} id={c.other_id} size={52} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 truncate text-[17px] font-extrabold leading-snug md:text-[18px]">{partner.name}</span>
                    <span className="shrink-0 whitespace-nowrap text-sm font-medium text-brand-slate">
                      {formatListTime(c.last_message_at)}
                    </span>
                  </span>
                  {partner.subtitle && (
                    <span className="block truncate text-[15px] font-medium leading-snug text-brand-slate">{partner.subtitle}</span>
                  )}
                  <span className="mt-0.5 flex items-center gap-2">
                    <span
                      className={`min-w-0 flex-1 truncate text-[15px] leading-snug ${
                        unread ? 'font-extrabold text-brand-navy' : 'font-medium text-brand-slate'
                      }`}
                    >
                      {mine && 'You: '}
                      {c.last_message_preview}
                    </span>
                    {unread && (
                      <span className="flex h-[22px] min-w-[22px] shrink-0 items-center justify-center rounded-full bg-brand-orange px-1.5 text-xs font-extrabold leading-none text-white">
                        {c.unread_count > 9 ? '9+' : c.unread_count}
                        <span className="sr-only"> unread</span>
                      </span>
                    )}
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <div className="pt-3.5 md:px-5 md:pb-5 md:pt-6">
      <label className="relative block">
        <span className="sr-only">Search people or jobs</span>
        <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-brand-slate" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search people or jobs"
          className={`${brandInput(false)} pl-11 md:max-web:pl-10 md:max-web:pr-2 md:max-web:text-[15px]`}
        />
      </label>
      <div role="tablist" aria-label="Show" className="mt-3 flex flex-wrap gap-2 md:mt-4">
        <button type="button" role="tab" aria-selected={!unreadOnly} onClick={() => setFilter(false)} className={tabPill(!unreadOnly)}>
          All
        </button>
        <button type="button" role="tab" aria-selected={unreadOnly} onClick={() => setFilter(true)} className={tabPill(unreadOnly)}>
          Unread{unreadCount > 0 ? ` · ${unreadCount}` : ''}
        </button>
      </div>
      <div className="mt-3.5 border-t border-brand-border max-md:-mx-4 md:mb-3 md:mt-4" />
      {body}
    </div>
  )
}
