-- Owner activity for /admin.html.
-- Aggregates only: no emails, no per-account rows, no network data.
-- Returns an empty object unless the caller's auth.uid() is the owner, and
-- anonymous callers cannot execute it at all (grant below).
-- Applied to project jejnmtjugnckzdhzceiq on 2026-12-15.

create or replace function public.owner_activity() returns jsonb
language sql security definer set search_path=public,auth as $f$
  select case when auth.uid() = '51e29ea4-6a3c-435f-a7a4-6cbf54f3e90d'::uuid then
    jsonb_build_object(
      'accounts_total',     (select count(*) from auth.users),
      'accounts_confirmed', (select count(*) from auth.users where email_confirmed_at is not null),
      'new_7d',             (select count(*) from auth.users where created_at > now()-interval '7 days'),
      'new_30d',            (select count(*) from auth.users where created_at > now()-interval '30 days'),
      'signed_in_7d',       (select count(*) from auth.users where last_sign_in_at > now()-interval '7 days'),
      'last_sign_in_at',    (select max(last_sign_in_at) from auth.users),
      'published_builds',   (select count(*) from public.community_builds),
      'newest_published_at',(select max(created_at) from public.community_builds))
  else '{}'::jsonb end
$f$;

revoke all on function public.owner_activity() from public, anon;
grant execute on function public.owner_activity() to authenticated;
