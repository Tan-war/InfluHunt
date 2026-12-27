-- InfluHunt: Post an opportunity and Find talent redesign.
-- Run after 20261218000000_job_listings_redesign.sql. Paste into Supabase → SQL Editor → New query → Run.
-- Safe to run again.
--
-- 1. jobs.image_url: a job's own picture. job_listings shows it in place of the recruiter's logo.
-- 2. saved_candidates: recruiters bookmark creators on Find talent. Private to each recruiter.
-- 3. Find talent: candidates now include their city (never email or phone), and
--    search_candidates() can sort by experience and show saved creators only.

-- 1. The job's own picture ----------------------------------------------------------------

-- Optional. Uploaded to the recruiter's own folder in the avatars bucket. jobs has no column
-- grants (only delete is revoked) and its insert/update policies are per row, so the owner
-- can already write this column like the others.
alter table public.jobs add column if not exists image_url text;

-- j.* gains a column, which "create or replace view" can't do in the middle, so drop and
-- recreate. Same columns as before, plus image_url (from j.*); logo_url is now the job's
-- picture when it has one, else the recruiter's logo.
drop view if exists public.job_listings;
create view public.job_listings
with (security_invoker = true)
as
select
  j.*,
  public.job_is_open(j) as is_open,
  rp.display_name as recruiter_name,
  rp.brand_name,
  coalesce(j.image_url, rp.logo_url) as logo_url,
  rp.niche,
  rp.primary_link
from public.jobs j
join public.recruiter_profiles rp on rp.id = j.recruiter_id;

grant select on public.job_listings to anon, authenticated;

-- 2. Saved creators ------------------------------------------------------------------------

create table if not exists public.saved_candidates (
  recruiter_id uuid not null references public.profiles (id) on delete cascade,
  candidate_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (recruiter_id, candidate_id)
);

alter table public.saved_candidates enable row level security;

drop policy if exists "Recruiters see their own saved creators" on public.saved_candidates;
create policy "Recruiters see their own saved creators"
  on public.saved_candidates for select
  to authenticated
  using (recruiter_id = (select auth.uid()));

drop policy if exists "Recruiters save creators for themselves" on public.saved_candidates;
create policy "Recruiters save creators for themselves"
  on public.saved_candidates for insert
  to authenticated
  with check (
    recruiter_id = (select auth.uid())
    and exists (select 1 from public.profiles me where me.id = (select auth.uid()) and me.role = 'recruiter')
  );

drop policy if exists "Recruiters remove their own saved creators" on public.saved_candidates;
create policy "Recruiters remove their own saved creators"
  on public.saved_candidates for delete
  to authenticated
  using (recruiter_id = (select auth.uid()));

revoke all on public.saved_candidates from anon;
revoke update on public.saved_candidates from authenticated;
grant select, insert, delete on public.saved_candidates to authenticated;

-- 3. Find talent: city, sort and saved only -------------------------------------------------

-- Adding a field to the type means dropping it and everything that returns it.
drop function if exists public.search_candidates(text, text[], text, text, text, integer, integer);
drop function if exists public.search_candidates(text, text[], text, text, text, integer, integer, text, boolean);
drop function if exists public.get_candidate(uuid);
drop function if exists public.candidate_skill_options();
drop function if exists public.candidate_profiles();
drop type if exists public.candidate_profile;

-- What a recruiter may see of an applicant. Public fields only: never email or phone.
create type public.candidate_profile as (
  id uuid,
  full_name text,
  avatar_url text,
  roles text[],            -- type of creator
  role_other text,         -- what they typed for "Other"
  skills text[],
  experience_level text,
  job_types text[],
  platforms text[],
  work_links text[],
  bio text,
  is_just_starting boolean,
  starting_note text,      -- "what I'd like to try first", written for creators to read
  created_at timestamptz,
  city text                -- shown on Find talent (View applicants already shows it)
);

