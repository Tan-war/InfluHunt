-- InfluHunt: applicant profile (recruiter view), Messages and Notifications redesign.
-- Run after 20261219000000_post_job_and_find_talent.sql. Paste into Supabase → SQL Editor →
-- New query → Run. Safe to run again. Needs the pg_cron extension (Database → Extensions).
--
-- 1. get_candidate_channel(): the applicant's "own channel or page", for recruiters.
-- 2. Chats: who sent the last message, and the application's status, in my_conversations().
-- 3. Notifications: who / which job / which chat a notification is about, message
--    notifications, "closes soon" and "closed automatically" listing reminders, my_notifications().

-- 1. Channel --------------------------------------------------------------------------------

-- Same gate as candidate_profiles(): signed-in recruiters, completed applicant profiles only.
-- A separate function so the candidate_profile type (and everything returning it) stays as is.
create or replace function public.get_candidate_channel(candidate uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select nullif(btrim(p.channel), '')
  from public.profiles p
  where p.id = candidate
    and p.role = 'applicant'
    and p.profile_completed
    and exists (select 1 from public.profiles me where me.id = (select auth.uid()) and me.role = 'recruiter');
$$;

revoke all on function public.get_candidate_channel(uuid) from public, anon;
grant execute on function public.get_candidate_channel(uuid) to authenticated;

-- 2. Chats ----------------------------------------------------------------------------------

alter table public.conversations
  add column if not exists last_message_sender_role text
  check (last_message_sender_role in ('recruiter', 'applicant'));

update public.conversations c
set last_message_sender_role = (
  select m.sender_role from public.messages m
  where m.conversation_id = c.id
  order by m.created_at desc
  limit 1
)
where c.last_message_sender_role is null;

create or replace function public.messages_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.conversations c
  set last_message_at = new.created_at,
      last_message_preview = left(regexp_replace(btrim(new.body), '\s+', ' ', 'g'), 120),
      last_message_sender_role = new.sender_role,
      recruiter_last_read_at = case when new.sender_role = 'recruiter' then new.created_at else c.recruiter_last_read_at end,
      applicant_last_read_at = case when new.sender_role = 'applicant' then new.created_at else c.applicant_last_read_at end
  where c.id = new.conversation_id;
  return null;
end;
$$;

-- New return columns, so drop and recreate.
drop function if exists public.my_conversations();
create function public.my_conversations()
returns table (
  id uuid,
  my_side text,
  other_id uuid,
  other_name text,
  other_avatar_url text,
  other_roles text[],
  other_role_other text,
  recruiter_brand_name text,
  job_id uuid,
  job_title text,
  application_id uuid,
  application_status text,        -- new: applied / viewed / shortlisted / not_selected
  last_message_at timestamptz,
  last_message_preview text,
  last_message_sender_role text,  -- new: for the "You: " prefix
  unread_count integer,
  recruiter_has_written boolean,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id,
         case when s.is_recruiter then 'recruiter' else 'applicant' end,
         case when s.is_recruiter then c.applicant_id else c.recruiter_id end,
         case when s.is_recruiter then ap.full_name else rp.display_name end,
         case when s.is_recruiter then ap.avatar_url else rp.logo_url end,
         case when s.is_recruiter then ap.roles end,
         case when s.is_recruiter then ap.role_other end,
         rp.brand_name,
         c.job_id,
         j.title,
         c.application_id,
         a.status,
         c.last_message_at,
         c.last_message_preview,
         c.last_message_sender_role,
         (
           select count(*)::integer from public.messages m
           where m.conversation_id = c.id
             and m.sender_role <> case when s.is_recruiter then 'recruiter' else 'applicant' end
             and m.created_at > coalesce(
               case when s.is_recruiter then c.recruiter_last_read_at else c.applicant_last_read_at end,
               '-infinity'::timestamptz)
         ),
         exists (select 1 from public.messages m where m.conversation_id = c.id and m.sender_role = 'recruiter'),
         c.created_at
  from public.conversations c
  cross join lateral (select c.recruiter_id = (select auth.uid()) as is_recruiter) s
  left join public.recruiter_profiles rp on rp.id = c.recruiter_id
  left join public.profiles ap on ap.id = c.applicant_id
  left join public.jobs j on j.id = c.job_id
  left join public.applications a on a.id = c.application_id
  where c.recruiter_id = (select auth.uid())
     or (
       c.applicant_id = (select auth.uid())
       and exists (select 1 from public.messages m where m.conversation_id = c.id and m.sender_role = 'recruiter')
     )
  order by c.last_message_at desc;
$$;

revoke all on function public.my_conversations() from public, anon;
grant execute on function public.my_conversations() to authenticated;

-- 3. Notifications ----------------------------------------------------------------------------

alter table public.notifications
  add column if not exists actor_id uuid references auth.users (id) on delete set null,          -- who it's about
  add column if not exists job_id uuid references public.jobs (id) on delete cascade,
  add column if not exists application_id uuid references public.applications (id) on delete set null,
  add column if not exists conversation_id uuid references public.conversations (id) on delete cascade,
  add column if not exists message_count integer not null default 1;                         -- "sent you 2 messages"

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('new_application', 'application_status', 'new_message', 'job_closed',
                  'job_closing_soon', 'job_expired'));

create index if not exists notifications_unread_chat_idx
  on public.notifications (user_id, conversation_id) where type = 'new_message' and read_at is null;
create index if not exists notifications_job_type_idx on public.notifications (job_id, type);

-- Fill the new columns on older rows from their links. Each id is only used if what it points
-- to still exists, so an old link to a deleted user, application or job can't stop the update.
update public.notifications n
set actor_id = u.id
from auth.users u
where n.type = 'new_application' and n.actor_id is null
  and n.link ~ '^/recruiter/candidates/[0-9a-f-]{36}'
  and u.id::text = substring(n.link from '^/recruiter/candidates/([0-9a-f-]{36})');

update public.notifications n
set application_id = a.id, job_id = a.job_id
from public.applications a
where n.type = 'new_application' and n.application_id is null
  and n.link ~ 'application=[0-9a-f-]{36}'
  and a.id::text = substring(n.link from 'application=([0-9a-f-]{36})');

update public.notifications n
set job_id = j.id
from public.jobs j
where n.type in ('application_status', 'job_closed') and n.job_id is null
  and n.link ~ '^/jobs/[0-9a-f-]{36}'
  and j.id::text = substring(n.link from '^/jobs/([0-9a-f-]{36})');

-- Status updates are from the job's recruiter: the card shows their logo.
update public.notifications n
set actor_id = j.recruiter_id
from public.jobs j
where n.type = 'application_status' and n.actor_id is null and j.id = n.job_id;

-- New rows from set_application_status() and close_job() only carry a /jobs/<id> link. Fill in
-- the job (and, for status updates, the recruiter) so the card can show the job's picture or
-- the recruiter's logo, without changing those two functions.
create or replace function public.notifications_fill_context()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.job_id is null and new.type in ('application_status', 'job_closed') and new.link ~ '^/jobs/[0-9a-f-]{36}' then
    select j.id into new.job_id from public.jobs j where j.id::text = substring(new.link from '^/jobs/([0-9a-f-]{36})');
  end if;
  if new.actor_id is null and new.type = 'application_status' and new.job_id is not null then
    select j.recruiter_id into new.actor_id from public.jobs j where j.id = new.job_id;
  end if;
  return new;
end;
$$;

revoke all on function public.notifications_fill_context() from public, anon, authenticated;

drop trigger if exists notifications_fill_context on public.notifications;
create trigger notifications_fill_context
  before insert on public.notifications
  for each row execute function public.notifications_fill_context();

-- 3a. New application → the job's recruiter, now with who / which job / which application.
create or replace function public.notify_new_application()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  job_row public.jobs;
  applicant_name text;
begin
  select j.* into job_row from public.jobs j where j.id = new.job_id;
  select coalesce(nullif(btrim(p.full_name), ''), 'Someone') into applicant_name
  from public.profiles p where p.id = new.applicant_id;

  insert into public.notifications (user_id, type, title, body, link, actor_id, job_id, application_id)
  values (
    job_row.recruiter_id,
    'new_application',
    coalesce(applicant_name, 'Someone') || ' applied for ' || job_row.title,
    nullif(btrim(new.pitch), ''),
    '/recruiter/candidates/' || new.applicant_id || '?application=' || new.id,
    new.applicant_id,
    new.job_id,
    new.id
  );
  return null;
end;
$$;

revoke all on function public.notify_new_application() from public, anon, authenticated;

-- 3b. New message → the other person. One unread notification per chat: further messages
-- update it ("sent you 3 messages", latest text, moved to the top) instead of adding rows.
create or replace function public.notify_new_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  conv public.conversations;
  recipient uuid;
  sender_name text;
  preview text := left(regexp_replace(btrim(new.body), '\s+', ' ', 'g'), 120);
  existing public.notifications;
begin
  select c.* into conv from public.conversations c where c.id = new.conversation_id;
  if new.sender_role = 'recruiter' then
    recipient := conv.applicant_id;
    select coalesce(nullif(btrim(rp.display_name), ''), 'A creator') into sender_name
    from public.recruiter_profiles rp where rp.id = conv.recruiter_id;
  else
    recipient := conv.recruiter_id;
    select coalesce(nullif(btrim(p.full_name), ''), 'Someone') into sender_name
    from public.profiles p where p.id = conv.applicant_id;
  end if;
  sender_name := coalesce(sender_name, 'Someone');

  select n.* into existing
  from public.notifications n
  where n.user_id = recipient and n.type = 'new_message'
    and n.conversation_id = conv.id and n.read_at is null
  order by n.created_at desc
  limit 1
  for update;

  if found then
    update public.notifications
    set message_count = existing.message_count + 1,
        title = sender_name || ' sent you ' || (existing.message_count + 1) || ' messages',
        body = preview,
        created_at = new.created_at
    where id = existing.id;
  else
    insert into public.notifications (user_id, type, title, body, link, actor_id, job_id, conversation_id, created_at)
    values (recipient, 'new_message', sender_name || ' sent you a message', preview,
            '/chat/' || conv.id, new.sender_id, conv.job_id, conv.id, new.created_at);
  end if;
  return null;
end;
$$;

revoke all on function public.notify_new_message() from public, anon, authenticated;

drop trigger if exists messages_notify_recipient on public.messages;
create trigger messages_notify_recipient
  after insert on public.messages
  for each row execute function public.notify_new_message();

-- Opening a chat also marks its message notification read.
create or replace function public.mark_conversation_read(conversation uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  update public.conversations c
  set recruiter_last_read_at = now()
  where c.id = conversation and c.recruiter_id = uid
    and (c.recruiter_last_read_at is null or c.recruiter_last_read_at < c.last_message_at);

  update public.conversations c
  set applicant_last_read_at = now()
  where c.id = conversation and c.applicant_id = uid
    and (c.applicant_last_read_at is null or c.applicant_last_read_at < c.last_message_at);

  update public.notifications n
  set read_at = now()
  where n.user_id = uid and n.type = 'new_message'
    and n.conversation_id = conversation and n.read_at is null;
end;
$$;

revoke all on function public.mark_conversation_read(uuid) from public, anon;
grant execute on function public.mark_conversation_read(uuid) to authenticated;

-- 3c. Listing reminders for recruiters, run daily by pg_cron at 9:00 AM India time.
--   * "<job> closes in 2 days" (or tomorrow / today), once per closing date, open jobs only.
--   * "<job> closed automatically" once the closing date passes without the recruiter closing it.
create or replace function public.send_listing_reminders()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (user_id, type, title, body, link, job_id)
  select j.recruiter_id,
         'job_closing_soon',
         j.title || case d.days_left
                      when 0 then ' closes today'
                      when 1 then ' closes tomorrow'
                      else ' closes in ' || d.days_left || ' days'
                    end,
         case when s.total = 0
           then 'No applicants yet. Extend the date if you need more time.'
           else s.total || case when s.total = 1 then ' applicant' else ' applicants' end
                || ' so far, ' || s.shortlisted || ' shortlisted. Extend the date if you need more time.'
         end,
         '/recruiter/jobs/' || j.id || '/applicants',
         j.id
  from public.jobs j
  cross join lateral (
    select ((j.apply_by at time zone 'Asia/Kolkata')::date - (now() at time zone 'Asia/Kolkata')::date) as days_left
  ) d
  cross join lateral (
    select count(*)::integer as total,
           count(*) filter (where a.status = 'shortlisted')::integer as shortlisted
    from public.applications a where a.job_id = j.id
  ) s
  where public.job_is_open(j)
    and d.days_left between 0 and 2
    and not exists (
      select 1 from public.notifications n
      where n.job_id = j.id and n.type = 'job_closing_soon'
        and n.created_at > j.apply_by - interval '3 days'
    );

  insert into public.notifications (user_id, type, title, body, link, job_id)
  select j.recruiter_id,
         'job_expired',
         j.title || ' closed automatically',
         'The closing date passed. You can reopen it from My job listings.',
         '/recruiter/jobs?tab=closed',
         j.id
  from public.jobs j
  where j.closed_at is null
    and j.apply_by <= now()
    and j.apply_by > now() - interval '7 days'
    and not exists (
      select 1 from public.notifications n
      where n.job_id = j.id and n.type = 'job_expired' and n.created_at >= j.apply_by
    );
end;
$$;

revoke all on function public.send_listing_reminders() from public, anon, authenticated;

create extension if not exists pg_cron;

-- 03:30 UTC = 9:00 AM India time. Scheduling the same name again replaces it.
select cron.schedule('influhunt-listing-reminders', '30 3 * * *', 'select public.send_listing_reminders()');

-- 3d. My notifications for the page, with the person's name and photo and the job's title
-- and picture. Own rows only. Never email or phone.
create or replace function public.my_notifications(max_rows integer default 50)
returns table (
  id uuid,
  type text,
  title text,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz,
  actor_id uuid,
  actor_name text,
  actor_avatar_url text,
  job_id uuid,
  job_title text,
  job_image_url text,
  application_id uuid,
  conversation_id uuid,
  message_count integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select n.id, n.type, n.title, n.body, n.link, n.read_at, n.created_at,
         n.actor_id,
         coalesce(rp.display_name, p.full_name),
         coalesce(rp.logo_url, p.avatar_url),
         n.job_id, j.title, coalesce(j.image_url, jrp.logo_url),
         n.application_id, n.conversation_id, n.message_count
  from public.notifications n
  left join public.recruiter_profiles rp on rp.id = n.actor_id
  left join public.profiles p on p.id = n.actor_id
  left join public.jobs j on j.id = n.job_id
  left join public.recruiter_profiles jrp on jrp.id = j.recruiter_id
  where n.user_id = (select auth.uid())
  order by n.created_at desc
  limit least(greatest(max_rows, 1), 100);
$$;

revoke all on function public.my_notifications(integer) from public, anon;
grant execute on function public.my_notifications(integer) to authenticated;
