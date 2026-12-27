import { useEffect, useId, useRef, useState } from 'react'
import { CircleCheck } from 'lucide-react'
import TagInput from './TagInput.jsx'
import { BrandCounter, BrandField, SegmentedControl, brandChip, brandInput, brandTextarea } from './brand/brandForm.jsx'
import { btnNavy, btnOrange, card, eyebrow, focusRing, outlinePill, stepBadge } from './brand/brandStyles.js'
import {
  EXPERIENCE_LEVELS,
  JOB_PLATFORMS,
  JOB_TYPES,
  LOCATION_TYPES,
  experienceLabel,
  formatJobLocation,
  formatJobPay,
  jobTypeLabel,
} from '../lib/jobs.js'
import { shortText } from '../lib/candidates.js'
import { IST, MAX_ABOUT, applyByIso, requiredStatus, todayInIndia, validate } from '../lib/jobRequirements.js'

// Still exported from here for PostJob.jsx and MyJobs.jsx; they live in jobRequirements.js.
export { DEFAULT_TIME, applyByIso, inIndia, jobToForm, todayInIndia } from '../lib/jobRequirements.js'

const PAY_OPTIONS = [
  { value: 'per_month', label: 'Per month' },
  { value: 'per_annum', label: 'Per annum' },
  { value: 'unpaid', label: 'Unpaid' },
]

// 'YYYY-MM-DD' → "24 Dec 2026".
const formatDay = (date) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(
    new Date(`${date}T12:00:00${IST}`),
  )

// Form values → a draft's fields (same keys as the jobs columns). Whatever is filled in, unchecked.
function formToDraft(v) {
  const unpaid = v.payType === 'unpaid'
  return {
    title: v.title.trim(),
    job_type: v.jobType || null,
    experience_required: v.experience || null,
    apply_by: v.applyDate ? new Date(applyByIso(v.applyDate, v.applyTime)).toISOString() : null,
    pay_type: v.payType || null,
    pay_amount: unpaid || !(Number(v.payAmount) > 0) ? null : Number(v.payAmount),
    location_type: v.locationType || null,
    city: v.locationType === 'remote' ? null : v.city.trim() || null,
    about_role: v.about.trim(),
    what_you_learn: v.learn.trim() || null,
    skills: v.skills,
    tools: v.tools,
    platforms: v.platforms,
  }
}

// Form values → jobs columns. No contact email: applicants never see one, and PostJob.jsx
// stores the recruiter's sign-in email on new jobs (the database needs it for new-applicant emails).
function formToJob(v) {
  const unpaid = v.payType === 'unpaid'
  return {
    title: v.title.trim(),
    job_type: v.jobType,
    experience_required: v.experience,
    apply_by: new Date(applyByIso(v.applyDate, v.applyTime)).toISOString(),
    pay_type: v.payType,
    pay_amount: unpaid ? null : Number(v.payAmount),
    location_type: v.locationType,
    city: v.locationType === 'remote' ? null : v.city.trim(),
    about_role: v.about.trim(),
    what_you_learn: v.learn.trim() || null,
    skills: v.skills,
    tools: v.tools,
    platforms: v.platforms,
  }
}

