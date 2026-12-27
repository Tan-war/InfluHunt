import { useState } from 'react'
import { X } from 'lucide-react'
import { inputClass } from './ui.js'
import { focusRing } from './brand/brandStyles.js'

// Type a word and press Enter (or a comma) to add it as a chip; tap × to remove.
// A typed word that wasn't added yet is added when the field loses focus.
// variant="brand": the tags sit inside a brand input box; tagClass sets their colour.
export default function TagInput({
  id,
  values,
  onChange,
  placeholder,
  max = 10,
  hasError,
  onBlur,
  variant,
  tagClass = 'bg-brand-lilac',
}) {
  const [draft, setDraft] = useState('')
  const full = values.length >= max

  function add(raw) {
    const tag = raw.trim().replace(/,$/, '').trim()
    setDraft('')
    if (!tag || full || values.some((v) => v.toLowerCase() === tag.toLowerCase())) return
    onChange([...values, tag])
  }

  const inputProps = {
    id,
    value: draft,
    disabled: full,
    onChange: (e) => (e.target.value.endsWith(',') ? add(e.target.value) : setDraft(e.target.value)),
    onKeyDown: (e) => {
      if (e.key === 'Enter') {
        e.preventDefault()
        add(draft)
      }
    },
    onBlur: () => {
      add(draft)
      onBlur?.()
    },
    placeholder: full ? `That's ${max}. Remove one to add another.` : placeholder,
    'aria-invalid': !!hasError,
  }
  const remove = (tag) => onChange(values.filter((v) => v !== tag))

  if (variant === 'brand') {
    return (
      <div
        className={`flex min-h-[48px] w-full flex-wrap items-center gap-2 rounded-[14px] border bg-white px-2 py-[7px] transition-colors duration-200 ease-in-out focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-orange ${
          hasError ? 'border-red-500' : 'border-brand-border focus-within:border-brand-navy'
        }`}
      >
        {values.length > 0 && (
          <ul className="contents">
            {values.map((tag) => (
              <li
                key={tag}
                className={`flex h-[30px] max-w-full items-center gap-1 rounded-full pl-3 pr-1 text-sm font-bold text-brand-navy ${tagClass}`}
              >
                <span className="truncate">{tag}</span>
                <button
                  type="button"
                  onClick={() => remove(tag)}
                  aria-label={`Remove ${tag}`}
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-colors duration-200 ease-in-out hover:bg-white ${focusRing}`}
                >
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
        <input
          {...inputProps}
          className="h-[30px] min-w-[8rem] flex-1 bg-transparent px-2 text-base font-medium text-brand-navy placeholder:text-brand-slate outline-none disabled:text-brand-slate"
        />
      </div>
    )
  }

  return (
    <div>
      <input {...inputProps} className={`${inputClass(hasError)} disabled:bg-page disabled:text-muted`} />
      {values.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {values.map((tag) => (
            <li key={tag} className="flex items-center gap-1 rounded-full bg-page py-1 pl-3 pr-1 text-sm">
              {tag}
              <button
                type="button"
                onClick={() => remove(tag)}
                aria-label={`Remove ${tag}`}
                className="flex h-6 w-6 items-center justify-center rounded-full text-muted transition-colors duration-200 ease-in-out hover:bg-line hover:text-ink"
              >
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
