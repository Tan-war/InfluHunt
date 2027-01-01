import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Send, Smile } from 'lucide-react'
import { focusRing } from '../brand/brandStyles.js'
import { COUNTER_FROM, MAX_MESSAGE_LENGTH, QUICK_EMOJIS } from '../../lib/chat/rules.js'
import { track } from '../../lib/analytics.js'

const MAX_HEIGHT = 4 * 26 + 34 // 4 lines of 26px text + vertical padding

// Touch screens: Enter adds a new line and the Send button sends.
// Mouse/keyboard: Enter sends, Shift+Enter adds a new line.
const isTouch = () => window.matchMedia('(pointer: coarse)').matches

// onSend(text) returns false when the message was ignored (rate limit), so the text stays.
// autoFocus: put the cursor in the box straight away (a new chat).
// quickReplies: recruiter-only chips above the box; a tap puts the text in the box (never sends).
export default function MessageInput({ onSend, placeholder = 'Message', autoFocus = false, quickReplies = [] }) {
  const [value, setValue] = useState('')
  const [trayOpen, setTrayOpen] = useState(false)
  const textRef = useRef(null)
  const trimmed = value.trim()
  const canSend = trimmed.length > 0 && trimmed.length <= MAX_MESSAGE_LENGTH

  // Grow with the text, up to 4 lines, then scroll.
  useLayoutEffect(() => {
    const el = textRef.current
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT)}px`
    el.style.overflowY = el.scrollHeight > MAX_HEIGHT ? 'auto' : 'hidden'
  }, [value])

  useEffect(() => {
    if (autoFocus) textRef.current?.focus()
  }, [autoFocus])

  useEffect(() => {
    if (!trayOpen) return
    const onKey = (e) => {
      if (e.key === 'Escape') setTrayOpen(false)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [trayOpen])

  function send() {
    if (!canSend) return
    if (onSend(trimmed) === false) return
    setValue('')
    setTrayOpen(false)
  }

  function insertEmoji(emoji) {
    const el = textRef.current
    const start = el.selectionStart ?? value.length
    const end = el.selectionEnd ?? start
    setValue(value.slice(0, start) + emoji + value.slice(end))
    track('quick_emoji_used', { emoji })
    requestAnimationFrame(() => {
      el.setSelectionRange(start + emoji.length, start + emoji.length)
      if (!isTouch()) el.focus() // on phones, don't pop the keyboard open for every emoji
    })
  }

  function applyQuickReply(text, index) {
    setValue((current) => (current.trim() ? `${current.replace(/\s+$/, '')} ${text}` : text))
    track('chat_quick_reply_used', { index })
    requestAnimationFrame(() => {
      const el = textRef.current
      if (!el) return
      el.focus()
      el.setSelectionRange(el.value.length, el.value.length)
    })
  }

  return (
    <div className="shrink-0 border-t border-brand-border bg-white">
      {quickReplies.length > 0 && (
        <div
          role="group"
          aria-label="Quick replies"
          className="flex gap-2 overflow-x-auto px-4 pt-3 [scrollbar-width:none] web:flex-wrap web:gap-3 web:overflow-visible web:px-8 web:pt-4 [&::-webkit-scrollbar]:hidden"
        >
          {quickReplies.map((text, i) => (
            <button
              key={text}
              type="button"
              onClick={() => applyQuickReply(text, i)}
              className={`inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-full border border-brand-border bg-white px-4 text-[15px] font-bold web:px-5 web:text-[17px] text-brand-navy transition-colors duration-200 ease-in-out hover:border-brand-navy ${focusRing}`}
            >
              {text}
            </button>
          ))}
        </div>
      )}
    <div className="relative px-3 pb-safe pt-3 md:px-4 md:pb-4 web:px-8 web:pb-6 web:pt-4">
      {trayOpen && (
        <div
          role="group"
          aria-label="Quick emojis"
          className="absolute bottom-full left-4 mb-2 flex gap-1 rounded-full border border-brand-border bg-white p-1.5 shadow-lg md:left-8"
        >
          {QUICK_EMOJIS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => insertEmoji(emoji)}
              aria-label={`Insert ${emoji}`}
              className={`flex h-9 w-9 items-center justify-center rounded-full text-xl transition-colors duration-200 ease-in-out hover:bg-brand-lilac ${focusRing}`}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-end gap-2 md:gap-3">
        <button
          type="button"
          onClick={() => setTrayOpen((open) => !open)}
          aria-label="Quick emojis"
          aria-expanded={trayOpen}
          className={`flex h-11 w-11 max-web:mb-0.5 web:mb-2 shrink-0 items-center justify-center rounded-full text-brand-slate transition-colors duration-200 ease-in-out hover:bg-brand-lilac hover:text-brand-navy ${focusRing}`}
        >
          <Smile size={26} />
        </button>
        <textarea
          ref={textRef}
          rows={1}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && !isTouch()) {
              e.preventDefault()
              send()
            }
          }}
          placeholder={placeholder}
          aria-label="Message"
          className="block min-h-[48px] min-w-0 flex-1 resize-none rounded-[24px] border border-brand-border bg-white px-4 py-[10px] text-base web:min-h-[60px] web:rounded-[30px] web:px-6 web:py-[16px] web:text-[17px] font-medium leading-[26px] text-brand-navy outline-none transition-colors duration-200 ease-in-out placeholder:text-brand-slate focus:border-brand-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-orange"
        />
        <button
          type="button"
          onClick={send}
          disabled={!canSend}
          aria-label="Send"
          className={`flex h-12 w-12 shrink-0 web:h-[60px] web:w-[60px] items-center justify-center rounded-full bg-brand-navy text-white transition-opacity duration-200 ease-in-out hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 ${focusRing}`}
        >
          <Send size={22} />
        </button>
      </div>

      {value.length > COUNTER_FROM && (
        <p className={`mt-1.5 text-right text-[13px] font-medium ${trimmed.length > MAX_MESSAGE_LENGTH ? 'text-red-600' : 'text-brand-slate'}`}>
          {value.length}/{MAX_MESSAGE_LENGTH}
        </p>
      )}
    </div>
    </div>
  )
}
