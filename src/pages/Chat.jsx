import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import BackLink from '../components/BackLink.jsx'
import ChatList from '../components/chat/ChatList.jsx'
import Conversation, { NewConversation } from '../components/chat/Conversation.jsx'
import { backLinkClass, card, container, pageRoot } from '../components/brand/brandStyles.js'
import { useAuth } from '../lib/auth.jsx'

function useMediaQuery(query) {
  const [matches, setMatches] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const list = window.matchMedia(query)
    const onChange = () => setMatches(list.matches)
    onChange()
    list.addEventListener('change', onChange)
    return () => list.removeEventListener('change', onChange)
  }, [query])
  return matches
}

// /chat, /chat/:conversationId and /chat/new?to=<applicant>&job=<job> (recruiters starting a chat).
// Phones: the list and a chat are separate full screens. Desktop (768px+): list on the left,
// open chat on the right, in one card. Works the same for both roles.
const slateBack = backLinkClass.replace('text-brand-rust', 'text-brand-slate')

export default function Chat() {
  const { conversationId } = useParams()
  const [params] = useSearchParams()
  const isDesktop = useMediaQuery('(min-width: 768px)')
  const { role } = useAuth()

  // Always to the role's main page: the previous page here is often just another chat.
  const back = (
    <div className="hidden web:flex">
      {role === 'recruiter' ? (
        <BackLink to="/recruiter/jobs" label="Back to job postings" className={slateBack} chevron />
      ) : (
        <BackLink to="/find" label="Back to opportunities" className={slateBack} chevron />
      )}
    </div>
  )
  const titleRow = (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <h1 className="text-[26px] font-extrabold leading-tight tracking-[-0.03em] md:text-[36px] web:text-[44px] web:tracking-[-0.025em]">Messages</h1>
      {back}
    </div>
  )

  const isNew = conversationId === 'new'
  const renderChat = (fullScreen) =>
    isNew ? (
      <NewConversation
        // Keyed by who and which job, so switching the list filter doesn't restart it.
        key={`${params.get('to')}|${params.get('job')}`}
        applicantId={params.get('to')}
        jobId={params.get('job')}
        fullScreen={fullScreen}
      />
    ) : (
      <Conversation key={conversationId} conversationId={conversationId} fullScreen={fullScreen} />
    )

  if (!isDesktop) {
    if (conversationId) return <div className={pageRoot}>{renderChat(true)}</div>
    return (
      <div className={pageRoot.replace('bg-brand-bg', 'bg-white')}>
        <div className={`${container} pb-4 pt-5`}>
          {titleRow}
          <ChatList />
        </div>
      </div>
    )
  }

  return (
    <div className={pageRoot}>
      <div className={`${container} pb-6 pt-6 web:pb-10 web:pt-10`}>
        {titleRow}
        {/* Fills the screen below the top bar (4rem + 1px), the page padding (2 × 2.5rem), the
            title row (about 3.4rem) and its gap (1.5rem). */}
        <div className={`${card} mt-4 flex h-[calc(100dvh-11.5rem)] web:mt-6 web:h-[calc(100dvh-14rem)] min-h-[560px] flex-col overflow-hidden rounded-[24px]`}>
          <div className="grid min-h-0 flex-1 grid-cols-[272px_minmax(0,1fr)] web:grid-cols-[300px_minmax(0,1fr)]">
            <div className="min-h-0 overflow-y-auto border-r border-brand-border">
              <ChatList activeId={isNew ? null : conversationId} />
            </div>
            <div className="min-h-0 min-w-0">
              {conversationId ? (
                renderChat(false)
              ) : (
                <div className="flex h-full items-center justify-center bg-brand-bg p-6 text-center text-base font-medium text-brand-slate">
                  Pick a chat to start talking.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
