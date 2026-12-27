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
  // Google's name and photo fill in until they've saved their own.
  const [initial] = useState(() => ({
    displayName: recruiterProfile?.display_name || meta.full_name || meta.name || '',
    brandName: recruiterProfile?.brand_name ?? '',
    primaryLink: recruiterProfile?.primary_link ?? '',
    logoUrl: recruiterProfile?.logo_url || meta.avatar_url || meta.picture || '',
    niche: recruiterProfile?.niche ?? '',
    platforms: [
      ...savedPlatforms.filter((p) => PLATFORMS.includes(p) && !(p === 'Other' && typedPlatform)),
      ...(typedPlatform ? ['Other'] : []),
    ],
    otherPlatform: typedPlatform ?? '',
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
      <div className="mx-auto w-full max-w-[864px] px-6 pb-36 pt-12 sm:pb-20">
        {!onboarding && (
          <BackLink
            fallback="/recruiter/jobs"
            className={`mb-6 inline-flex items-center gap-1.5 rounded text-base font-bold text-brand-rust hover:underline ${focusRing}`}
          />
        )}
        <h1 className="text-[36px] font-extrabold leading-[1.05] tracking-[-0.035em] text-brand-navy md:text-[52px]">
          {onboarding ? 'Set up your recruiter profile' : 'Your recruiter profile'}
        </h1>
        <p className="mt-3 text-[17px] font-medium leading-[26px] text-brand-slate">
          Applicants see this when they look at your gigs.
        </p>

        <div className="mt-7 rounded-[20px] border border-brand-border bg-white p-5 sm:p-8">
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
