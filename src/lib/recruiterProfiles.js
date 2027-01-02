// Recruiter profiles (public.recruiter_profiles) and photo/logo uploads (Storage "avatars").
import { supabase } from './supabaseClient.js'

export async function fetchRecruiterProfile(userId) {
  const { data, error } = await supabase.from('recruiter_profiles').select('*').eq('id', userId).maybeSingle()
  if (error) throw error
  return data
}

// The public page (/recruiters/:id): only the columns it shows, never the sign-in email.
const PUBLIC_COLUMNS =
  'id, display_name, brand_name, primary_link, platform_links, logo_url, niche, platforms, bio, city, audience_size, profile_completed'

export async function fetchPublicRecruiterProfile(userId) {
  const { data, error } = await supabase.from('recruiter_profiles').select(PUBLIC_COLUMNS).eq('id', userId).maybeSingle()
  if (error) throw error
  return data
}

// email and profile_completed are filled in by the database trigger recruiter_profiles_fill
// (completed = every About you field, including at least one platform), so they aren't sent.
export async function saveRecruiterProfile(userId, fields) {
  const { error } = await supabase.from('recruiter_profiles').upsert({
    id: userId,
    display_name: fields.displayName,
    brand_name: fields.brandName,
    primary_link: fields.primaryLink,
    platform_links: fields.platformLinks,
    logo_url: fields.logoUrl || null,
    niche: fields.niche,
    platforms: fields.platforms,
    bio: fields.bio || null,
    city: fields.city || null,
    audience_size: fields.audienceSize || null,
  })
  if (error) console.error('[InfluHunt] Saving the recruiter profile failed', error)
  return !error
}

// The profile button's words, by the upfront platform (the first saved one).
export function visitButtonLabel(platform) {
  if (platform === 'YouTube') return 'Visit channel'
  if (['Instagram', 'X', 'LinkedIn'].includes(platform)) return 'Visit page'
  return 'Visit website'
}

export const AVATAR_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024

// Uploads to avatars/<user id>/<name>.<ext> (replacing any earlier one) and returns its
// public URL. The ?v= part makes browsers fetch the new image instead of a cached one.
export async function uploadAvatar(userId, file, name = 'avatar') {
  const ext = AVATAR_TYPES[file.type]
  if (!ext) throw new Error('type')
  if (file.size > AVATAR_MAX_BYTES) throw new Error('size')
  const path = `${userId}/${name}.${ext}`
  const { error } = await supabase.storage
    .from('avatars')
    .upload(path, file, { upsert: true, contentType: file.type, cacheControl: '3600' })
  if (error) throw error
  const { data } = supabase.storage.from('avatars').getPublicUrl(path)
  return `${data.publicUrl}?v=${Date.now()}`
}
