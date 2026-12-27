-- InfluHunt: My job listings and View applicants redesign.
-- Run after 20261217000000_recruiter_platforms_required.sql. Paste into Supabase →
-- SQL Editor → New query → Run. Safe to run again.
--
-- 1. close_job(): close a listing, optionally telling its applicants (new job_closed notifications).
-- 2. job_drafts: jobs started but not posted, private to their recruiter.
-- 3. set_application_status(): Undo (shortlisted / not_selected → viewed), clearing an unread status notification.
-- 4. get_job_applicants(): more public profile fields for the applicant cards (still never email or phone).

-- 1. Closing a listing -------------------------------------------------------------------

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('new_application', 'application_status', 'new_message', 'job_closed'));

-- Only the job's own recruiter. With notify_applicants, everyone who applied (except those
-- already marked Not selected) gets a notification.
create or replace function public.close_job(job uuid, notify_applicants boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  job_row public.jobs;
begin
  select j.* into job_row
  from public.jobs j
  where j.id = job and j.recruiter_id = auth.uid()
  for update;

  if not found then
    raise exception 'not_found';
  end if;

  update public.jobs set closed_at = now() where id = job_row.id;

  if notify_applicants then
    insert into public.notifications (user_id, type, title, body, link)
    select a.applicant_id,
           'job_closed',
           job_row.title || ' is now closed',
           'The creator has stopped taking applications for this role.',
           '/jobs/' || job_row.id
    from public.applications a
    where a.job_id = job_row.id and a.status <> 'not_selected';
  end if;
end;
$$;

revoke all on function public.close_job(uuid, boolean) from public, anon;
grant execute on function public.close_job(uuid, boolean) to authenticated;

-- 2. Drafts ------------------------------------------------------------------------------

-- fields: the job form's values, keyed like the jobs columns (title, job_type, pay_type, ...).
-- Anything may be missing: drafts aren't checked until they're posted as a job.
create table if not exists public.job_drafts (
  id uuid primary key default gen_random_uuid(),
  recruiter_id uuid not null references auth.users (id) on delete cascade,
  fields jsonb not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists job_drafts_recruiter_updated_idx on public.job_drafts (recruiter_id, updated_at desc);

drop trigger if exists job_drafts_set_updated_at on public.job_drafts;
create trigger job_drafts_set_updated_at
  before update on public.job_drafts
  for each row execute function public.set_updated_at();

alter table public.job_drafts enable row level security;

drop policy if exists "Recruiters can view their own drafts" on public.job_drafts;
create policy "Recruiters can view their own drafts"
  on public.job_drafts for select
  to authenticated
  using (recruiter_id = (select auth.uid()));

drop policy if exists "Recruiters can create their own drafts" on public.job_drafts;
create policy "Recruiters can create their own drafts"
  on public.job_drafts for insert
  to authenticated
  with check (recruiter_id = (select auth.uid()));

drop policy if exists "Recruiters can edit their own drafts" on public.job_drafts;
create policy "Recruiters can edit their own drafts"
  on public.job_drafts for update
  to authenticated
  using (recruiter_id = (select auth.uid()))
  with check (recruiter_id = (select auth.uid()));

drop policy if exists "Recruiters can delete their own drafts" on public.job_drafts;
create policy "Recruiters can delete their own drafts"
  on public.job_drafts for delete
  to authenticated
  using (recruiter_id = (select auth.uid()));

revoke all on public.job_drafts from anon;
grant select, insert, update, delete on public.job_drafts to authenticated;

-- 3. Status changes, now with Undo ------------------------------------------------------
--    applied → viewed / shortlisted / not_selected, viewed → shortlisted / not_selected,
--    shortlisted ↔ not_selected, and (Undo) shortlisted / not_selected → viewed.
--    Shortlisted and Not selected notify the applicant. Undo deletes that notification if
--    it's still unread, so it doesn't leave a stale message behind.
create or replace function public.set_application_status(application_id uuid, new_status text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  app public.applications;
  job_title text;
  allowed boolean;
begin
  select a.* into app
  from public.applications a
  join public.jobs j on j.id = a.job_id
  where a.id = application_id and j.recruiter_id = auth.uid()
  for update of a;

  if not found then
    raise exception 'not_found';
  end if;
  if app.status = new_status then
    return new_status;
  end if;

  allowed := case app.status
    when 'applied' then new_status in ('viewed', 'shortlisted', 'not_selected')
    when 'viewed' then new_status in ('shortlisted', 'not_selected')
    when 'shortlisted' then new_status in ('not_selected', 'viewed')
    when 'not_selected' then new_status in ('shortlisted', 'viewed')
    else false
  end;
  if not allowed then
    raise exception 'invalid_status_change';
  end if;

  update public.applications
  set status = new_status, status_updated_at = now()
  where id = app.id;

  if new_status = 'viewed' then
    delete from public.notifications n
    where n.user_id = app.applicant_id
      and n.type = 'application_status'
      and n.link = '/jobs/' || app.job_id
      and n.read_at is null;
  end if;

  if new_status in ('shortlisted', 'not_selected') then
    select j.title into job_title from public.jobs j where j.id = app.job_id;
    insert into public.notifications (user_id, type, title, body, link)
    values (
      app.applicant_id,
      'application_status',
      case when new_status = 'shortlisted'
        then 'You''ve been shortlisted for ' || job_title || ' 🎉'
        else 'Update on ' || job_title
      end,
      case when new_status = 'shortlisted'
        then 'The creator may message you here.'
        else 'This one didn''t work out. Keep going, new gigs are added every week.'
      end,
      '/jobs/' || app.job_id
    );
  end if;

  return new_status;
end;
$$;

revoke all on function public.set_application_status(uuid, text) from public, anon;
grant execute on function public.set_application_status(uuid, text) to authenticated;

-- 4. Applicants for one of my jobs, with the fields the cards show. Public fields only:
-- never email or phone. The return columns change, so the function is dropped first.
drop function if exists public.get_job_applicants(uuid);
create function public.get_job_applicants(job uuid)
returns table (
  application_id uuid,
  applicant_id uuid,
  status text,
  pitch text,
  applied_at timestamptz,
  full_name text,
  avatar_url text,
  roles text[],
  role_other text,
  city text,
  experience_level text,
  skills text[],
  bio text,
  no_work_yet boolean,
  starting_note text
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.applicant_id, a.status, a.pitch, a.created_at,
         p.full_name, p.avatar_url, p.roles, p.role_other,
         p.city, p.experience_level, p.skills, p.bio, p.no_work_yet, p.starting_note
  from public.applications a
  join public.jobs j on j.id = a.job_id
  join public.profiles p on p.id = a.applicant_id
  where a.job_id = job and j.recruiter_id = auth.uid()
  order by a.created_at desc;
$$;

revoke all on function public.get_job_applicants(uuid) from public, anon;
grant execute on function public.get_job_applicants(uuid) to authenticated;
