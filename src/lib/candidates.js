// Shared display helpers for applicant (candidate) profiles on the recruiter side.
import { supabase } from './supabaseClient.js'

// "Video editor, Scriptwriter" with "Other" replaced by what they typed.
export function formatCreatorType(roles = [], roleOther = '') {
  return roles.map((role) => (role === 'Other' && roleOther ? roleOther : role)).join(', ')
}

export const firstName = (fullName = '') => fullName.trim().split(/\s+/)[0] || 'them'

// Status chip colours, shared by the applicants list and the candidate page.
export const STATUS_CHIP = {
  applied: 'border border-ink text-ink',
  viewed: 'bg-page text-ink',
  shortlisted: 'bg-ink text-white',
  not_selected: 'bg-page text-muted',
}

// "youtube.com/@someone/videos" from a full link, for showing a work link compactly.
export function linkLabel(url) {
  return url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/+$/, '')
}

// The first ~100 characters, cut at a word.
export function shortText(text = '', max = 100) {
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  return `${cut.slice(0, cut.lastIndexOf(' ') > 60 ? cut.lastIndexOf(' ') : max).trimEnd()}…`
}

// ---- Find Talent (signed-in recruiters only; the database returns public fields only) ----

export const TALENT_PAGE_SIZE = 20

// One page of candidates: { rows, hasMore }. Asks for one extra row to know if there's more.
export async function searchCandidates({ q, skills, creatorType, jobType, experience, sort, savedOnly }, offset = 0) {
  const { data, error } = await supabase.rpc('search_candidates', {
    q: q.trim() || null,
    skill_filter: skills.length ? skills : null,
    creator_type: creatorType || null,
    job_type: jobType || null,
    experience: experience || null,
    page_size: TALENT_PAGE_SIZE + 1,
    page_offset: offset,
    sort: sort === 'experience' ? 'experience' : 'newest',
    saved_only: !!savedOnly,
  })
  if (error) throw error
  return { rows: data.slice(0, TALENT_PAGE_SIZE), hasMore: data.length > TALENT_PAGE_SIZE }
}

// Skills candidates actually list, most common first, for the Skills filter.
export async function fetchSkillOptions() {
  const { data, error } = await supabase.rpc('candidate_skill_options')
  if (error) throw error
  // A set of plain values; older PostgREST versions wrap each in an object.
  return data.map((item) => (typeof item === 'string' ? item : Object.values(item)[0]))
}

// ---- Saved creators (each recruiter sees only their own; the database enforces it) ----

export async function fetchSavedCandidateIds() {
  const { data, error } = await supabase.from('saved_candidates').select('candidate_id')
  if (error) throw error
  return data.map((row) => row.candidate_id)
}

export async function saveCandidate(candidateId) {
  const { data } = await supabase.auth.getUser()
  const { error } = await supabase
    .from('saved_candidates')
    .upsert({ recruiter_id: data.user.id, candidate_id: candidateId }, { onConflict: 'recruiter_id,candidate_id', ignoreDuplicates: true })
  if (error) throw error
}

export async function unsaveCandidate(candidateId) {
  const { error } = await supabase.from('saved_candidates').delete().eq('candidate_id', candidateId)
  if (error) throw error
}

// Their "own channel or page" (signed-in recruiters only), or null.
export async function fetchCandidateChannel(candidateId) {
  const { data, error } = await supabase.rpc('get_candidate_channel', { candidate: candidateId })
  if (error) throw error
  return data ?? null
}
