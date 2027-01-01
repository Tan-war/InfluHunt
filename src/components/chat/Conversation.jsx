import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import Spinner from '../Spinner.jsx'
import BrandAvatar from '../brand/BrandAvatar.jsx'
import { chip, focusRing, outlinePill, statusChip } from '../brand/brandStyles.js'
import MessageInput from './MessageInput.jsx'
import {
  findConversationWith,
  getConversation,
  getMessages,
  markRead,
  sendMessage,
  startConversation,
  subscribeToMessages,
} from '../../lib/chat/chatService.js'
import {
  chatPartner,
  formatClock,
  formatDayLabel,
  renderMessageText,
  sameDay,
  startedNote,
} from '../../lib/chat/display.jsx'
import { hasEmoji } from '../../lib/chat/rules.js'
import { fetchCandidate } from '../../lib/applications.js'
import { firstName, formatCreatorType } from '../../lib/candidates.js'
import { fetchJob } from '../../lib/jobs.js'
import { useAuth } from '../../lib/auth.jsx'
import { track } from '../../lib/analytics.js'

const PAGE_SIZE = 50
const NEAR_BOTTOM_PX = 120

// Size and position of the visible part of the screen. On phones the keyboard shrinks
// it, so the full-screen chat follows it and the input bar stays above the keyboard.
function useVisualViewport(enabled) {
  const [box, setBox] = useState(null)
  useEffect(() => {
    const vv = window.visualViewport
    if (!enabled || !vv) return
    const update = () => setBox({ top: vv.offsetTop, height: vv.height })
    update()
    vv.addEventListener('resize', update)
    vv.addEventListener('scroll', update)
    return () => {
      vv.removeEventListener('resize', update)
      vv.removeEventListener('scroll', update)
    }
  }, [enabled])
  return box
}

// Merge messages by id, oldest first (local "sending"/"failed" ones keep their place at the end).
function mergeMessages(list, incoming) {
  const ids = new Set(list.map((m) => m.id))
  const fresh = incoming.filter((m) => !ids.has(m.id))
  if (fresh.length === 0) return list
  const saved = [...list.filter((m) => !m.local), ...fresh].sort((a, b) => a.created_at.localeCompare(b.created_at))
  return [...saved, ...list.filter((m) => m.local)]
}

const GROUP_MS = 5 * 60 * 1000
// Same person, within 5 minutes, same day: shown as one group (avatar and time on the last only).
const sameGroup = (a, b) =>
  a && b && a.sender_role === b.sender_role && sameDay(a.created_at, b.created_at) &&
  Math.abs(new Date(b.created_at) - new Date(a.created_at)) <= GROUP_MS

// mine: right, navy. Theirs: left, white, with their avatar by the last bubble of a group.
// last: the last bubble of its group (shows the time, and their avatar).
function Bubble({ message, mine, last = true, partner, onRetry }) {
  const failed = message.local === 'failed'
  const showMeta = last || message.local
  return (
    <div className={`flex items-end gap-2.5 ${mine ? 'justify-end' : 'justify-start'}`}>
      {/* Not on phones: one person per chat, and their photo is at the top. */}
      {!mine && (
        <span className="mb-6 w-8 shrink-0 max-md:hidden">
          {last && partner && <BrandAvatar url={partner.avatarUrl} name={partner.name} id={partner.id} size={32} />}
        </span>
      )}
      <div className={`flex min-w-0 max-w-[82%] md:max-w-[75%] flex-col ${mine ? 'items-end' : 'items-start'}`}>
        <div
          className={`max-w-full whitespace-pre-wrap break-words rounded-[22px] px-4 py-3 text-base font-medium leading-[1.5] [overflow-wrap:anywhere] md:px-[18px] web:px-[22px] web:py-3.5 web:text-lg ${
            mine
              ? 'rounded-br-md bg-brand-navy text-white [&_a]:text-white [&_a]:underline'
              : 'rounded-bl-md border border-brand-border bg-white text-brand-navy'
          } ${message.local === 'sending' ? 'opacity-60' : ''}`}
        >
          {renderMessageText(message.body)}
        </div>
        {failed ? (
          <button type="button" onClick={() => onRetry(message)} className={`mt-1.5 rounded text-[13px] font-bold text-red-600 ${focusRing}`}>
            Not sent. Tap to retry.
          </button>
        ) : (
          showMeta && (
            <span className="mt-1.5 text-[13px] font-medium leading-normal text-brand-slate">
              {message.local === 'sending' ? 'Sending…' : formatClock(message.created_at)}
            </span>
          )
        )}
      </div>
    </div>
  )
}

