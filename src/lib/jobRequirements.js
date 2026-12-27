// What a job needs before it can be posted: the job form's rules, in one place. The job form
// (Ready to publish checklist, action bar count, errors) and the draft cards on My job
// listings both count from here, so they always agree.

// Deadlines are in India time. No time picked = 11:59 PM that day.
export const IST = '+05:30'
export const DEFAULT_TIME = '23:59'
export const applyByIso = (date, time) => `${date}T${time || DEFAULT_TIME}:00${IST}`

// A moment as India date 'YYYY-MM-DD' and time 'HH:mm'. Built from parts, so it doesn't
// depend on how a locale happens to format dates.
export function inIndia(date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  )
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` }
}
export const todayInIndia = () => inIndia(new Date()).date

// Stored apply_by → the date and time fields (time left blank when it's the 11:59 PM default).
function splitApplyBy(iso) {
  if (!iso) return { date: '', time: '' }
  const { date, time } = inIndia(new Date(iso))
  return { date, time: time === DEFAULT_TIME ? '' : time }
}

export const MAX_ABOUT = 1000

// A jobs row (or nothing, for a new job) → form values.
export function jobToForm(job) {
  const { date, time } = splitApplyBy(job?.apply_by)
  return {
    title: job?.title ?? '',
    jobType: job?.job_type ?? '',
    experience: job?.experience_required ?? '',
    applyDate: date,
    applyTime: time,
    payType: job?.pay_type ?? 'per_month',
    payAmount: job?.pay_amount ? String(job.pay_amount) : '',
    locationType: job?.location_type ?? '',
    city: job?.city ?? '',
    about: job?.about_role ?? '',
    learn: job?.what_you_learn ?? '',
    skills: job?.skills ?? [],
    tools: job?.tools ?? [],
    platforms: job?.platforms ?? [],
  }
}

export function validate(v) {
  const errors = {}
  if (!v.title.trim()) errors.title = 'Add the job role, e.g. Video editor'
  if (!v.jobType) errors.jobType = 'Pick a job type'
  if (!v.experience) errors.experience = 'Pick the experience you need'
  if (v.payType !== 'unpaid' && !(Number(v.payAmount) > 0)) errors.payAmount = 'Add the amount in rupees, or choose Unpaid'
  if (!v.locationType) errors.locationType = 'Pick where the work happens'
  else if (v.locationType !== 'remote' && !v.city.trim()) errors.city = 'Add the city'
  if (!v.applyDate) errors.applyBy = 'Pick the last day to apply'
  else if (new Date(applyByIso(v.applyDate, v.applyTime)) <= new Date()) errors.applyBy = 'Pick a date and time in the future'
  if (!v.about.trim()) errors.about = 'Tell applicants what the role is about'
  else if (v.about.length > MAX_ABOUT) errors.about = 'Keep it under 1,000 characters'
  if (v.skills.length === 0) errors.skills = 'Add at least one skill'
  if (v.platforms.length === 0) errors.platforms = 'Pick at least one platform'
  return errors
}

// The nine required details, in checklist order. field: the data-field wrapper to jump to;
// errors: the validate() keys that mean it isn't done yet.
export const REQUIRED = [
  { field: 'title', label: 'Job role', errors: ['title'] },
  { field: 'jobType', label: 'Job type', errors: ['jobType'] },
  { field: 'experience', label: 'Experience', errors: ['experience'] },
  { field: 'pay', label: 'Pay', errors: ['payAmount'] },
  { field: 'location', label: 'Location', errors: ['locationType', 'city'] },
  { field: 'applyBy', label: 'Closing date', errors: ['applyBy'] },
  { field: 'about', label: 'About the role', errors: ['about'] },
  { field: 'skills', label: 'At least one skill', errors: ['skills'] },
  { field: 'platforms', label: 'Platforms', errors: ['platforms'] },
]

// One source for the checklist, its bar and the action bar count.
export const requiredStatus = (errors) => REQUIRED.map((item) => ({ ...item, done: item.errors.every((key) => !errors[key]) }))

// A draft's stored fields → the same nine items the form's checklist shows, with done. Opened
// the way PostJob.jsx opens a draft, so the card and the form give the same count. reason, on two items that aren't done: 'past' when the
// closing date has passed, 'tooLong' when About the role is over the limit.
export function draftStatus(fields) {
  const values = jobToForm(fields ?? {})
  return requiredStatus(validate(values)).map((item) => {
    if (item.done) return item
    if (item.field === 'applyBy' && values.applyDate) return { ...item, reason: 'past' }
    if (item.field === 'about' && values.about.length > MAX_ABOUT) return { ...item, reason: 'tooLong' }
    return item
  })
}
