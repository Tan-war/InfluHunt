-- Platforms is now required: a recruiter profile counts as completed only when every
-- About you field is filled, including at least one platform.
--
-- Only the trigger function changes. Existing rows are not touched, so recruiters who saved
-- before this (with no platforms) keep profile_completed = true and their public page stays
-- up. The form asks them to pick a platform the next time they save.
create or replace function public.recruiter_profiles_fill()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.email := (select u.email from auth.users u where u.id = new.id);
  new.profile_completed :=
    coalesce(btrim(new.display_name), '') <> ''
    and coalesce(btrim(new.brand_name), '') <> ''
    and coalesce(btrim(new.primary_link), '') <> ''
    and coalesce(btrim(new.logo_url), '') <> ''
    and coalesce(btrim(new.niche), '') <> ''
    and coalesce(cardinality(new.platforms), 0) > 0;
  return new;
end;
$$;
