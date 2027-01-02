import { useEffect, useId, useRef, useState } from 'react'
import { Info, Lock } from 'lucide-react'
import Spinner from './Spinner.jsx'
import { BrandCounter, BrandField, brandChip, brandInput, brandTextarea } from './brand/brandForm.jsx'
import { btnNavy, focusRing } from './brand/brandStyles.js'
import { AVATAR_MAX_BYTES, AVATAR_TYPES, uploadAvatar, visitButtonLabel } from '../lib/recruiterProfiles.js'

export const PLATFORMS = ['YouTube', 'Instagram', 'X', 'LinkedIn', 'Other']
// The link field each platform pill adds: its label and placeholder.
const LINK_FIELDS = {
  YouTube: ['YouTube channel link', 'https://youtube.com/@yourchannel'],
  Instagram: ['Instagram profile link', 'https://instagram.com/yourhandle'],
  X: ['X profile link', 'https://x.com/yourhandle'],
  LinkedIn: ['LinkedIn profile link', 'https://linkedin.com/in/yourname'],
  Other: ['Website or other link', 'https://yourwebsite.com'],
}
// "Other" is saved, and shown on the public page, as "Website".
const savedName = (platform) => (platform === 'Other' ? 'Website' : platform)
const MAX_BIO = 500
const MAX_CITY = 60
// Audience size is typed as digits and shown with Indian commas (1,28,000). Nine digits
// at most, which keeps it inside the database's integer column.
const MAX_AUDIENCE_DIGITS = 9
const withIndianCommas = (digits) => (digits ? new Intl.NumberFormat('en-IN').format(Number(digits)) : '')

const outlinePill = `inline-flex h-11 shrink-0 cursor-pointer items-center whitespace-nowrap rounded-full border border-brand-navy px-5 text-base font-bold text-brand-navy transition-colors duration-200 ease-in-out hover:bg-brand-navy hover:text-white`
const saveButton = `${btnNavy} h-12 w-full text-[16px] disabled:cursor-default disabled:opacity-50 md:h-[52px] md:w-auto md:px-8 md:text-[17px] md:font-extrabold`

function isFullHttpsLink(text) {
  if (!/^https:\/\//i.test(text.trim())) return false
  try {
    return new URL(text.trim()).hostname.includes('.')
  } catch {
    return false
  }
}

// Selected platforms in pill order, the ones with a link, and the one shown upfront: the
// one switched on while its link is filled in, else the first with a link.
function linkState(v) {
  const selected = PLATFORMS.filter((p) => v.platforms.includes(p))
  const filled = selected.filter((p) => (v.links[p] ?? '').trim())
  const upfront = filled.includes(v.upfront) ? v.upfront : (filled[0] ?? selected[0] ?? '')
  return { selected, filled, upfront }
}

// About you is required (it decides profile_completed in the database); Extras are optional.
function validate(v) {
  const errors = {}
  if (!v.displayName.trim()) errors.displayName = 'Add your name'
  if (!v.brandName.trim()) errors.brandName = 'Add your channel or brand name'
  if (!v.logoUrl) errors.logoUrl = 'Add a photo or logo'
  if (!v.niche.trim()) errors.niche = 'Add your niche, e.g. Beauty, Tech or Food'
  if (v.platforms.length === 0) errors.platforms = 'Pick at least one platform'
  for (const p of linkState(v).selected) {
    const link = (v.links[p] ?? '').trim()
    if (!link) errors[`link-${p}`] = p === 'Other' ? 'Add your website or other link' : `Add your ${LINK_FIELDS[p][0]}`
    else if (!isFullHttpsLink(link)) errors[`link-${p}`] = 'Paste the full link, starting with https://'
  }
  if (v.audienceSize && !(Number(v.audienceSize) > 0)) errors.audienceSize = 'Enter a number above 0'
  if (v.bio.length > MAX_BIO) errors.bio = 'Keep it under 500 characters'
  return errors
}

// Numbered section heading: navy circle with the step number, then the title.
function StepHeading({ step, title, sub }) {
  return (
    <div className="mb-7">
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-navy text-[15px] font-extrabold text-white"
        >
          {step}
        </span>
        <h2 className="text-xl font-extrabold tracking-[-0.015em] text-brand-navy md:text-[22px]">{title}</h2>
      </div>
      {sub && <p className="ml-11 mt-1 text-sm font-medium text-brand-slate">{sub}</p>}
    </div>
  )
}

// Round photo, or the first letter of the brand name (else the name) on peach.
function LogoAvatar({ url, letterFrom, dimmed }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [url])
  const letter = (letterFrom.trim()[0] ?? '?').toUpperCase()
  return (
    <span
      className={`flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-brand-peach transition-opacity duration-200 ease-in-out md:h-[72px] md:w-[72px] ${
        dimmed ? 'opacity-60' : ''
      }`}
    >
      {url && !failed ? (
        // no-referrer: Google photo URLs can refuse requests that carry a referrer.
        <img src={url} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="h-full w-full object-cover" />
      ) : (
        <span aria-hidden="true" className="text-[28px] font-extrabold text-brand-navy">
          {letter}
        </span>
      )}
    </span>
  )
}

