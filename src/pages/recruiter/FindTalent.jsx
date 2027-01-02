import { useEffect, useId, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Bookmark, ChevronDown, Search, SearchX, SlidersHorizontal, Users, X } from 'lucide-react'
import BottomSheet from '../../components/BottomSheet.jsx'
import Spinner from '../../components/Spinner.jsx'
import Toast, { useToast } from '../../components/Toast.jsx'
import { ROLES } from '../../components/ProfileForm.jsx'
import { brandChip } from '../../components/brand/brandForm.jsx'
import {
  bookmarkButton,
  btnNavy,
  card,
  container,
  emptyCard,
  emptyIcon,
  focusRing,
  outlinePill,
  pageRoot,
  pillRow,
} from '../../components/brand/brandStyles.js'
import { EXPERIENCE_LEVELS, JOB_TYPES, experienceLabel, jobTypeLabel } from '../../lib/jobs.js'
import {
  fetchSavedCandidateIds,
  fetchSkillOptions,
  saveCandidate,
  searchCandidates,
  unsaveCandidate,
} from '../../lib/candidates.js'
import { messagePath } from '../../lib/chat/chatService.js'
import { track } from '../../lib/analytics.js'

const NO_FILTERS = { skills: [], creatorType: '', jobType: '', experience: '' }
const CREATOR_TYPES = ROLES.filter((role) => role !== 'Other').map((role) => ({ value: role, label: role }))
const SORTS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'experience', label: 'Most experience first' },
]
const sameText = (a, b) => a.toLowerCase() === b.toLowerCase()
// What the phone Filters button counts (creator type has its own chips in the band).
const sheetCount = (f) => f.skills.length + [f.jobType, f.experience].filter(Boolean).length
const filterCount = (f) => sheetCount(f) + (f.creatorType ? 1 : 0)

// Search, filters, sort and "saved only" live in the URL (q, skill, type, job, exp, sort,
// saved), so Back brings them back.
function stateFromParams(params) {
  const pick = (param, list) => (list.some((item) => item.value === params.get(param)) ? params.get(param) : '')
  return {
    filters: {
      skills: params.getAll('skill').filter(Boolean).slice(0, 20),
      creatorType: pick('type', CREATOR_TYPES),
      jobType: pick('job', JOB_TYPES),
      experience: pick('exp', EXPERIENCE_LEVELS),
    },
    sort: params.get('sort') === 'experience' ? 'experience' : 'newest',
    savedOnly: params.get('saved') === '1',
  }
}

function toParams({ query, filters, sort, savedOnly }) {
  const next = new URLSearchParams()
  if (query) next.set('q', query)
  filters.skills.forEach((skill) => next.append('skill', skill))
  if (filters.creatorType) next.set('type', filters.creatorType)
  if (filters.jobType) next.set('job', filters.jobType)
  if (filters.experience) next.set('exp', filters.experience)
  if (sort === 'experience') next.set('sort', 'experience')
  if (savedOnly) next.set('saved', '1')
  return next
}

// Last results, so coming back from a profile shows them (and any "Load more" pages) at once.
let cache = null // { key, rows, hasMore }

const controlClass = `flex h-[52px] w-full items-center rounded-[14px] border border-brand-border bg-white pl-5 pr-11 text-left text-[17px] font-medium text-brand-navy outline-none transition-colors duration-200 ease-in-out hover:border-brand-navy focus:border-brand-navy ${focusRing}`
const filterLabel = 'mb-2 block text-sm font-bold text-brand-slate'

function FilterSelect({ label, value, options, onChange, anyLabel = 'Any' }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className={filterLabel}>
        {label}
      </label>
      <span className="relative block">
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={`${controlClass} appearance-none`}>
          {anyLabel && <option value="">{anyLabel}</option>}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown size={18} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-brand-navy" />
      </span>
    </div>
  )
}

