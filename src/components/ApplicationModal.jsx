import ApplicationTracker from './ApplicationTracker.jsx'
import Modal from './Modal.jsx'
import CreatorChatLink from './chat/CreatorChatLink.jsx'

// "Your application" pop-up for applicants, on job details and Find opportunities:
// the job, how far the application has got, their one-line note and the chat link.
export default function ApplicationModal({ job, application, onClose }) {
  const status = application?.status ?? 'applied'
  return (
    <Modal title="Your application" onClose={onClose} closeOnBackdrop closeButton>
      <div className="mt-5 flex items-center gap-3.5">
        {job.logo_url ? (
          <img src={job.logo_url} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
        ) : (
          <span
            aria-hidden="true"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-peach text-[22px] font-extrabold text-brand-navy"
          >
            {job.brand_name.charAt(0).toUpperCase()}
          </span>
        )}
        <div className="min-w-0">
          <p className="break-words text-lg font-extrabold leading-6 tracking-[-0.01em] text-brand-navy">{job.title}</p>
          <p className="truncate text-[15px] font-medium text-brand-slate">{job.brand_name}</p>
        </div>
      </div>

      <div className="mt-6 border-t border-brand-border pt-6">
        <ApplicationTracker status={status} />
      </div>

      {application?.pitch && (
        <div className="mt-5">
          <p className="text-sm font-bold text-brand-slate">Your note</p>
          <p className="mt-1 break-words text-base font-medium leading-6 text-brand-navy">“{application.pitch}”</p>
        </div>
      )}
      <CreatorChatLink recruiterId={job.recruiter_id} status={status} />
    </Modal>
  )
}
