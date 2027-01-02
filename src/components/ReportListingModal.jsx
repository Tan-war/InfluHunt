import { useId, useState } from 'react'
import Modal from './Modal.jsx'
import { brandTextarea } from './brand/brandForm.jsx'
import { btnNavy, focusRing, modalButtons, modalNavy, modalOutline, modalText } from './brand/brandStyles.js'
import { addReport } from '../lib/storage.js'

const REASONS = ['Fake or scam', 'Asks me to pay', 'Inappropriate content', 'Other']
const NOTE_MAX = 300

export default function ReportListingModal({ jobId, onClose }) {
  const id = useId()
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [sent, setSent] = useState(false)

  function handleSubmit(e) {
    e.preventDefault()
    if (!reason) return
    addReport({ jobId, reason, note: note.trim() })
    setSent(true)
  }

  if (sent) {
    return (
      <Modal title="Report sent" onClose={onClose}>
        <p className={modalText}>Thanks. We'll review this listing.</p>
        <div className={modalButtons}>
          <button type="button" onClick={onClose} className={btnNavy}>
            Done
          </button>
        </div>
      </Modal>
    )
  }

  return (
    <Modal title="Report this listing" onClose={onClose}>
      <form onSubmit={handleSubmit} className="mt-5">
        <fieldset>
          <legend className="mb-1 text-sm font-bold text-brand-navy md:mb-2">What's wrong?</legend>
          <div className="md:space-y-2">
            {REASONS.map((option) => (
              <label key={option} className="flex cursor-pointer items-center gap-2.5 text-base font-medium text-brand-navy max-md:min-h-[44px]">
                <input
                  type="radio"
                  name={`${id}-reason`}
                  value={option}
                  checked={reason === option}
                  onChange={() => setReason(option)}
                  className={`h-5 w-5 shrink-0 accent-brand-navy ${focusRing}`}
                />
                {option}
              </label>
            ))}
          </div>
        </fieldset>

        <label htmlFor={`${id}-note`} className="mb-2 mt-5 block text-sm font-bold text-brand-navy">
          Anything else? <span className="font-medium text-brand-slate">(optional)</span>
        </label>
        <textarea
          id={`${id}-note`}
          rows={3}
          maxLength={NOTE_MAX}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Tell us a bit more."
          className={brandTextarea(false)}
        />
        <p className="mt-1.5 text-right text-[13px] font-medium text-brand-slate">
          {note.length}/{NOTE_MAX}
        </p>

        <div className={modalButtons}>
          <button type="button" onClick={onClose} className={modalOutline}>
            Cancel
          </button>
          <button type="submit" disabled={!reason} className={modalNavy}>
            Send report
          </button>
        </div>
      </form>
    </Modal>
  )
}