// Skills multi-select: a button that opens a checklist.
function SkillsMenu({ options, selected, onToggle }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const labelId = useId()

  useEffect(() => {
    if (!open) return
    const onDown = (e) => {
      if (!ref.current?.contains(e.target)) setOpen(false)
    }
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={ref} className="relative">
      <span id={labelId} className={filterLabel}>
        Skills
      </span>
      <button
        type="button"
        aria-expanded={open}
        aria-labelledby={labelId}
        aria-describedby={`${labelId}-value`}
        onClick={() => setOpen((o) => !o)}
        className={`${controlClass} relative`}
      >
        <span id={`${labelId}-value`} className="truncate">
          {selected.length ? `${selected.length} selected` : 'Any'}
        </span>
        <ChevronDown size={18} className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2" />
      </button>
      {open && (
        <div className="absolute left-0 z-20 mt-2 max-h-72 w-72 max-w-[calc(100vw-48px)] overflow-y-auto rounded-[14px] border border-brand-border bg-white p-2 shadow-[0_8px_24px_rgba(23,20,46,0.08)]">
          {options.length === 0 ? (
            <p className="px-2 py-1.5 text-[15px] font-medium text-brand-slate">No skills listed yet.</p>
          ) : (
            options.map((skill) => (
              <label
                key={skill}
                className="flex cursor-pointer items-center gap-2.5 rounded-[10px] px-2 py-2 text-[15px] font-medium text-brand-navy transition-colors duration-200 ease-in-out hover:bg-brand-bg"
              >
                <input
                  type="checkbox"
                  checked={selected.some((s) => sameText(s, skill))}
                  onChange={() => onToggle(skill)}
                  className={`h-4 w-4 shrink-0 accent-brand-navy ${focusRing}`}
                />
                {skill}
              </label>
            ))
          )}
        </div>
      )}
    </div>
  )
}

function ChipGroup({ label, options, isSelected, onToggle, emptyText }) {
  const labelId = useId()
  return (
    <div role="group" aria-labelledby={labelId}>
      <p id={labelId} className="mb-2.5 text-sm font-bold text-brand-navy">
        {label}
      </p>
      {options.length === 0 ? (
        <p className="text-[15px] font-medium text-brand-slate">{emptyText}</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={isSelected(option.value)}
              onClick={() => onToggle(option.value)}
              className={brandChip(isSelected(option.value))}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// The filters as chip groups, for the phone bottom sheet. Works on a draft until Apply.
function FilterSheet({ initial, skillOptions, onApply, onClose }) {
  const [draft, setDraft] = useState(initial)
  const single = (key) => (value) => setDraft((d) => ({ ...d, [key]: d[key] === value ? '' : value }))

  return (
    <BottomSheet
      brand
      title="Filter and sort"
      onClose={onClose}
      footer={
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setDraft((d) => ({ ...d, skills: [], jobType: '', experience: '', sort: 'newest' }))}
            className={`${outlinePill} h-12`}
          >
            Clear all
          </button>
          <button type="button" onClick={() => onApply(draft)} className={`${btnNavy} flex-1`}>
            Show creators
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        <ChipGroup
          label="Skills"
          options={skillOptions.map((skill) => ({ value: skill, label: skill }))}
          isSelected={(skill) => draft.skills.some((s) => sameText(s, skill))}
          onToggle={(skill) => setDraft((d) => ({ ...d, skills: toggleSkill(d.skills, skill) }))}
          emptyText="No skills listed yet."
        />
        <ChipGroup label="Open to job type" options={JOB_TYPES} isSelected={(v) => draft.jobType === v} onToggle={single('jobType')} />
        <ChipGroup
          label="Experience"
          options={EXPERIENCE_LEVELS}
          isSelected={(v) => draft.experience === v}
          onToggle={single('experience')}
        />
        <ChipGroup
          label="Sort by"
          options={SORTS}
          isSelected={(v) => draft.sort === v}
          onToggle={(v) => setDraft((d) => ({ ...d, sort: v }))}
        />
      </div>
    </BottomSheet>
  )
}

const toggleSkill = (skills, skill) =>
  skills.some((s) => sameText(s, skill)) ? skills.filter((s) => !sameText(s, skill)) : [...skills, skill]

// The same person always gets the same colour behind their initial.
const AVATAR_COLOURS = ['bg-brand-lilac', 'bg-brand-peach', 'bg-brand-green-bg', 'bg-brand-peach/40', 'bg-brand-haze/60']
const colourFor = (id = '') => AVATAR_COLOURS[[...id].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % AVATAR_COLOURS.length]

function CreatorAvatar({ id, url, name }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [url])
  return (
    <span className={`flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full max-md:h-14 max-md:w-14 ${colourFor(id)}`}>
      {url && !failed ? (
        // no-referrer: Google photo URLs can refuse requests that carry a referrer.
        <img src={url} alt="" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="h-full w-full object-cover" />
      ) : (
        <span aria-hidden="true" className="text-2xl font-extrabold text-brand-navy">
          {((name || '').trim()[0] ?? '?').toUpperCase()}
        </span>
      )}
    </span>
  )
}

const creatorTypes = (roles = [], roleOther = '') =>
  roles.map((role) => (role === 'Other' && roleOther ? roleOther : role)).join(' · ')
const experienceText = (level) => (level === 'fresher' ? 'Fresher' : level ? `${experienceLabel(level)} experience` : '')

function CandidateCard({ candidate: c, saved, onToggleSave }) {
  const name = c.full_name ?? ''
  const meta = [c.city?.trim(), experienceText(c.experience_level)].filter(Boolean).join(' · ')
  const openTo = (c.job_types ?? []).map(jobTypeLabel).filter(Boolean)
  return (
    <li className={`${card} flex flex-col p-4 md:p-5 web:p-7`}>
      <div className="flex items-start gap-3 web:gap-4">
        <span className="web:self-center">
          <CreatorAvatar id={c.id} url={c.avatar_url} name={name} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="break-words text-lg font-extrabold leading-tight tracking-[-0.01em] text-brand-navy web:text-[22px]">
            {name}
            {c.is_just_starting && (
              <>
                {' '}
                <span className="inline-flex h-6 translate-y-[-2px] items-center whitespace-nowrap rounded-full bg-brand-peach/40 px-2 align-middle text-[13px] font-bold tracking-normal text-brand-rust">
                  New creator
                </span>
              </>
            )}
          </h2>
          {c.roles?.length > 0 && <p className="mt-0.5 text-[15px] font-bold leading-snug web:text-[17px] text-brand-navy">{creatorTypes(c.roles, c.role_other)}</p>}
          {meta && <p className="mt-0.5 text-[15px] font-medium text-brand-slate">{meta}</p>}
        </div>
        <button
          type="button"
          onClick={onToggleSave}
          aria-pressed={saved}
          aria-label={saved ? `Remove ${name} from saved` : `Save ${name}`}
          className={bookmarkButton}
        >
          <Bookmark size={18} className={saved ? 'fill-brand-navy' : ''} aria-hidden="true" />
        </button>
      </div>

      {c.bio && <p className="mt-3 line-clamp-3 break-words text-[15px] font-medium web:mt-4 web:text-[16px] leading-[1.6] text-brand-navy">{c.bio}</p>}

      {c.skills?.length > 0 && (
        <ul className="mt-3.5 flex flex-wrap gap-2" aria-label="Top skills">
          {c.skills.slice(0, 3).map((skill) => (
            <li
              key={skill}
              className="inline-flex h-7 max-w-full items-center whitespace-nowrap rounded-full bg-brand-lilac px-3 text-sm font-bold text-brand-navy"
            >
              <span className="truncate">{skill}</span>
            </li>
          ))}
        </ul>
      )}

      {openTo.length > 0 && (
        <p className="mt-3.5 text-[15px] text-brand-slate web:text-base">
          <span className="font-bold text-brand-navy">Open to:</span> <span className="font-medium">{openTo.join(', ')}</span>
        </p>
      )}

      <div className="mt-auto pt-4 web:pt-5">
        <div className="flex gap-2.5 border-t border-brand-border pt-4 web:pt-5">
          <Link to={`/recruiter/candidates/${c.id}`} state={{ source: 'talent' }} className={`${outlinePill} h-11 shrink px-3 text-[15px] max-web:flex-1 web:h-12 web:px-6 web:text-base`}>
            View profile
          </Link>
          <Link to={messagePath(c.id)} onClick={() => track('talent_message_clicked')} className={`${btnNavy} max-web:h-11 max-web:px-3 text-[15px] max-web:flex-1 web:h-12 web:px-6 web:text-base`}>
            Message
          </Link>
        </div>
      </div>
    </li>
  )
}

function EmptyState({ Icon, title, text, children }) {
  return (
    <div className={`${emptyCard} mt-5`}>
      {Icon && (
        <span className={emptyIcon} aria-hidden="true">
          <Icon size={26} />
        </span>
      )}
      <p className={`${Icon ? 'mt-4 ' : ''}text-[22px] font-extrabold text-brand-navy`}>{title}</p>
      {text && <p className="mx-auto mt-2 max-w-[460px] text-base font-medium leading-[26px] text-brand-slate">{text}</p>}
      {children && <div className="mt-5 flex justify-center">{children}</div>}
    </div>
  )
}

// /recruiter/talent: search applicants who finished their profile. Public fields only
// (never email or phone).
export default function FindTalent() {
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const { filters, sort, savedOnly } = stateFromParams(params)
  const activeCount = filterCount(filters)

  // Typing updates the URL straight away; the search waits for a short pause.
  const [debouncedQuery, setDebouncedQuery] = useState(query)
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 300)
    return () => clearTimeout(timer)
  }, [query])

  const key = JSON.stringify([debouncedQuery.trim().toLowerCase(), filters, sort, savedOnly])
  const [result, setResult] = useState(() => (cache?.key === key ? cache : null))
  const [loadError, setLoadError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [loadingMore, setLoadingMore] = useState(false)
  const [moreError, setMoreError] = useState(false)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [skillOptions, setSkillOptions] = useState([])
  const [savedIds, setSavedIds] = useState(() => new Set())
  const [toastVisible, showToast] = useToast()

  useEffect(() => {
    let active = true
    fetchSkillOptions()
      .then((skills) => active && setSkillOptions(skills))
      .catch(() => {})
    fetchSavedCandidateIds()
      .then((ids) => active && setSavedIds(new Set(ids)))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (cache?.key === key) {
      setResult(cache)
      return
    }
    let active = true
    const [q, f, s, saved] = JSON.parse(key)
    setLoadError(false)
    setMoreError(false)
    searchCandidates({ q, ...f, sort: s, savedOnly: saved })
      .then((page) => {
        if (!active) return
        cache = { key, ...page }
        setResult(cache)
      })
      .catch(() => active && setLoadError(true))
    // Which filters were used, never the search text.
    if (q || filterCount(f) > 0 || s !== 'newest' || saved) {
      track('talent_search', {
        has_search: Boolean(q),
        skills: f.skills.length,
        creator_type: f.creatorType || null,
        job_type: f.jobType || null,
        experience: f.experience || null,
        sort: s,
        saved_only: saved,
      })
    }
    return () => {
      active = false
    }
  }, [key, retry])

  async function loadMore() {
    const [q, f, s, saved] = JSON.parse(key)
    setLoadingMore(true)
    setMoreError(false)
    try {
      const page = await searchCandidates({ q, ...f, sort: s, savedOnly: saved }, result.rows.length)
      if (cache?.key !== key) return
      const seen = new Set(result.rows.map((row) => row.id))
      cache = { key, rows: [...result.rows, ...page.rows.filter((row) => !seen.has(row.id))], hasMore: page.hasMore }
      setResult(cache)
    } catch {
      setMoreError(true)
    } finally {
      setLoadingMore(false)
    }
  }

  // Saves at once; puts it back with a short message if the request fails.
  async function toggleSave(candidateId) {
    const wasSaved = savedIds.has(candidateId)
    const flip = (set, on) => {
      const next = new Set(set)
      if (on) next.add(candidateId)
      else next.delete(candidateId)
      return next
    }
    setSavedIds((ids) => flip(ids, !wasSaved))
    try {
      if (wasSaved) await unsaveCandidate(candidateId)
      else await saveCandidate(candidateId)
      track(wasSaved ? 'candidate_unsaved' : 'candidate_saved')
    } catch {
      setSavedIds((ids) => flip(ids, wasSaved))
      showToast()
    }
  }

  // replace, not push, so typing and filtering don't fill the back button history.
  const update = (changes) =>
    setParams(toParams({ query, filters, sort, savedOnly, ...changes }), { replace: true })
  const setFilter = (changes) => update({ filters: { ...filters, ...changes } })

  // Selected skills stay listed even if no one has them any more.
  const allSkills = [...skillOptions, ...filters.skills.filter((s) => !skillOptions.some((o) => sameText(o, s)))]

  const chips = [
    filters.creatorType && { id: 'type', label: filters.creatorType, remove: { creatorType: '' } },
    ...filters.skills.map((skill) => ({ id: `skill-${skill}`, label: skill, remove: { skills: filters.skills.filter((s) => s !== skill) } })),
    filters.jobType && { id: 'job', label: jobTypeLabel(filters.jobType), remove: { jobType: '' } },
    filters.experience && { id: 'exp', label: experienceLabel(filters.experience), remove: { experience: '' } },
  ].filter(Boolean)

  const rows = result?.rows ?? []
  const nothingChosen = !debouncedQuery.trim() && activeCount === 0
  const showSavedToggle = savedOnly || savedIds.size > 0
  const typeLabelId = useId()

  return (
    <div className={pageRoot}>
      <section className="bg-brand-navy pb-4 pt-5 md:pb-8 md:pt-10 web:pb-11 web:pt-14">
        <div className={container}>
          <h1 className="text-[26px] font-extrabold leading-tight tracking-[-0.03em] text-white md:text-[36px] web:text-[48px] web:leading-none">Find talent</h1>
          <p className="mt-1 text-[15px] font-medium text-brand-dim md:mt-3 md:text-lg">
            Search creators by skill, type and experience. Message anyone who fits.
          </p>

          <label className="relative mt-4 block md:mt-7">
            <span className="sr-only">Search name, creator type or skill</span>
            <Search size={20} className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-brand-slate" />
            <input
              type="search"
              value={query}
              onChange={(e) => update({ query: e.target.value })}
              placeholder="Search name, creator type or skill"
              className="h-[52px] w-full rounded-[14px] bg-white pl-[48px] pr-4 text-base md:h-14 md:pl-[52px] md:pr-5 md:text-lg font-medium text-brand-navy placeholder:text-brand-slate outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-orange"
            />
          </label>

          <p id={typeLabelId} className="mt-6 text-sm font-bold text-brand-dim max-md:sr-only">
            Type of creator
          </p>
          <div role="group" aria-labelledby={typeLabelId} className={`${pillRow} mt-3 md:gap-2.5`}>
            {[{ value: '', label: 'All' }, ...CREATOR_TYPES].map((option) => {
              const active = filters.creatorType === option.value
              return (
                <button
                  key={option.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter({ creatorType: option.value })}
                  className={`inline-flex h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-[15px] font-bold md:h-10 md:px-[18px] md:text-base transition-colors duration-200 ease-in-out ${focusRing} ${
                    active ? 'border-white bg-white text-brand-navy' : 'border-white/25 bg-transparent text-white hover:border-white'
                  }`}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </div>
      </section>

      <div className={`${container} pb-8 pt-3.5 md:pb-20 md:pt-8`}>
        <div className="hidden gap-3 md:grid md:grid-cols-4 web:gap-4">
          <SkillsMenu
            options={allSkills}
            selected={filters.skills}
            onToggle={(skill) => setFilter({ skills: toggleSkill(filters.skills, skill) })}
          />
          <FilterSelect label="Open to job type" value={filters.jobType} options={JOB_TYPES} onChange={(v) => setFilter({ jobType: v })} />
          <FilterSelect
            label="Experience"
            value={filters.experience}
            options={EXPERIENCE_LEVELS}
            onChange={(v) => setFilter({ experience: v })}
          />
          <FilterSelect label="Sort by" value={sort} options={SORTS} anyLabel={null} onChange={(v) => update({ sort: v })} />
        </div>

        {chips.length > 0 && (
          <ul className="flex flex-wrap items-center gap-2 max-md:mb-3 md:mt-4" aria-label="Active filters">
            {chips.map((chip) => (
              <li
                key={chip.id}
                className="flex h-9 max-w-full items-center gap-1 rounded-full border border-brand-border bg-white pl-3 pr-1 md:h-8 text-sm font-semibold text-brand-navy"
              >
                <span className="truncate">{chip.label}</span>
                <button
                  type="button"
                  onClick={() => setFilter(chip.remove)}
                  aria-label={`Remove ${chip.label}`}
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-brand-slate md:h-6 md:w-6 transition-colors duration-200 ease-in-out hover:bg-brand-bg hover:text-brand-navy ${focusRing}`}
                >
                  <X size={14} />
                </button>
              </li>
            ))}
            <li>
              <button
                type="button"
                onClick={() => update({ filters: NO_FILTERS })}
                className={`rounded px-2 text-sm font-bold text-brand-rust hover:underline ${focusRing}`}
              >
                Clear all
              </button>
            </li>
          </ul>
        )}

        <div className="flex min-h-9 flex-wrap items-center justify-between gap-2 md:mt-7 md:gap-3">
          <p className="text-base md:text-lg font-medium text-brand-navy" aria-live="polite">
            {result && !loadError && (
              <>
                <span className="font-extrabold">
                  {rows.length}
                  {result.hasMore ? '+' : ''}
                </span>{' '}
                {rows.length === 1 && !result.hasMore ? 'creator' : 'creators'}
              </>
            )}
          </p>
          <div className="flex items-center gap-2">
          {showSavedToggle && (
            <button type="button" aria-pressed={savedOnly} onClick={() => update({ savedOnly: !savedOnly })} className={`${brandChip(savedOnly)} gap-1.5`}>
              <Bookmark size={16} aria-hidden="true" className={savedOnly ? 'fill-white' : ''} />
              Saved · {savedIds.size}
            </button>
          )}
          <button type="button" onClick={() => setSheetOpen(true)} className={`${outlinePill} px-4 text-[15px] md:hidden`}>
            <SlidersHorizontal size={16} aria-hidden="true" />
            {showSavedToggle ? 'Filter' : 'Filter and sort'}
            {sheetCount(filters) + (sort !== 'newest' ? 1 : 0) > 0 && ` (${sheetCount(filters) + (sort !== 'newest' ? 1 : 0)})`}
          </button>
          </div>
        </div>

        {loadError ? (
          <EmptyState title="Couldn't load creators.">
            <button
              type="button"
              onClick={() => {
                cache = null
                setLoadError(false)
                setResult(null)
                setRetry((n) => n + 1)
              }}
              className={outlinePill}
            >
              Try again
            </button>
          </EmptyState>
        ) : !result ? (
          <Spinner label="Loading creators" />
        ) : rows.length === 0 ? (
          savedOnly ? (
            <EmptyState Icon={Bookmark} title="No saved creators match these filters." />
          ) : nothingChosen ? (
            <EmptyState Icon={Users} title="No creators have joined yet" text="Check back soon." />
          ) : (
            <EmptyState Icon={SearchX} title="No creators match" text="Try removing a filter or searching for something else.">
              <button type="button" onClick={() => update({ filters: NO_FILTERS, query: '' })} className={outlinePill}>
                Clear filters
              </button>
            </EmptyState>
          )
        ) : (
          <>
            <ul className="mt-3.5 grid grid-cols-1 gap-3 md:mt-5 md:grid-cols-2 md:gap-4 web:grid-cols-3 web:gap-5" aria-busy={result.key !== key}>
              {rows.map((candidate) => (
                <CandidateCard
                  key={candidate.id}
                  candidate={candidate}
                  saved={savedIds.has(candidate.id)}
                  onToggleSave={() => toggleSave(candidate.id)}
                />
              ))}
            </ul>
            {moreError && <p className="mt-6 text-center text-sm font-medium text-red-600">Couldn't load more. Please try again.</p>}
            {result.hasMore && (
              <div className="mt-8 flex justify-center">
                <button type="button" onClick={loadMore} disabled={loadingMore || result.key !== key} className={`${outlinePill} disabled:opacity-50`}>
                  {loadingMore ? 'Loading…' : 'Load more'}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {sheetOpen && (
        <FilterSheet
          initial={{ ...filters, sort }}
          skillOptions={allSkills}
          onClose={() => setSheetOpen(false)}
          onApply={({ sort: nextSort, ...nextFilters }) => {
            update({ filters: nextFilters, sort: nextSort })
            setSheetOpen(false)
          }}
        />
      )}

      <div className="font-sans text-ink">
        <Toast show={toastVisible} error>
          Couldn't save. Try again.
        </Toast>
      </div>
    </div>
  )
}
