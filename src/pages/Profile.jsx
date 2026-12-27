import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import BackLink from '../components/BackLink.jsx'
import Modal from '../components/Modal.jsx'
import Toast, { useToast } from '../components/Toast.jsx'
import ProfileForm from '../components/ProfileForm.jsx'
import { btnPrimary, btnText } from '../components/ui.js'
import { focusRing } from '../components/brand/brandStyles.js'
import { useAuth } from '../lib/auth.jsx'
import { rowToForm, saveProfileRow } from '../lib/profiles.js'
import { safeNext } from '../lib/redirect.js'
import { track } from '../lib/analytics.js'

export default function Profile() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  // Behind RequireAuth, so the user and their profiles row have loaded.
  const { user, profile, refreshProfile } = useAuth()
  const [initial] = useState(() => rowToForm(profile, user))
  const [toastVisible, showToast] = useToast()
  const [deleteStep, setDeleteStep] = useState(null) // null | 'confirm' | 'unavailable'

  const emailHint = user.app_metadata?.provider === 'google' ? 'Signed in with Google' : 'Signed in with email'

  // Where to go after saving: set by Apply now (/jobs/<id>?apply=1) or by first sign-in.
  // Kept in the URL, so it survives a reload.
  const next = params.get('next') ? safeNext(params.get('next')) : null
  const submitLabel = !next ? 'Save changes' : next.includes('apply=1') ? 'Save and apply' : 'Save and continue'

  async function handleSubmit(fields) {
    if (!(await saveProfileRow(user.id, fields))) return false
    track('profile_completed', { first_time: !profile?.profile_completed })
    await refreshProfile()
    // Back to the job (which carries on applying because of ?apply=1) or onward.
    if (next) navigate(next, { replace: true })
    else showToast()
    return true
  }

  function handleDelete() {
    // TODO(backend): call the account deletion API here, then clear local data
    // (profile, applications) and sign out. There is no backend yet, so nothing
    // is deleted; the modal says so instead of pretending.
    console.warn('[InfluHunt] Account deletion is not implemented yet.')
    setDeleteStep('unavailable')
  }

  return (
    <div className="min-h-screen bg-brand-bg font-brand text-brand-navy">
      {/* Bottom padding on phones keeps the last fields clear of the pinned save bar. */}
      <div className="mx-auto w-full max-w-[744px] px-6 pb-28 pt-10 sm:pb-20">
        <BackLink
          className={`inline-flex items-center gap-1.5 rounded text-base font-bold text-brand-rust hover:underline ${focusRing}`}
        />
        <h1 className="mt-6 text-[38px] font-extrabold leading-[1.05] tracking-[-0.035em] text-brand-navy md:text-[52px]">
          Your profile
        </h1>
        <p className="mt-3.5 text-[17px] font-medium leading-[26px] text-brand-slate">
          Creators on InfluHunt can find you and see this profile. Your email and phone number are never shown.
        </p>

        <div className="mt-7 rounded-[20px] border border-brand-border bg-white p-5 sm:p-8">
          <ProfileForm
            initial={initial}
            sessionEmail={user.email}
            emailHint={emailHint}
            submitLabel={submitLabel}
            onSubmit={handleSubmit}
            onFirstEdit={() => track('profile_started')}
          />
        </div>

        {profile?.profile_completed && (
          <div className="mt-6">
            <button
              type="button"
              onClick={() => setDeleteStep('confirm')}
              className={`whitespace-nowrap rounded text-sm font-semibold text-brand-rust underline transition-colors duration-200 ease-in-out hover:text-brand-navy ${focusRing}`}
            >
              Delete my account
            </button>
          </div>
        )}
      </div>

      {/* Not restyled yet: the pop-ups and toast keep the app's system font and colours. */}
      <div className="font-sans text-ink">
        {deleteStep === 'confirm' && (
          <Modal title="Delete your account?" onClose={() => setDeleteStep(null)}>
            <p className="text-muted">This deletes your profile and applications. This can't be undone.</p>
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" onClick={() => setDeleteStep(null)} className={btnText}>
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="inline-flex items-center justify-center rounded-full bg-red-600 px-6 py-3 text-base font-medium text-white transition-opacity duration-200 ease-in-out hover:opacity-90"
              >
                Delete
              </button>
            </div>
          </Modal>
        )}

        {deleteStep === 'unavailable' && (
          <Modal title="Not available yet" onClose={() => setDeleteStep(null)}>
            <p className="text-muted">Deleting accounts isn't ready yet. Nothing has been deleted.</p>
            <div className="mt-6 flex justify-end">
              <button type="button" onClick={() => setDeleteStep(null)} className={`${btnPrimary} w-full sm:w-auto`}>
                OK
              </button>
            </div>
          </Modal>
        )}

        <Toast show={toastVisible}>Saved</Toast>
      </div>
    </div>
  )
}
