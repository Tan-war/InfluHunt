import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import BackLink from '../../components/BackLink.jsx'
import RecruiterProfileForm, { PLATFORMS } from '../../components/RecruiterProfileForm.jsx'
import Toast, { useToast } from '../../components/Toast.jsx'
import { focusRing } from '../../components/brand/brandStyles.js'
import { useAuth } from '../../lib/auth.jsx'
import { saveRecruiterProfile } from '../../lib/recruiterProfiles.js'
import { track } from '../../lib/analytics.js'

// /recruiter/onboarding (first time) and /recruiter/profile (editing).
export default function RecruiterProfile({ onboarding = false }) {
  const navigate = useNavigate()
  // Behind RequireAuth role="recruiter", so the user and their rows have loaded.
  const { user, recruiterProfile, refreshProfile } = useAuth()
  const [toastVisible, showToast] = useToast()
  const meta = user.user_metadata ?? {}
  // A saved platform that isn't one of the pills was typed under "Other": select Other
  // and put the name back in its text box.
  const savedPlatforms = recruiterProfile?.platforms ?? []
  const typedPlatform = savedPlatforms.find((p) => !PLATFORMS.includes(p))
  // Links are saved by platform name; a typed platform's link goes back under "Other".
  // Profiles saved before per-platform links have only primary_link: it goes under their
  // first platform.
  const savedLinks = recruiterProfile?.platform_links ?? {}
  const links = {}
  for (const p of savedPlatforms) {
    const key = p === typedPlatform ? 'Other' : p
    if (savedLinks[p]) links[key] = savedLinks[p]
  }
  if (Object.keys(savedLinks).length === 0 && savedPlatforms[0] && recruiterProfile?.primary_link) {
    links[savedPlatforms[0] === typedPlatform ? 'Other' : savedPlatforms[0]] = recruiterProfile.primary_link
  }
  // Google's name and photo fill in until they've saved their own.
  const [initial] = useState(() => ({
    displayName: recruiterProfile?.display_name || meta.full_name || meta.name || '',
    brandName: recruiterProfile?.brand_name ?? '',
    logoUrl: recruiterProfile?.logo_url || meta.avatar_url || meta.picture || '',
    niche: recruiterProfile?.niche ?? '',
    platforms: [
      ...savedPlatforms.filter((p) => PLATFORMS.includes(p) && !(p === 'Other' && typedPlatform)),
      ...(typedPlatform ? ['Other'] : []),
    ],
    otherPlatform: typedPlatform ?? '',
    links,
    bio: recruiterProfile?.bio ?? '',
    city: recruiterProfile?.city ?? '',
    audienceSize: recruiterProfile?.audience_size ? String(recruiterProfile.audience_size) : '',
  }))
  const firstTime = !recruiterProfile?.profile_completed

  async function handleSubmit(fields) {
    if (!(await saveRecruiterProfile(user.id, fields))) return false
    if (firstTime) track('recruiter_profile_completed')
    await refreshProfile()
    if (onboarding) navigate('/recruiter/jobs/new', { replace: true })
    else showToast()
    return true
  }

  return (
    <div className="min-h-screen bg-brand-bg font-brand text-brand-navy">
      {/* Bottom padding on phones keeps the last fields clear of the pinned save bar. */}
      <div className="mx-auto w-full max-w-[864px] px-4 pb-32 pt-5 md:px-6 md:pb-20 md:pt-10 web:pt-12">
        {!onboarding && (
          <BackLink
            fallback="/recruiter/jobs"
            className={`mb-6 max-md:hidden inline-flex items-center gap-1.5 rounded text-base font-bold text-brand-rust hover:underline ${focusRing}`}
          />
        )}
        <h1 className="text-[26px] font-extrabold leading-[1.1] tracking-[-0.03em] text-brand-navy md:text-[36px] web:text-[52px] web:leading-[1.05] web:tracking-[-0.035em]">
          {onboarding ? 'Set up your recruiter profile' : 'Your recruiter profile'}
        </h1>
        <p className="mt-1.5 text-[15px] font-medium leading-6 md:mt-3 md:text-[17px] md:leading-[26px] text-brand-slate">
          Applicants see this when they look at your gigs.
        </p>

        <div className="mt-4 rounded-[20px] border border-brand-border bg-white p-4 md:mt-7 md:p-8">
          <RecruiterProfileForm
            userId={user.id}
            initial={initial}
            email={user.email}
            emailHint={`${
              user.app_metadata?.provider === 'google' ? 'Signed in with Google' : 'Signed in with email'
            }. Never shown to applicants.`}
            submitLabel={onboarding ? 'Save and post a job' : 'Save changes'}
            footerNote={onboarding ? 'You can edit this any time.' : undefined}
            onSubmit={handleSubmit}
          />
        </div>
      </div>

      {/* The toast keeps the app's usual font and colours, as on the other brand pages. */}
      <div className="font-sans text-ink">
        <Toast show={toastVisible}>Saved</Toast>
      </div>
    </div>
  )
}
