import { useId, useRef } from 'react'
import { focusRing } from './brandStyles.js'

// Brand versions of the form pieces in ProfileForm.jsx (Field, Counter, Section, chipClass)
// and ui.js (inputClass), for forms on the brand pages (applicant and recruiter profiles,
// and the job form).

const MAX_TEXT = 300

const fieldBase = `w-full rounded-[14px] border bg-white text-base font-medium text-brand-navy placeholder:text-brand-slate outline-none transition-colors duration-200 ease-in-out read-only:bg-brand-bg read-only:text-brand-slate disabled:bg-brand-bg disabled:text-brand-slate ${focusRing}`
const fieldBorder = (hasError) => (hasError ? 'border-red-500' : 'border-brand-border focus:border-brand-navy')

export const brandInput = (hasError) => `${fieldBase} h-12 px-4 ${fieldBorder(hasError)}`

// Same look as brandInput; the height comes from rows.
export const brandTextarea = (hasError) => `${fieldBase} block px-4 py-3.5 leading-6 ${fieldBorder(hasError)}`

// Choice pill, same as the filter pills on Find opportunities.
export const brandChip = (selected) =>
  `inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-[15px] font-semibold transition-colors duration-200 ease-in-out md:h-9 disabled:cursor-default disabled:opacity-40 ${focusRing} ${
    selected ? 'border-brand-navy bg-brand-navy text-white' : 'border-brand-border bg-white text-brand-navy enabled:hover:border-brand-navy'
  }`

// Same props and behaviour as Field. group: the field holds several controls (pills, link
// list), so it gets a group role labelled by the label text instead of a <label for>.
export function BrandField({ label, optional, hint, error, htmlFor, group, children }) {
  const labelId = useId()
  const labelClass = 'mb-2 block text-sm font-bold text-brand-navy'
  const labelText = (
    <>
      {label}
      {optional && <span className="font-medium text-brand-slate"> (optional)</span>}
    </>
  )
  return (
    <div data-error={error ? 'true' : undefined}>
      {group ? (
        <p id={labelId} className={labelClass}>
          {labelText}
        </p>
      ) : (
        <label htmlFor={htmlFor} className={labelClass}>
          {labelText}
        </label>
      )}
      {hint && <p className="mb-2 text-[13px] font-medium text-brand-slate">{hint}</p>}
      {group ? (
        <div role="group" aria-labelledby={labelId}>
          {children}
        </div>
      ) : (
        children
      )}
      {error && <p className="mt-1.5 text-sm font-medium text-red-600">{error}</p>}
    </div>
  )
}

export function BrandCounter({ length, max = MAX_TEXT }) {
  return (
    <p className={`mt-1.5 text-right text-[13px] font-medium ${length > max ? 'text-red-600' : 'text-brand-slate'}`}>
      {length}/{max}
    </p>
  )
}

// Sections after the first get a divider with 40px above and below it.
export function BrandSection({ title, children }) {
  return (
    <section className="mt-10 border-t border-brand-border pt-10 first:mt-0 first:border-t-0 first:pt-0">
      <h2 className="text-xl font-extrabold tracking-[-0.015em] text-brand-navy md:text-[22px]">{title}</h2>
      <div className="mt-6 space-y-7">{children}</div>
    </section>
  )
}

// A pill track with one choice picked (Per month / Per annum / Unpaid). A radio group:
// arrow keys move the choice, and only the picked option is in the tab order.
export function SegmentedControl({ options, value, onChange, labelledBy }) {
  const refs = useRef([])
  const index = Math.max(0, options.findIndex((o) => o.value === value))
  function onKeyDown(e) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = (index + step + options.length) % options.length
    onChange(options[next].value)
    refs.current[next]?.focus()
  }
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} onKeyDown={onKeyDown} className="flex w-full rounded-full bg-brand-bg p-1 sm:inline-flex sm:w-auto">
      {options.map((option, i) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            ref={(el) => (refs.current[i] = el)}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected || (!value && i === 0) ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={`inline-flex h-11 flex-1 items-center justify-center whitespace-nowrap rounded-full border px-2 text-[15px] transition-colors max-[359px]:px-1 max-[359px]:text-sm sm:flex-none sm:px-4 md:h-9 duration-200 ease-in-out ${focusRing} ${
              selected ? 'border-brand-border bg-white font-bold text-brand-navy' : 'border-transparent font-semibold text-brand-slate hover:text-brand-navy'
            }`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
