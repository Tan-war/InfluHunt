-- Recruiter public page: an optional city chip and an audience size ("Subscribers" /
-- "Followers"). Both optional; they don't count towards profile_completed.

alter table public.recruiter_profiles
  add column if not exists city text check (char_length(city) <= 60),
  add column if not exists audience_size integer check (audience_size > 0);

-- Insert and update are granted per column (email and profile_completed are set by the
-- trigger), so the new columns need adding. The owner-only policies already cover them.
grant insert (city, audience_size) on public.recruiter_profiles to authenticated;
grant update (city, audience_size) on public.recruiter_profiles to authenticated;
