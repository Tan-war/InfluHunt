// Job drafts (public.job_drafts): jobs a recruiter started but didn't post. Only the owner can
// read or change them. fields holds the job form's values, keyed like the jobs columns.
// What a draft still needs before it can be posted is counted by draftStatus() in
// jobRequirements.js, with the job form's own rules.
import { supabase } from './supabaseClient.js'

// Mine, most recently edited first.
export async function fetchDrafts() {
  const { data, error } = await supabase
    .from('job_drafts')
    .select('id, fields, created_at, updated_at')
    .order('updated_at', { ascending: false })
  if (error) throw error
  return data
}

// One of mine, or null.
export async function fetchDraft(draftId) {
  if (!/^[0-9a-f-]{36}$/i.test(draftId)) return null
  const { data, error } = await supabase.from('job_drafts').select('id, fields').eq('id', draftId).maybeSingle()
  if (error) throw error
  return data
}

// Creates a draft, or updates draftId. Resolves to the draft's id.
export async function saveDraft(recruiterId, fields, draftId = null) {
  if (draftId) {
    const { error } = await supabase.from('job_drafts').update({ fields }).eq('id', draftId)
    if (error) throw error
    return draftId
  }
  const { data, error } = await supabase
    .from('job_drafts')
    .insert({ recruiter_id: recruiterId, fields })
    .select('id')
    .single()
  if (error) throw error
  return data.id
}

export async function deleteDraft(draftId) {
  const { error } = await supabase.from('job_drafts').delete().eq('id', draftId)
  if (error) throw error
}
