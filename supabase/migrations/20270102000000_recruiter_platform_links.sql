-- Recruiter profile: one link per selected platform, instead of one shared link.
--
-- platform_links maps each saved platform name to its link, e.g.
-- {"YouTube": "https://youtube.com/@pixelpantry", "Instagram": "https://instagram.com/pixelpantry"}.
-- primary_link stays, and the form fills it with the first platform's link, so the
-- "Visit channel" button and the job views that read it keep working unchanged.
-- Existing rows get an empty map; the form puts their old link under their first platform
-- the next time they open it.

alter table public.recruiter_profiles
  add column if not exists platform_links jsonb not null default '{}'::jsonb
    check (jsonb_typeof(platform_links) = 'object');

-- Insert and update are granted per column, so the new column needs adding.
grant insert (platform_links) on public.recruiter_profiles to authenticated;
grant update (platform_links) on public.recruiter_profiles to authenticated;