function DayPill({ iso }) {
  return (
    <p className="mb-1 mt-6 flex justify-center">
      <span className="inline-flex h-7 items-center whitespace-nowrap rounded-full border border-brand-border bg-white px-3.5 text-[13px] web:h-[34px] web:px-4 web:text-[15px] font-bold text-brand-navy">
        {formatDayLabel(iso)}
      </span>
    </p>
  )
}

const SAFETY_NOTE = 'Keep chats on InfluHunt. Never share passwords, OTPs or payment details here.'
function SafetyNote() {
  return (
    <p className="mx-auto max-w-[650px] rounded-[14px] bg-brand-border/60 px-4 py-2.5 text-center text-[13px] md:px-5 md:py-3 web:text-[15px] font-medium leading-normal text-brand-slate">
      {SAFETY_NOTE}
    </p>
  )
}

// Recruiters' quick replies ("Thanks for applying!" only when the chat came from an application).
const quickRepliesFor = (hasApplication) => [
  ...(hasApplication ? ['Thanks for applying!'] : []),
  'Can you share a sample?',
  'Free for a quick call?',
]

// The chat's frame: full screen on phones (following the keyboard), or filling its column.
function Shell({ fullScreen, viewport, children }) {
  const style = fullScreen ? { top: viewport?.top ?? 0, height: viewport?.height ?? '100dvh' } : undefined
  const className = fullScreen
    ? 'fixed inset-x-0 z-40 flex flex-col bg-white font-brand text-brand-navy'
    : 'flex h-full flex-col bg-white'
  return (
    <div className={className} style={style}>
      {children}
    </div>
  )
}

function Unavailable() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
      <p className="text-xl font-extrabold">This chat isn't available.</p>
      <Link to="/chat" className={`${outlinePill} mt-5`}>
        Back to Messages
      </Link>
    </div>
  )
}

