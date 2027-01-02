// Class strings for the brand look (navy and orange, Plus Jakarta Sans) used by the landing
// page, Find opportunities, job details, the profile page, the recruiter public page
// (/recruiters/:id), the recruiter profile form (/recruiter/onboarding, /recruiter/profile),
// My job listings (/recruiter/jobs, including drafts from the job_drafts table), View
// applicants (/recruiter/jobs/:id/applicants), Post an opportunity / Edit job
// (/recruiter/jobs/new, /recruiter/jobs/:id/edit), Find talent (/recruiter/talent, with
// bookmarks in the saved_candidates table), the candidate profile (/recruiter/candidates/:userId),
// Messages (/chat) and Notifications (/notifications). Initials avatars: BrandAvatar.jsx. The brand-* colours live in tailwind.config.js;
// brand form styles (inputs, pills, fields, segmented control) are in brandForm.jsx.

export const container = 'mx-auto w-full max-w-[1184px] px-4 md:px-6'
export const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-orange'
export const pill = `inline-flex h-12 items-center justify-center whitespace-nowrap rounded-full px-6 text-base font-bold transition-opacity duration-200 ease-in-out hover:opacity-90 ${focusRing}`
export const btnNavy = `${pill} bg-brand-navy text-white`
export const btnOrange = `${pill} bg-brand-orange text-brand-navy`
export const chip = 'inline-flex h-[30px] items-center rounded-full px-3 text-[13px] font-semibold'
export const eyebrow = 'text-[13px] font-bold uppercase tracking-[0.08em]'
export const sectionHeading = 'text-[30px] font-extrabold leading-tight tracking-[-0.025em] text-brand-navy md:text-[38px]'

// Pieces shared by the recruiter public page, My job listings and View applicants.
// On phones the 57px top bar and the tab bar come off the height, so short pages don't scroll.
export const pageRoot = 'min-h-screen max-md:min-h-[calc(100dvh-57px-var(--tab-bar))] bg-brand-bg font-brand text-brand-navy'
export const card = 'rounded-[20px] border border-brand-border bg-white'
export const backLinkClass = `inline-flex items-center gap-1.5 rounded text-base font-bold text-brand-rust hover:underline ${focusRing}`
export const outlinePill = `inline-flex h-11 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-brand-navy px-5 text-base font-bold text-brand-navy transition-colors duration-200 ease-in-out hover:bg-brand-navy hover:text-white ${focusRing}`
// Pop-up text, and its buttons: full width and stacked on phones, in a row on the right from 768px.
export const modalText = 'mt-3 text-base font-medium leading-[26px] text-brand-slate'
export const modalButtons = 'mt-6 flex flex-col-reverse gap-3 md:mt-7 md:flex-row md:justify-end'
export const modalOutline = `inline-flex h-12 shrink-0 items-center justify-center whitespace-nowrap rounded-full border border-brand-navy bg-white px-6 text-base font-bold text-brand-navy transition-colors duration-200 ease-in-out hover:bg-brand-navy hover:text-white ${focusRing}`
export const modalNavy = `${btnNavy} disabled:cursor-default disabled:opacity-50`
// A row of pills: one line that scrolls sideways edge to edge on phones, wrapping from 768px.
export const pillRow = 'pill-scroll -mx-4 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:flex-wrap md:overflow-visible md:p-0'
// Empty state: dashed card with an icon circle, a title and a line of text.
export const emptyCard = 'rounded-[20px] border border-dashed border-brand-haze bg-white px-6 py-14 text-center'
export const emptyIcon = 'mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand-lilac text-brand-navy'
// Tabs on My job listings and View applicants ("Open · 7").
export const tabPill = (active) =>
  `inline-flex h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-full border px-4 text-[15px] font-bold transition-colors duration-200 ease-in-out md:h-10 md:text-base ${focusRing} ${
    active ? 'border-brand-navy bg-brand-navy text-white' : 'border-brand-border bg-white text-brand-navy hover:border-brand-navy'
  }`
// Quiet text buttons on cards (Edit, Close listing, Reopen, Not a fit, Undo).
export const textButton = `whitespace-nowrap rounded font-bold text-brand-slate transition-colors duration-200 ease-in-out hover:text-brand-navy hover:underline ${focusRing}`
// Numbered section badge on the job form ("1 The role").
export const stepBadge =
  'flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-navy text-sm font-extrabold text-white'
// Round bookmark button on Find talent cards.
export const bookmarkButton = `flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-brand-border bg-white text-brand-navy transition-colors duration-200 ease-in-out hover:border-brand-navy ${focusRing}`
// An application's status as a chip (candidate profile, chat header): { label, className }.
const STATUS_CHIPS = {
  applied: { label: 'New', colours: 'bg-brand-peach/40 text-brand-rust' },
  viewed: { label: 'Viewed', colours: 'bg-brand-border text-brand-slate' },
  shortlisted: { label: 'Shortlisted', colours: 'bg-brand-green-bg text-brand-green' },
  not_selected: { label: 'Not selected', colours: 'bg-brand-border text-brand-slate' },
}
export function statusChip(status) {
  const chip = STATUS_CHIPS[status] ?? STATUS_CHIPS.viewed
  return {
    label: chip.label,
    className: `inline-flex h-7 shrink-0 items-center whitespace-nowrap rounded-full px-3 text-[13px] font-bold ${chip.colours}`,
  }
}
