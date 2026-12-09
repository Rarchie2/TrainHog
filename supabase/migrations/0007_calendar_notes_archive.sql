-- Jamie's feedback (2026-12-09). Safe to run more than once; adds, never drops.
--   * clients.calendar_notes: the trainer's notes on dates in one client's
--     calendar, e.g. [{"id": "...", "date": "2026-12-20", "text": "Race day"}].
--     Clients can read them but not change them.
--   * sessions.archived: a deleted session that clients have already done is
--     hidden from the library but kept, so their history still shows it.
--     (A session nobody has done is deleted outright.)
-- The per-day changes to a planned session use planned_sessions.plan, which
-- has existed since 0001.

alter table public.clients add column if not exists calendar_notes jsonb not null default '[]'::jsonb;
alter table public.sessions add column if not exists archived boolean not null default false;

-- Clients still can't change who they are, their business, their goals,
-- deload weeks or now their calendar notes.
create or replace function public.guard_client_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(current_setting('trainhog.claiming', true), '') <> '1' and not public.is_trainer(old.business_id) then
    if new.user_id is distinct from old.user_id or new.business_id is distinct from old.business_id
       or new.email is distinct from old.email or new.invite is distinct from old.invite
       or new.daily_goals is distinct from old.daily_goals or new.deload_weeks is distinct from old.deload_weeks
       or new.calendar_notes is distinct from old.calendar_notes then
      raise exception 'Not allowed';
    end if;
  end if;
  return new;
end;
$$;
