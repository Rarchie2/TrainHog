-- Tighter security rules (2026-12-12). Safe to run more than once; changes
-- rules only, never data.
--
-- 1. Clients may change only their own app settings (easy view, community).
--    Before, the guard listed what clients could NOT change, so new trainer
--    fields (goals, injuries, programme, plan dates, name) were editable by
--    a client who called the database directly. Now it lists what they CAN.
-- 2. Community posts and reactions must belong to the client's own business.
-- 3. The helper functions can't be called by people who aren't signed in,
--    and the trigger function can't be called directly at all.
-- 4. The community_members view is for signed-in people only. It stays a
--    view that runs with its owner's rights on purpose: clients can't read
--    other clients' rows, and the view only hands out first names and
--    initials of opted-in members of the reader's own business.

-- 1 ------------------------------------------------------------------------
create or replace function public.guard_client_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('trainhog.claiming', true), '') = '1' or public.is_trainer(old.business_id) then
    return new;
  end if;
  -- A client: everything except their own settings must stay the same.
  if (to_jsonb(new) - 'easy_view' - 'community') is distinct from (to_jsonb(old) - 'easy_view' - 'community') then
    raise exception 'Not allowed';
  end if;
  return new;
end;
$$;

-- 2 ------------------------------------------------------------------------
drop policy if exists client_insert on public.community_posts;
create policy client_insert on public.community_posts for insert to authenticated
  with check (client_id in (select public.my_client_ids()) and business_id in (select public.my_business_ids()));

drop policy if exists client_write on public.post_reactions;
create policy client_write on public.post_reactions for insert to authenticated
  with check (client_id in (select public.my_client_ids()) and business_id in (select public.my_business_ids()));

-- 3 ------------------------------------------------------------------------
revoke execute on function public.is_trainer(uuid) from public, anon;
revoke execute on function public.my_client_ids() from public, anon;
revoke execute on function public.my_business_ids() from public, anon;
revoke execute on function public.claim_account() from public, anon;
revoke execute on function public.guard_client_update() from public, anon, authenticated;
grant execute on function public.is_trainer(uuid) to authenticated;
grant execute on function public.my_client_ids() to authenticated;
grant execute on function public.my_business_ids() to authenticated;
grant execute on function public.claim_account() to authenticated;

-- 4 ------------------------------------------------------------------------
revoke all on public.community_members from anon;
grant select on public.community_members to authenticated;
