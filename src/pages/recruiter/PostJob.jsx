import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import BackLink from '../../components/BackLink.jsx'
import JobForm, { jobToForm } from '../../components/JobForm.jsx'
import Modal from '../../components/Modal.jsx'
import Spinner from '../../components/Spinner.jsx'
import { backLinkClass, btnNavy, container, outlinePill, pageRoot } from '../../components/brand/brandStyles.js'
import { useAuth } from '../../lib/auth.jsx'
import { createJob, fetchJob, updateJob } from '../../lib/jobs.js'
import { deleteDraft, fetchDraft, saveDraft } from '../../lib/jobDrafts.js'
import { track } from '../../lib/analytics.js'

// /recruiter/jobs/new (?draft=<id> continues a draft) and /recruiter/jobs/:id/edit
// (?reopen=1: editing a closed listing before reopening it).
const column = container

export default function PostJob() {
  const { id } = useParams() // set when editing
  const [params] = useSearchParams()
  const draftId = id ? null : params.get('draft')
  const reopening = !!id && params.get('reopen') === '1'
  const navigate = useNavigate()
  const { user, recruiterProfile } = useAuth()
  // Phones have the back bar instead (BackBar.jsx).
  const backLink = <BackLink to="/recruiter/jobs" label="My job listings" className={`${backLinkClass} max-md:hidden`} chevron />
  const [initial, setInitial] = useState(() => (id || draftId ? undefined : jobToForm(null)))
  const [published, setPublished] = useState(false)

  const startedRef = useRef(false)
  useEffect(() => {
    if (id || startedRef.current) return
    startedRef.current = true
    track('job_post_started')
  }, [id])

  // Editing: load the job; only its owner can edit it.
  useEffect(() => {
    if (!id) return
    let active = true
    fetchJob(id)
      .then((job) => active && setInitial(job && job.recruiter_id === user.id ? jobToForm(job) : null))
      .catch(() => active && setInitial(null))
    return () => {
      active = false
    }
  }, [id, user.id])

  // Continuing a draft: load it; only its owner can (the database hides everyone else's).
  useEffect(() => {
    if (!draftId) return
    let active = true
    fetchDraft(draftId)
      .then((draft) => active && setInitial(draft ? jobToForm(draft.fields) : null))
      .catch(() => active && setInitial(null))
    return () => {
      active = false
    }
  }, [draftId])

  async function handleSaveDraft(fields) {
    try {
      await saveDraft(user.id, fields, draftId)
      navigate('/recruiter/jobs?tab=drafts', { state: { toast: 'Draft saved' } })
      return true
    } catch (error) {
      console.error('[InfluHunt] Saving the draft failed', error)
      return false
    }
  }

  async function handleSubmit(fields) {
    try {
      if (id) {
        // Reopening: the form has already checked that the new closing date is in the future.
        await updateJob(id, reopening ? { ...fields, closed_at: null } : fields)
        track('job_edited', { job_id: id })
        if (reopening) track('job_reopened', { job_id: id, edited: true })
        navigate('/recruiter/jobs', { state: { toast: reopening ? 'Listing reopened' : 'Changes saved' } })
      } else {
        // contact_email is never shown to applicants; it's where new-applicant emails go
        // (the column is required), so it's the recruiter's sign-in email.
        const jobId = await createJob({ ...fields, recruiter_id: user.id, contact_email: recruiterProfile?.email || user.email })
        track('job_published', { job_id: jobId })
        // Posted: the draft it came from is done.
        if (draftId) await deleteDraft(draftId).catch(() => {})
        setPublished(true)
      }
      return true
    } catch (error) {
      console.error('[InfluHunt] Saving the job failed', error)
      return false
    }
  }

  if (initial === undefined) {
    return (
      <div className={pageRoot}>
        <Spinner />
      </div>
    )
  }
  if (initial === null) {
    return (
      <div className={pageRoot}>
        <div className={`${column} pb-20 pt-10`}>
          {backLink}
          <h1 className="mt-5 text-[28px] font-extrabold tracking-[-0.02em]">This job isn't available</h1>
        </div>
      </div>
    )
  }

  return (
    <div className={pageRoot}>
      {/* Bottom padding on phones keeps the last card clear of the pinned action bar. */}
      <div className={`${column} pb-44 pt-4 md:pb-20 md:pt-10`}>
        {/* No My job listings link on Post an opportunity; Edit job keeps it. */}
        {id && backLink}
        {/* On phones the back bar shows the title. */}
        <h1 className="text-[34px] font-extrabold leading-[1.1] tracking-[-0.03em] max-md:sr-only md:mt-5 md:text-[36px] web:text-[48px] web:leading-none">
          {id ? 'Edit job' : 'Post an opportunity'}
        </h1>
        {id && (
          <p className="text-[15px] font-medium text-brand-slate md:mt-2.5 md:text-base">Applicants who already applied won't be notified of changes.</p>
        )}
        {reopening && <p className="mt-2 text-base font-bold text-brand-navy">Pick a new closing date to reopen this listing.</p>}
        <div className={id ? 'mt-4 md:mt-9' : 'md:mt-8'}>
          <JobForm
            initial={initial}
            submitLabel={id ? 'Save changes' : 'Publish'}
            onSubmit={handleSubmit}
            onSaveDraft={id ? undefined : handleSaveDraft}
            recruiter={recruiterProfile}
          />
        </div>
      </div>

      {published && (
        <Modal brand title="Your opportunity is live 🎉" onClose={() => navigate('/recruiter/jobs', { replace: true })}>
          <p className="mt-3 text-base font-medium leading-[26px] text-brand-slate">Applicants can find it on InfluHunt now.</p>
          <div className="mt-7 flex flex-col-reverse gap-3 md:flex-row md:justify-end">
            <button type="button" onClick={() => navigate('/recruiter/talent', { replace: true })} className={`${outlinePill} h-12 px-6`}>
              Find talent
            </button>
            <button type="button" onClick={() => navigate('/recruiter/jobs', { replace: true })} className={btnNavy}>
              View my job listings
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