/**
 * Recruiter profile, used for onboarding and editing.
 * onSubmit(fields) resolves to true when saved, or false to show a save error.
 * footerNote: the line beside the save button (onboarding only).
 */
export default function RecruiterProfileForm({ userId, initial, email, emailHint, submitLabel, footerNote, onSubmit }) {
  const [values, setValues] = useState(initial)
  const [touched, setTouched] = useState({})
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [photoError, setPhotoError] = useState('')
  const [saveError, setSaveError] = useState('')
  // Bumped on each save that has errors, so the effect below runs once the errors are on screen.
  const [errorJump, setErrorJump] = useState(0)
  const formRef = useRef(null)
  const id = useId()

  // Scroll to the first field with an error and put the keyboard focus in it.
  useEffect(() => {
    if (!errorJump) return
    const field = formRef.current?.querySelector('[data-error]')
    // An input first, so a link field's error doesn't land on its "Show upfront" switch.
    ;(field?.querySelector('input:not([readonly]), textarea') ?? field?.querySelector('button'))?.focus({ preventScroll: true })
    field?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [errorJump])

  const errors = validate(values)
  const errorFor = (key) => (submitted || touched[key] ? errors[key] : undefined)
  const touch = (key) => setTouched((t) => (t[key] ? t : { ...t, [key]: true }))
  const set = (key) => (value) => setValues((v) => ({ ...v, [key]: value }))
  const textProps = (key) => ({
    id: `${id}-${key}`,
    value: values[key],
    onChange: (e) => set(key)(e.target.value),
    onBlur: () => touch(key),
    'aria-invalid': !!errorFor(key),
    className: brandInput(errorFor(key)),
  })

  async function onPhoto(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!AVATAR_TYPES[file.type]) return setPhotoError('Use a JPG, PNG or WebP image.')
    if (file.size > AVATAR_MAX_BYTES) return setPhotoError('That image is over 2 MB. Try a smaller one.')
    setPhotoError('')
    setUploading(true)
    try {
      set('logoUrl')(await uploadAvatar(userId, file, 'recruiter-logo'))
      touch('logoUrl')
    } catch {
      setPhotoError("That image couldn't be uploaded. Please try again.")
    } finally {
      setUploading(false)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    if (saving || uploading) return
    setSubmitted(true)
    setSaveError('')
    if (Object.keys(validate(values)).length > 0) {
      setErrorJump((n) => n + 1)
      return
    }
    setSaving(true)
    // The upfront platform is saved first; its link powers the profile button (primary_link).
    const { selected, upfront } = linkState(values)
    const ordered = [upfront, ...selected.filter((p) => p !== upfront)]
    const ok = await onSubmit({
      ...values,
      displayName: values.displayName.trim(),
      brandName: values.brandName.trim(),
      primaryLink: values.links[upfront].trim(),
      platformLinks: Object.fromEntries(ordered.map((p) => [savedName(p), values.links[p].trim()])),
      niche: values.niche.trim(),
      bio: values.bio.trim(),
      platforms: ordered.map(savedName),
      city: values.city.trim(),
      audienceSize: values.audienceSize ? Number(values.audienceSize) : null,
    })
    setSaving(false)
    if (!ok) setSaveError("We couldn't save your profile. Check your connection and try again.")
  }

  const logoError = photoError || errorFor('logoUrl')
  const links = linkState(values)
  // The note and the switches only matter once there are two links to choose between.
  const chooseUpfront = links.filled.length > 1

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate>
      <section>
        <StepHeading step={1} title="About you" />
        <div className="space-y-7">
          <BrandField
            label="Your name"
            hint={'Shown as "by [your name]" on your profile.'}
            error={errorFor('displayName')}
            htmlFor={`${id}-displayName`}
          >
            <input {...textProps('displayName')} autoComplete="name" />
          </BrandField>
          <BrandField
            label="Channel or brand name"
            hint="This is the big name applicants see."
            error={errorFor('brandName')}
            htmlFor={`${id}-brandName`}
          >
            <input {...textProps('brandName')} placeholder="e.g. Pixel Pantry" />
          </BrandField>
          <BrandField label="Email" htmlFor={`${id}-email`}>
            <input
              id={`${id}-email`}
              type="email"
              value={email}
              readOnly
              aria-describedby={`${id}-email-note`}
              className={brandInput(false)}
            />
            <p id={`${id}-email-note`} className="mt-2 flex items-center gap-1.5 text-[13px] font-medium text-brand-slate">
              <Lock size={14} aria-hidden="true" className="shrink-0" />
              {emailHint}
            </p>
          </BrandField>
          {/* The error (upload or missing photo) takes the place of the file-type line. */}
          <div data-error={logoError ? 'true' : undefined}>
            <BrandField label="Photo or logo" htmlFor={`${id}-photo`}>
              <div className="flex items-center gap-4">
                <span className="relative">
                  <LogoAvatar url={values.logoUrl} letterFrom={values.brandName || values.displayName} dimmed={uploading} />
                  {uploading && (
                    <span className="absolute inset-0 flex items-center justify-center [&>div]:py-0">
                      <Spinner label="Uploading photo" />
                    </span>
                  )}
                </span>
                <span
                  className={`inline-flex rounded-full focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-orange ${
                    uploading ? 'pointer-events-none opacity-50' : ''
                  }`}
                >
                  <label htmlFor={`${id}-photo`} className={outlinePill}>
                    {values.logoUrl ? 'Change photo' : 'Add photo'}
                  </label>
                  <input
                    id={`${id}-photo`}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={onPhoto}
                    disabled={uploading}
                    aria-describedby={`${id}-photo-note`}
                    className="sr-only"
                  />
                </span>
              </div>
              <p
                id={`${id}-photo-note`}
                className={`mt-3 text-[13px] font-medium ${logoError ? 'text-red-600' : 'text-brand-slate'}`}
              >
                {logoError || 'JPG, PNG or WebP, up to 2 MB.'}
              </p>
            </BrandField>
          </div>

          <BrandField label="Niche" error={errorFor('niche')} htmlFor={`${id}-niche`}>
            <input {...textProps('niche')} placeholder="e.g. Beauty and skincare" />
          </BrandField>
          <BrandField label="Platforms" hint="Pick at least one, then add a link for each." error={errorFor('platforms')} group>
            <div className="flex flex-wrap gap-2">
              {PLATFORMS.map((platform) => {
                const selected = values.platforms.includes(platform)
                return (
                  <button
                    key={platform}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      touch('platforms')
                      set('platforms')(
                        selected ? values.platforms.filter((p) => p !== platform) : [...values.platforms, platform],
                      )
                    }}
                    className={brandChip(selected)}
                  >
                    {platform}
                  </button>
                )
              })}
            </div>
          </BrandField>
          {/* One link field per selected platform, 16px under the pills. */}
          {links.selected.length > 0 && (
            <div className="!mt-4 space-y-4">
              {chooseUpfront && (
                <p className="flex items-start gap-2 rounded-xl bg-brand-lilac px-3.5 py-3 text-[13px] font-medium leading-5 text-brand-navy">
                  <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0" />
                  All your links will be visible on your profile. The one you switch on will be shown upfront.
                </p>
              )}
              {links.selected.map((platform) => {
                const key = `link-${platform}`
                const error = errorFor(key)
                const [label, placeholder] = LINK_FIELDS[platform]
                const isUpfront = platform === links.upfront
                const hasSwitch = chooseUpfront && links.filled.includes(platform)
                return (
                  <div key={platform} data-error={error ? 'true' : undefined} className="min-w-0">
                    <div className="mb-1 flex min-h-11 flex-wrap items-center justify-between gap-x-2">
                      <label htmlFor={`${id}-${key}`} className="text-sm font-bold text-brand-navy">
                        {label}
                      </label>
                      {hasSwitch && (
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isUpfront}
                          aria-label={`Show ${savedName(platform)} upfront`}
                          onClick={() => set('upfront')(platform)}
                          className={`inline-flex min-h-11 items-center gap-2 rounded-full text-[13px] font-semibold transition-colors duration-200 ease-in-out ${focusRing} ${
                            isUpfront ? 'text-brand-navy' : 'text-brand-slate'
                          }`}
                        >
                          Show upfront
                          <span
                            aria-hidden="true"
                            className={`relative h-6 w-10 shrink-0 rounded-full transition-colors duration-200 ease-in-out ${
                              isUpfront ? 'bg-brand-navy' : 'bg-brand-border'
                            }`}
                          >
                            <span
                              className={`absolute left-[3px] top-[3px] h-[18px] w-[18px] rounded-full bg-white shadow-[0_1px_2px_rgba(23,20,46,0.25)] transition-transform duration-200 ease-in-out ${
                                isUpfront ? 'translate-x-4' : ''
                              }`}
                            />
                          </span>
                        </button>
                      )}
                    </div>
                    <p className="mb-2 text-[13px] font-medium text-brand-slate">
                      {isUpfront
                        ? `Powers the "${visitButtonLabel(savedName(platform))}" button on your profile.`
                        : 'Shown as a link on your profile.'}
                    </p>
                    <input
                      id={`${id}-${key}`}
                      type="url"
                      inputMode="url"
                      autoComplete="url"
                      value={values.links[platform] ?? ''}
                      onChange={(e) => set('links')({ ...values.links, [platform]: e.target.value })}
                      onBlur={() => touch(key)}
                      aria-invalid={!!error}
                      placeholder={placeholder}
                      className={brandInput(error)}
                    />
                    {error && <p className="mt-1.5 text-sm font-medium text-red-600">{error}</p>}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </section>

      <section className="mt-8 border-t border-brand-border pt-8">
        <StepHeading step={2} title="Extras" sub="You can fill these in later." />
        <div className="space-y-7">
          <BrandField label="City" optional htmlFor={`${id}-city`}>
            <input {...textProps('city')} maxLength={MAX_CITY} autoComplete="address-level2" placeholder="e.g. Mumbai" />
          </BrandField>
          <BrandField
            label="Audience size"
            optional
            hint="Subscribers or followers on the platform you show upfront. Shown on your public page."
            error={errorFor('audienceSize')}
            htmlFor={`${id}-audienceSize`}
          >
            {/* Re-formatted on every change; the caret ends up at the end, after the last digit. */}
            <input
              id={`${id}-audienceSize`}
              inputMode="numeric"
              value={withIndianCommas(values.audienceSize)}
              onChange={(e) =>
                set('audienceSize')(e.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, MAX_AUDIENCE_DIGITS))
              }
              onBlur={() => touch('audienceSize')}
              aria-invalid={!!errorFor('audienceSize')}
              placeholder="e.g. 1,28,000"
              className={brandInput(errorFor('audienceSize'))}
            />
          </BrandField>
          <BrandField
            label="Bio"
            optional
            hint="Shown in the About section of your profile."
            error={errorFor('bio')}
            htmlFor={`${id}-bio`}
          >
            <textarea
              {...textProps('bio')}
              className={brandTextarea(errorFor('bio'))}
              rows={4}
              placeholder="What you make and who you'd like to work with."
            />
            <BrandCounter length={values.bio.length} max={MAX_BIO} />
          </BrandField>
        </div>
      </section>

      {saveError && <p className="mt-8 text-sm font-medium text-red-600">{saveError}</p>}

      {/* Pinned to the bottom of the screen on phones (fixed, like the applicant profile's
          save bar); a footer row inside the card from 768px up. The page adds bottom padding
          on phones so the bar never covers the last field. */}
      <div
        className={`fixed inset-x-0 bottom-0 z-20 border-t border-brand-border bg-white px-4 pb-safe pt-3 max-md:flex max-md:flex-col-reverse md:static md:flex md:items-center md:justify-between md:gap-4 md:bg-transparent md:px-0 md:!pb-0 md:pt-7 ${
          saveError ? 'md:mt-4' : 'md:mt-8'
        }`}
      >
        {footerNote ? (
          <p className="mt-2 text-center text-[13px] font-medium text-brand-slate md:mt-0 md:text-left md:text-sm">{footerNote}</p>
        ) : (
          <span className="hidden md:block" />
        )}
        <button type="submit" disabled={saving || uploading} className={saveButton}>
          {saving ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  )
}