function ChoiceChips({ options, value, onChange, onBlur }) {
  return (
    <div className="flex flex-wrap gap-2" onBlur={onBlur}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={brandChip(value === option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

function StepCard({ number, title, children }) {
  const headingId = useId()
  return (
    <section aria-labelledby={headingId} className={`${card} px-5 py-7 sm:px-6`}>
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className={stepBadge}>
          {number}
        </span>
        <h2 id={headingId} className="text-xl font-extrabold tracking-[-0.01em] text-brand-navy sm:text-[22px]">
          {title}
        </h2>
      </div>
      <div className="mt-6 space-y-6">{children}</div>
    </section>
  )
}

// The recruiter's logo, else their brand initial on peach.
function JobPicture({ url, letterFrom, size, letterClass }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [url])
  return (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-peach ${size}`}
    >
      {url && !failed ? (
        <img src={url} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="h-full w-full object-cover" />
      ) : (
        <span aria-hidden="true" className={`font-extrabold text-brand-navy ${letterClass}`}>
          {((letterFrom || '').trim()[0] ?? '?').toUpperCase()}
        </span>
      )}
    </span>
  )
}

const smallLabel = 'mb-1.5 block text-[13px] font-semibold text-brand-slate'
const previewChip = 'inline-flex h-[26px] items-center whitespace-nowrap rounded-full bg-brand-bg px-2.5 text-[13px] font-bold text-brand-navy'
const previewTag = 'inline-flex h-[26px] items-center whitespace-nowrap rounded-full px-2.5 text-xs font-bold text-brand-navy'

// "What applicants see": a live picture of the job card. Not interactive.
function Preview({ values, recruiter, picture }) {
  const unpaid = values.payType === 'unpaid'
  const payReady = unpaid || Number(values.payAmount) > 0
  const chips = [
    values.jobType && jobTypeLabel(values.jobType),
    values.experience && experienceLabel(values.experience),
    values.locationType &&
      (values.locationType === 'remote' || values.city.trim()
        ? formatJobLocation({ location_type: values.locationType, city: values.city.trim() })
        : values.locationType === 'hybrid'
          ? 'Hybrid'
          : 'On-site'),
  ].filter(Boolean)
  const about = values.about.trim()
  return (
    <div className={`${card} p-5`}>
      <p className="sr-only">Preview of your job card</p>
      <div aria-hidden="true">
        <div className="flex items-center gap-3">
          <JobPicture url={picture} letterFrom={recruiter?.brand_name} size="h-10 w-10" letterClass="text-base" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-medium text-brand-slate">{recruiter?.brand_name}</p>
            <p className={`break-words text-xl font-extrabold leading-[1.2] ${values.title.trim() ? 'text-brand-navy' : 'text-brand-slate'}`}>
              {values.title.trim() || 'Your job role'}
            </p>
          </div>
        </div>
        {chips.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {chips.map((label) => (
              <span key={label} className={previewChip}>
                {label}
              </span>
            ))}
          </div>
        )}
        <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-brand-bg p-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-brand-slate">Pay</p>
            <p className="break-words text-[15px] font-extrabold text-brand-navy">
              {payReady ? formatJobPay({ pay_type: values.payType, pay_amount: Number(values.payAmount) }) : 'Add pay'}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-brand-slate">Applications close</p>
            <p className="text-[15px] font-extrabold text-brand-navy">{values.applyDate ? formatDay(values.applyDate) : 'Pick a date'}</p>
          </div>
        </div>
        <p className="mt-4 break-words text-[15px] font-medium leading-normal text-brand-slate">
          {about ? shortText(about, 160) : 'Your description of the role shows here.'}
        </p>
        {(values.skills.length > 0 || values.tools.length > 0) && (
          <>
            <p className="mt-4 text-[13px] font-extrabold text-brand-navy">Skills</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {values.skills.map((tag) => (
                <span key={`s-${tag}`} className={`${previewTag} bg-brand-lilac`}>
                  {tag}
                </span>
              ))}
              {values.tools.map((tag) => (
                <span key={`t-${tag}`} className={`${previewTag} bg-brand-peach/40`}>
                  {tag}
                </span>
              ))}
            </div>
          </>
        )}
        <span tabIndex={-1} className={`${btnOrange} pointer-events-none mt-5 h-11 w-full`}>
          Apply
        </span>
      </div>
    </div>
  )
}

function Checklist({ status, onJump }) {
  const done = status.filter((item) => item.done).length
  return (
    <div className={`${card} p-5`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-extrabold text-brand-navy">Ready to publish</h2>
        <span className="text-sm font-bold text-brand-slate">
          {done}/{status.length}
        </span>
      </div>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-brand-border" aria-hidden="true">
        <div
          className="h-full rounded-full bg-brand-navy transition-[width] duration-200 ease-in-out"
          style={{ width: `${(done / status.length) * 100}%` }}
        />
      </div>
      <ul className="mt-3.5 space-y-2.5">
        {status.map((item) => (
          <li key={item.field}>
            <button
              type="button"
              onClick={() => onJump(item.field)}
              className={`flex items-center gap-2.5 rounded text-left text-sm hover:underline ${focusRing} ${
                item.done ? 'font-medium text-brand-slate' : 'font-bold text-brand-navy'
              }`}
            >
              {item.done ? (
                <CircleCheck size={16} className="shrink-0 fill-brand-navy text-white" aria-hidden="true" />
              ) : (
                <span aria-hidden="true" className="h-4 w-4 shrink-0 rounded-full border-[1.5px] border-dashed border-brand-orange" />
              )}
              {item.label}
              <span className="sr-only">{item.done ? ', done' : ', not done yet'}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * Post or edit a job, with a live preview and a checklist beside it.
 * onSubmit(jobFields) resolves to true when saved, or false to show an error.
 * onSaveDraft(draftFields), when given, adds a "Save as draft" button that saves whatever is
 * filled in, without checks; it resolves to true when saved.
 * recruiter: their profile row (brand name, logo) for the preview.
 */
export default function JobForm({ initial, submitLabel, onSubmit, onSaveDraft, recruiter }) {
  const [values, setValues] = useState(initial)
  const [touched, setTouched] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [amountHint, setAmountHint] = useState(false)
  const formRef = useRef(null)
  const id = useId()

  const errors = validate(values)
  const status = requiredStatus(errors)
  const doneCount = status.filter((item) => item.done).length
  const errorFor = (key) => (submitted || touched[key] ? errors[key] : undefined)
  const touch = (key) => setTouched((t) => (t[key] ? t : { ...t, [key]: true }))
  const touchOnGroupBlur = (key) => (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) touch(key)
  }
  const set = (key) => (value) => setValues((v) => ({ ...v, [key]: value }))
  const text = (key, extra = {}) => ({
    id: `${id}-${key}`,
    value: values[key],
    onChange: (e) => set(key)(e.target.value),
    onBlur: () => touch(key),
    'aria-invalid': !!errorFor(key),
    className: brandInput(errorFor(key)),
    ...extra,
  })

  const picture = recruiter?.logo_url || ''

  // Lets the preview, checklist and action bar stick while scrolling (see index.css).
  useEffect(() => {
    document.documentElement.classList.add('sticky-page')
    return () => document.documentElement.classList.remove('sticky-page')
  }, [])

  // Scrolls a field to the middle of the screen and focuses it: its marked control
  // (the amount or city input), else its first control.
  function jumpTo(field) {
    const box = formRef.current?.querySelector(`[data-field="${field}"]`)
    if (!box) return
    box.scrollIntoView({ behavior: 'smooth', block: 'center' })
    const target = box.querySelector('[data-focus]') ||
      box.querySelector('[aria-checked="true"]') ||
      box.querySelector('input:not([type="file"]), textarea, button')
    target?.focus({ preventScroll: true })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (saving) return
    setSubmitted(true)
    setSaveError('')
    if (Object.keys(validate(values)).length > 0) {
      requestAnimationFrame(() =>
        formRef.current?.querySelector('[data-error]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
      )
      return
    }
    setSaving(true)
    const ok = await onSubmit(formToJob(values))
    setSaving(false)
    if (!ok) setSaveError("We couldn't save this job. Check your connection and try again.")
  }

  async function handleSaveDraft() {
    if (saving) return
    setSaveError('')
    setSaving(true)
    const ok = await onSaveDraft(formToDraft(values))
    setSaving(false)
    if (!ok) setSaveError("We couldn't save your draft. Check your connection and try again.")
  }

  const unpaid = values.payType === 'unpaid'
  const payLabelId = `${id}-pay-label`

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      noValidate
      className="grid grid-cols-1 gap-y-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-x-8"
    >
      <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-start-1">
        <StepCard number={1} title="The role">
          <div data-field="title">
            <BrandField label="Job role" error={errorFor('title')} htmlFor={`${id}-title`}>
              <input {...text('title')} placeholder="e.g. Video editor" maxLength={80} />
            </BrandField>
          </div>

          <div data-field="jobType">
            <BrandField label="Job type" error={errorFor('jobType')} group>
              <ChoiceChips options={JOB_TYPES} value={values.jobType} onChange={set('jobType')} onBlur={touchOnGroupBlur('jobType')} />
            </BrandField>
          </div>
          <div data-field="experience">
            <BrandField label="Experience required" error={errorFor('experience')} group>
              <ChoiceChips
                options={EXPERIENCE_LEVELS}
                value={values.experience}
                onChange={set('experience')}
                onBlur={touchOnGroupBlur('experience')}
              />
            </BrandField>
          </div>
        </StepCard>

        <StepCard number={2} title="Pay, place and deadline">
          <div data-field="pay" data-error={errorFor('payAmount') ? 'true' : undefined}>
            <p id={payLabelId} className="mb-2 block text-sm font-bold text-brand-navy">
              Stipend or salary
            </p>
            <SegmentedControl options={PAY_OPTIONS} value={values.payType} onChange={set('payType')} labelledBy={payLabelId} />
            {!unpaid && (
              <div className="mt-3 max-w-[320px]">
                <label htmlFor={`${id}-payAmount`} className={smallLabel}>
                  {values.payType === 'per_annum' ? 'Amount per year, in whole rupees' : 'Amount per month, in whole rupees'}
                </label>
                <span className="relative block">
                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-medium text-brand-slate">₹</span>
                  <input
                    id={`${id}-payAmount`}
                    data-focus
                    type="text"
                    inputMode="numeric"
                    value={values.payAmount}
                    onChange={(e) => {
                      // Digits only: letters, commas and symbols are dropped as you type.
                      const digits = e.target.value.replace(/\D/g, '').slice(0, 9)
                      setAmountHint(digits !== e.target.value)
                      set('payAmount')(digits)
                    }}
                    onBlur={() => touch('payAmount')}
                    placeholder="15000"
                    aria-invalid={!!errorFor('payAmount')}
                    className={`${brandInput(errorFor('payAmount'))} pl-9`}
                  />
                </span>
                {amountHint && <p className="mt-1.5 text-[13px] font-medium text-brand-slate">Numbers only, please.</p>}
              </div>
            )}
            {errorFor('payAmount') && <p className="mt-1.5 text-sm font-medium text-red-600">{errorFor('payAmount')}</p>}
          </div>

          <div data-field="location">
            <BrandField label="Location" error={errorFor('locationType') || errorFor('city')} group>
              <ChoiceChips
                options={LOCATION_TYPES}
                value={values.locationType}
                onChange={set('locationType')}
                onBlur={touchOnGroupBlur('locationType')}
              />
              {values.locationType && values.locationType !== 'remote' && (
                <div className="mt-3 max-w-[320px]">
                  <label htmlFor={`${id}-city`} className={smallLabel}>
                    Which city?
                  </label>
                  <input {...text('city')} data-focus placeholder="e.g. Mumbai" maxLength={60} />
                </div>
              )}
            </BrandField>
          </div>

          <div data-field="applyBy">
            <BrandField
              label="Applications open till"
              hint="No time picked? It closes at 11:59 PM India time that day."
              error={errorFor('applyBy')}
              group
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-[repeat(2,minmax(0,280px))]">
                <div>
                  <label htmlFor={`${id}-applyDate`} className={smallLabel}>
                    Date
                  </label>
                  <input
                    id={`${id}-applyDate`}
                    type="date"
                    min={todayInIndia()}
                    value={values.applyDate}
                    onChange={(e) => set('applyDate')(e.target.value)}
                    onBlur={() => touch('applyBy')}
                    aria-invalid={!!errorFor('applyBy')}
                    className={brandInput(errorFor('applyBy'))}
                  />
                </div>
                <div>
                  <label htmlFor={`${id}-applyTime`} className={smallLabel}>
                    Time (optional)
                  </label>
                  <input
                    id={`${id}-applyTime`}
                    type="time"
                    value={values.applyTime}
                    onChange={(e) => set('applyTime')(e.target.value)}
                    onBlur={() => touch('applyBy')}
                    className={brandInput(false)}
                  />
                </div>
              </div>
            </BrandField>
          </div>
        </StepCard>

        <StepCard number={3} title="About the work">
          <div data-field="about">
            <BrandField
              label="About the role"
              hint="What they'll do, how often, and what good work looks like."
              error={errorFor('about') || (values.about.length > MAX_ABOUT ? errors.about : undefined)}
              htmlFor={`${id}-about`}
            >
              <textarea
                {...text('about', { className: brandTextarea(errorFor('about') || values.about.length > MAX_ABOUT) })}
                rows={5}
                maxLength={MAX_ABOUT}
                placeholder="e.g. Edit two 10-minute YouTube videos a week from raw footage. Good work means tight pacing and clean captions."
              />
              <BrandCounter length={values.about.length} max={MAX_ABOUT} />
            </BrandField>
          </div>
          <BrandField label="What you'll learn" optional hint="One point per line. Shown as a list." htmlFor={`${id}-learn`}>
            <textarea
              {...text('learn', { className: brandTextarea(false) })}
              rows={3}
              maxLength={1000}
              placeholder="How a 1 lakh subscriber channel plans its uploads"
            />
          </BrandField>
        </StepCard>

        <StepCard number={4} title="Skills and reach">
          <div data-field="skills">
            <BrandField label="Skills required" hint="Type a skill and press Enter." error={errorFor('skills')} htmlFor={`${id}-skills`}>
              <TagInput
                variant="brand"
                tagClass="bg-brand-lilac"
                id={`${id}-skills`}
                values={values.skills}
                onChange={set('skills')}
                onBlur={() => touch('skills')}
                hasError={errorFor('skills')}
                placeholder="e.g. Storytelling"
              />
            </BrandField>
          </div>
          <BrandField label="Tools required" optional hint="Type a tool and press Enter." htmlFor={`${id}-tools`}>
            <TagInput
              variant="brand"
              tagClass="bg-brand-peach/40"
              id={`${id}-tools`}
              values={values.tools}
              onChange={set('tools')}
              placeholder="e.g. Premiere Pro"
            />
          </BrandField>
          <div data-field="platforms">
            <BrandField
              label="Platforms"
              hint="Where will this work be posted? Pick all that apply."
              error={errorFor('platforms')}
              group
            >
              <div className="flex flex-wrap gap-2">
                {JOB_PLATFORMS.map((platform) => {
                  const selected = values.platforms.includes(platform)
                  return (
                    <button
                      key={platform}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        touch('platforms')
                        set('platforms')(selected ? values.platforms.filter((p) => p !== platform) : [...values.platforms, platform])
                      }}
                      className={brandChip(selected)}
                    >
                      {platform}
                    </button>
                  )
                })}
              </div>
            </BrandField>
          </div>
        </StepCard>
      </div>

      {/* Beside the form from 1024px (sticky below the 64px top bar); under it on smaller screens. */}
      <aside className="min-w-0 lg:sticky lg:top-[88px] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start">
        <p className={`${eyebrow} mb-3 mt-4 text-brand-slate lg:mt-0`}>What applicants see</p>
        <Preview values={values} recruiter={recruiter} picture={picture} />
        <div className="mt-4">
          <Checklist status={status} onJump={jumpTo} />
        </div>
      </aside>

      {/* Sticky at the bottom while scrolling from 640px; fixed to the screen's bottom on phones. */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-brand-border bg-white px-5 py-3 sm:sticky sm:bottom-4 sm:rounded-[20px] sm:border sm:px-6 sm:py-4 lg:col-start-1 lg:row-start-2">
        {saveError && <p className="mb-2 text-sm font-medium text-red-600">{saveError}</p>}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
          <p className="text-center text-[13px] font-medium text-brand-slate sm:text-left sm:text-[15px]" aria-live="polite">
            {doneCount === status.length ? (
              <span className="font-bold text-brand-navy">All set. Ready to publish.</span>
            ) : (
              <>
                <span className="font-extrabold text-brand-navy">
                  {doneCount} of {status.length}
                </span>{' '}
                required details added
              </>
            )}
          </p>
          <div className="flex gap-3">
            {onSaveDraft && (
              <button
                type="button"
                onClick={handleSaveDraft}
                disabled={saving}
                className={`${outlinePill} h-12 flex-1 disabled:pointer-events-none disabled:opacity-50 sm:flex-none`}
              >
                Save as draft
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className={`${btnNavy} flex-1 disabled:pointer-events-none disabled:opacity-50 sm:flex-none`}
            >
              {saving ? 'Saving…' : submitLabel}
            </button>
          </div>
        </div>
      </div>
    </form>
  )
}
