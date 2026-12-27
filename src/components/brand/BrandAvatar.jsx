import { useEffect, useState } from 'react'

// A round photo, or up to two initials (navy, extra bold) on a soft brand colour. The colour
// comes from the person's id, so each person keeps the same colour everywhere.
// size: in px. colour: a fixed background instead of the id-based one. Used on the candidate profile, Messages and Notifications.
const COLOURS = ['bg-brand-lilac', 'bg-brand-peach', 'bg-brand-green-bg', 'bg-brand-peach/40']

export const avatarColour = (id = '') =>
  COLOURS[[...String(id)].reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) % 1_000_003, 7) % COLOURS.length]

export const initialsOf = (name = '') =>
  String(name)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('') || '?'

export default function BrandAvatar({ url, name = '', id, size = 52, colour, className = '' }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [url])
  return (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full ${colour ?? avatarColour(id ?? name)} ${className}`}
      style={{ width: size, height: size }}
    >
      {url && !failed ? (
        // no-referrer: Google photo URLs can refuse requests that carry a referrer.
        <img src={url} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="h-full w-full object-cover" />
      ) : (
        <span aria-hidden="true" className="font-extrabold leading-none text-brand-navy" style={{ fontSize: Math.round(size * 0.36) }}>
          {initialsOf(name)}
        </span>
      )}
    </span>
  )
}