// The other person: photo, name, then creator type (or brand) · the job chip · the status chip,
// and View profile (recruiters) or View page (applicants).
// info: { side, otherId, name, avatarUrl, roles, roleOther, brand, jobTitle, applicationId, status }
function Header({ info }) {
  const isRecruiter = info.side === 'recruiter'
  const context = isRecruiter ? formatCreatorType(info.roles ?? [], info.roleOther ?? '') : info.brand
  const jobChip = info.jobTitle ? `${info.applicationId && isRecruiter ? 'Applied to' : 'About'} ${info.jobTitle}` : ''
  const status = isRecruiter && info.applicationId && info.status ? statusChip(info.status) : null
  const profilePath = isRecruiter
    ? `/recruiter/candidates/${info.otherId}${info.applicationId ? `?application=${info.applicationId}` : ''}`
    : `/recruiters/${info.otherId}`
  const profileLabel = isRecruiter ? 'View profile' : 'View page'
  return (
    <header className="flex shrink-0 items-center gap-3 border-b border-brand-border px-2 py-2 max-md:gap-1 md:gap-4 md:px-5 md:py-4 web:px-8 web:py-5">
      <Link
        to="/chat"
        aria-label="Back to messages"
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-brand-navy transition-colors duration-200 ease-in-out hover:bg-brand-lilac md:hidden ${focusRing}`}
      >
        <ArrowLeft size={22} />
      </Link>
      <BrandAvatar url={info.avatarUrl} name={info.name} id={info.otherId} size={64} className="hidden max-web:!h-12 max-web:!w-12 md:flex" />
      {/* Phones: one short line under the name, the status on the right, and a tap opens the profile. */}
      <Link
        to={profilePath}
        state={isRecruiter ? { source: 'chat' } : undefined}
        aria-label={`${info.name}, ${profileLabel.toLowerCase()}`}
        className={`flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg md:hidden ${focusRing}`}
      >
        <BrandAvatar url={info.avatarUrl} name={info.name} id={info.otherId} size={40} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-extrabold leading-tight">{info.name}</span>
          {(jobChip || context) && (
            <span className="block truncate text-[13px] font-medium leading-snug text-brand-slate">{jobChip || context}</span>
          )}
        </span>
        {status && <span className={status.className}>{status.label}</span>}
        <ChevronRight size={18} className="shrink-0 text-brand-slate" aria-hidden="true" />
      </Link>
      <div className="hidden min-w-0 flex-1 md:block">
        <p className="truncate text-[22px] font-extrabold leading-tight web:text-[26px]">{info.name}</p>
        <div className="mt-1 flex min-w-0 items-center web:flex-wrap gap-x-2 gap-y-1.5">
          {context && (
            <span className="max-web:hidden min-w-0 truncate text-[15px] font-medium leading-snug text-brand-slate web:text-[17px]">{context}</span>
          )}
          {context && (jobChip || status) && <span aria-hidden="true" className="text-brand-slate max-web:hidden">·</span>}
          {jobChip && (
            <span className={`${chip} min-w-0 max-w-full bg-brand-bg font-bold text-brand-navy`}>
              <span className="truncate">{jobChip}</span>
            </span>
          )}
          {status && <span className={status.className}>{status.label}</span>}
        </div>
      </div>
      <Link
        to={profilePath}
        state={isRecruiter ? { source: 'chat' } : undefined}
        className={`${outlinePill} max-web:px-4 max-web:text-[15px] max-md:hidden`}
      >
        {profileLabel}
      </Link>
    </header>
  )
}

// One chat, for either side. fullScreen: phones, where it covers the page.
export default function Conversation({ conversationId, fullScreen = false }) {
  const [conversation, setConversation] = useState(undefined) // undefined: loading; null: unavailable
  const [messages, setMessages] = useState([])
  const [hasMore, setHasMore] = useState(false)
  const [loadingOlder, setLoadingOlder] = useState(false)
  const [showNewPill, setShowNewPill] = useState(false)
  const scrollRef = useRef(null)
  const nearBottomRef = useRef(true)
  const scrollIntentRef = useRef(null) // 'bottom' | { height, top } (keep place after loading older)
  const lastSentAtRef = useRef(0)
  const loadingOlderRef = useRef(false)
  const viewport = useVisualViewport(fullScreen)

  const scrollToBottom = useCallback((smooth = false) => {
    const el = scrollRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' })
  }, [])

  // Load the chat and its latest messages.
  useEffect(() => {
    let active = true
    async function load() {
      try {
        const found = await getConversation(conversationId)
        if (!active) return
        if (!found) {
          setConversation(null)
          return
        }
        const page = await getMessages(conversationId, { limit: PAGE_SIZE })
        if (!active) return
        scrollIntentRef.current = 'bottom'
        setConversation(found)
        setMessages(page.messages)
        setHasMore(page.hasMore)
        track('chat_opened', { conversation_id: conversationId })
        markRead(conversationId)
      } catch {
        if (active) setConversation(null)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [conversationId])

  // New messages (a reply, or something sent from another tab).
  useEffect(() => {
    if (!conversation) return
    const mySide = conversation.my_side
    return subscribeToMessages(conversationId, (message) => {
      const mine = message.sender_role === mySide
      if (nearBottomRef.current || mine) scrollIntentRef.current = 'bottom'
      else setShowNewPill(true)
      setMessages((list) => {
        // My own message can arrive here before the send call returns: swap out its "Sending…" copy.
        const pending = mine ? list.find((m) => m.local === 'sending' && m.body === message.body) : null
        return mergeMessages(pending ? list.filter((m) => m !== pending) : list, [message])
      })
      if (!mine) markRead(conversationId) // it's open, so it's read
    })
  }, [conversation, conversationId])

  // Apply the scroll we wanted once new messages are on screen.
  useLayoutEffect(() => {
    const el = scrollRef.current
    const intent = scrollIntentRef.current
    if (!el || !intent) return
    if (intent === 'bottom') el.scrollTop = el.scrollHeight
    else el.scrollTop = el.scrollHeight - intent.height + intent.top
    scrollIntentRef.current = null
  }, [messages])

  // Keyboard opening (screen shrinking): stay pinned to the newest message.
  useLayoutEffect(() => {
    if (nearBottomRef.current) scrollToBottom()
  }, [viewport?.height, scrollToBottom])

  async function loadOlder() {
    const oldest = messages.find((m) => !m.local)
    if (!oldest || loadingOlderRef.current) return
    loadingOlderRef.current = true
    setLoadingOlder(true)
    try {
      const page = await getMessages(conversationId, { before: oldest.created_at, limit: PAGE_SIZE })
      const el = scrollRef.current
      scrollIntentRef.current = { height: el.scrollHeight, top: el.scrollTop }
      setMessages((list) => mergeMessages(list, page.messages))
      setHasMore(page.hasMore)
    } finally {
      loadingOlderRef.current = false
      setLoadingOlder(false)
    }
  }

  function onScroll() {
    const el = scrollRef.current
    nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX
    if (nearBottomRef.current) setShowNewPill(false)
    if (el.scrollTop < 60 && hasMore) loadOlder()
  }

  async function deliver(localMessage) {
    try {
      const saved = await sendMessage(conversationId, localMessage.body)
      setMessages((list) => mergeMessages(list.filter((m) => m.id !== localMessage.id), [saved]))
      track('message_sent', { length: saved.body.length, has_emoji: hasEmoji(saved.body) })
    } catch (error) {
      setMessages((list) => list.map((m) => (m.id === localMessage.id ? { ...m, local: 'failed' } : m)))
      track('message_failed', { reason: error?.message ?? 'unknown' })
    }
  }

  // Shows the message straight away ("Sending…"), then swaps in the saved one.
  function handleSend(text) {
    // About one message a second; extra taps are ignored. (A server-side limit comes later.)
    if (Date.now() - lastSentAtRef.current < 1000) return false
    lastSentAtRef.current = Date.now()
    const localMessage = {
      id: `local-${crypto.randomUUID()}`,
      conversation_id: conversationId,
      sender_role: conversation.my_side,
      body: text,
      created_at: new Date().toISOString(),
      local: 'sending',
    }
    scrollIntentRef.current = 'bottom'
    setMessages((list) => [...list, localMessage])
    deliver(localMessage)
    return true
  }

  function retry(message) {
    setMessages((list) => list.map((m) => (m.id === message.id ? { ...m, local: 'sending' } : m)))
    deliver(message)
  }

  if (conversation === undefined) {
    return (
      <Shell fullScreen={fullScreen} viewport={viewport}>
        <Spinner label="Loading chat" />
      </Shell>
    )
  }

  if (conversation === null) {
    return (
      <Shell fullScreen={fullScreen} viewport={viewport}>
        <Unavailable />
      </Shell>
    )
  }

  const isRecruiter = conversation.my_side === 'recruiter'
  // The database also refuses it; this just makes sure there's never a box to type in.
  const canReply = isRecruiter || conversation.recruiter_has_written
  const partner = chatPartner(conversation)
  const partnerForBubble = { ...partner, id: conversation.other_id }

  return (
    <Shell fullScreen={fullScreen} viewport={viewport}>
      <Header
        info={{
          side: conversation.my_side,
          otherId: conversation.other_id,
          name: partner.name,
          avatarUrl: partner.avatarUrl,
          roles: conversation.other_roles,
          roleOther: conversation.other_role_other,
          brand: conversation.recruiter_brand_name,
          jobTitle: conversation.job_title,
          applicationId: conversation.application_id,
          status: conversation.application_status,
        }}
      />

      <div className="relative min-h-0 flex-1 bg-brand-bg">
        <div ref={scrollRef} onScroll={onScroll} className="h-full overflow-y-auto overscroll-contain px-4 py-4 md:p-5 web:p-8">
          <SafetyNote />
          {loadingOlder && <p className="pt-4 text-center text-[13px] font-medium text-brand-slate">Loading earlier messages…</p>}
          {!isRecruiter && !hasMore && (
            <p className="mx-auto max-w-xs pt-4 text-center text-sm font-medium text-brand-slate">{startedNote(conversation)}</p>
          )}
          <ol className="mt-2">
            {messages.map((message, i) => {
              const prev = messages[i - 1]
              const next = messages[i + 1]
              const showDay = i === 0 || !sameDay(prev.created_at, message.created_at)
              const grouped = !showDay && sameGroup(prev, message)
              return (
                <li key={message.id} className={grouped ? 'mt-1.5' : 'mt-5'}>
                  {showDay && <DayPill iso={message.created_at} />}
                  <Bubble
                    message={message}
                    mine={message.sender_role === conversation.my_side}
                    last={!sameGroup(message, next)}
                    partner={partnerForBubble}
                    onRetry={retry}
                  />
                </li>
              )
            })}
          </ol>
        </div>
        {showNewPill && (
          <button
            type="button"
            onClick={() => {
              setShowNewPill(false)
              scrollToBottom(true)
            }}
            className={`absolute bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-brand-navy px-4 py-2 text-sm font-bold text-white shadow-lg ${focusRing}`}
          >
            New message ↓
          </button>
        )}
      </div>

      {canReply ? (
        <MessageInput
          onSend={handleSend}
          placeholder={`Message ${firstName(partner.name)}…`}
          quickReplies={isRecruiter ? quickRepliesFor(Boolean(conversation.application_id)) : []}
        />
      ) : (
        <p className="shrink-0 border-t border-brand-border bg-white px-4 py-4 text-center text-[15px] font-medium text-brand-slate">
          You can reply once the creator messages you.
        </p>
      )}
    </Shell>
  )
}

// A recruiter's first message to an applicant (/chat/new?to=<applicant>&job=<job>). Opens the
// existing chat instead if there is one. The chat is only created when the first message is sent.
export function NewConversation({ applicantId, jobId, fullScreen = false }) {
  const navigate = useNavigate()
  const { user, role } = useAuth()
  const [draft, setDraft] = useState(undefined) // undefined: loading; null: unavailable; { candidate, job }
  const [pending, setPending] = useState(null) // the first message while it's being sent
  const viewport = useVisualViewport(fullScreen)

  useEffect(() => {
    let active = true
    async function load() {
      try {
        if (role !== 'recruiter') return active && setDraft(null)
        const existing = await findConversationWith(applicantId)
        if (!active) return
        if (existing) return navigate(`/chat/${existing.id}`, { replace: true })
        const candidate = await fetchCandidate(applicantId)
        const job = candidate && jobId ? await fetchJob(jobId) : null
        if (active) setDraft(candidate ? { candidate, job: job?.recruiter_id === user.id ? job : null } : null)
      } catch {
        if (active) setDraft(null)
      }
    }
    load()
    return () => {
      active = false
    }
  }, [applicantId, jobId, role, user.id, navigate])

  async function deliver(text) {
    setPending({ id: 'local-first', body: text, created_at: new Date().toISOString(), local: 'sending' })
    try {
      const id = await startConversation(applicantId, text, draft.job?.id ?? null)
      track('chat_started_by_recruiter', { has_job: Boolean(draft.job) })
      track('message_sent', { length: text.length, has_emoji: hasEmoji(text) })
      navigate(`/chat/${id}`, { replace: true })
    } catch (error) {
      setPending((m) => ({ ...m, local: 'failed' }))
      track('message_failed', { reason: error?.message ?? 'unknown' })
    }
  }

  if (draft === undefined) {
    return (
      <Shell fullScreen={fullScreen} viewport={viewport}>
        <Spinner label="Loading chat" />
      </Shell>
    )
  }
  if (draft === null) {
    return (
      <Shell fullScreen={fullScreen} viewport={viewport}>
        <Unavailable />
      </Shell>
    )
  }

  const { candidate, job } = draft
  const name = candidate.full_name || 'InfluHunt member'

  return (
    <Shell fullScreen={fullScreen} viewport={viewport}>
      <Header
        info={{
          side: 'recruiter',
          otherId: applicantId,
          name,
          avatarUrl: candidate.avatar_url,
          roles: candidate.roles,
          roleOther: candidate.role_other,
          jobTitle: job?.title,
        }}
      />
      <div className="min-h-0 flex-1 overflow-y-auto bg-brand-bg px-4 py-4 md:p-5 web:p-8">
        <SafetyNote />
        {pending ? (
          <div className="mt-5">
            <Bubble message={pending} mine onRetry={() => deliver(pending.body)} />
          </div>
        ) : (
          <p className="mx-auto max-w-sm pt-6 text-center text-[15px] font-medium leading-normal text-brand-slate">
            {name} will see your chat once you send your first message.
          </p>
        )}
      </div>
      {!pending && (
        <MessageInput
          onSend={(text) => {
            deliver(text)
            return true
          }}
          placeholder={`Message ${firstName(name)}…`}
          quickReplies={quickRepliesFor(false)}
          autoFocus
        />
      )}
    </Shell>
  )
}