-- The one gate: signed-in recruiters only, completed applicant profiles only, the columns above only.
create function public.candidate_profiles()
returns setof public.candidate_profile
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name, p.avatar_url, p.roles, p.role_other, p.skills,
         p.experience_level, p.job_types, p.platforms,
         case when p.no_work_yet then '{}'::text[] else p.work_links end,
         p.bio, p.no_work_yet, p.starting_note, p.created_at, p.city
  from public.profiles p
  where p.role = 'applicant'
    and p.profile_completed
    and exists (select 1 from public.profiles me where me.id = (select auth.uid()) and me.role = 'recruiter');
$$;

revoke all on function public.candidate_profiles() from public, anon;
grant execute on function public.candidate_profiles() to authenticated;

-- Find talent search. q matches name, creator type and skills (case-insensitive "contains").
-- skill_filter matches anyone with at least one of the skills. Empty or null filters are ignored.
-- sort: 'newest' (default) or 'experience' (3+ yrs, 1–3 yrs, 0–1 yr, Fresher, not set; ties
-- newest first). saved_only: only creators the caller has saved (read through its own RLS).
create function public.search_candidates(
  q text default null,
  skill_filter text[] default null,
  creator_type text default null,
  job_type text default null,
  experience text default null,
  page_size integer default 20,
  page_offset integer default 0,
  sort text default 'newest',
  saved_only boolean default false
)
returns setof public.candidate_profile
language sql
stable
set search_path = ''
as $$
  select c.*
  from public.candidate_profiles() c
  where (
      coalesce(btrim(q), '') = ''
      or strpos(lower(coalesce(c.full_name, '')), lower(btrim(q))) > 0
      or exists (
        select 1 from unnest(c.roles || c.role_other || c.skills) t
        where strpos(lower(t), lower(btrim(q))) > 0
      )
    )
    and (
      coalesce(cardinality(skill_filter), 0) = 0
      or exists (
        select 1 from unnest(c.skills) s
        where lower(btrim(s)) in (select lower(btrim(f)) from unnest(skill_filter) f)
      )
    )
    and (creator_type is null or creator_type = any (c.roles))
    and (job_type is null or job_type = any (c.job_types))
    and (experience is null or c.experience_level = experience)
    and (
      not coalesce(saved_only, false)
      or exists (
        select 1 from public.saved_candidates sc
        where sc.recruiter_id = (select auth.uid()) and sc.candidate_id = c.id
      )
    )
  order by
    case when sort = 'experience' then
      case c.experience_level when '3_plus' then 0 when '1_3' then 1 when '0_1' then 2 when 'fresher' then 3 else 4 end
    else 0 end,
    c.created_at desc,
    c.id
  limit least(greatest(page_size, 1), 50)
  offset greatest(page_offset, 0);
$$;

revoke all on function public.search_candidates(text, text[], text, text, text, integer, integer, text, boolean) from public, anon;
grant execute on function public.search_candidates(text, text[], text, text, text, integer, integer, text, boolean) to authenticated;

-- Skills to offer in the Skills filter: the ones candidates actually list, most common first.
create function public.candidate_skill_options()
returns setof text
language sql
stable
set search_path = ''
as $$
  select min(btrim(s))
  from public.candidate_profiles() c, unnest(c.skills) s
  where btrim(s) <> ''
  group by lower(btrim(s))
  order by count(*) desc, min(btrim(s))
  limit 60;
$$;

revoke all on function public.candidate_skill_options() from public, anon;
grant execute on function public.candidate_skill_options() to authenticated;

-- One candidate.
create function public.get_candidate(candidate uuid)
returns setof public.candidate_profile
language sql
stable
set search_path = ''
as $$
  select c.* from public.candidate_profiles() c where c.id = candidate;
$$;

revoke all on function public.get_candidate(uuid) from public, anon;
grant execute on function public.get_candidate(uuid) to authenticated;
