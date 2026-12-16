-- "Last active" that matches reality (2026-12-16). Safe to run more than once;
-- adds, never drops.
--
-- Before, a trainer's "Last active" for a client only counted workout
-- sessions, so a client who opened the app, weighed in or did a check-in
-- still looked like they'd gone quiet.
--
--   * clients.last_seen_at: when the client last opened the app.
--   * touch_last_seen(): the app calls this on opening and on coming back on
--     screen. It only ever sets the caller's own client row to now().
--   * Backfill from each linked client's last sign-in, so it isn't blank.

alter table public.clients add column if not exists last_seen_at timestamptz;

create or replace function public.touch_last_seen() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then
    return;
  end if;
  -- Let the client-update guard allow this one system field.
  perform set_config('trainhog.claiming', '1', true);
  update clients set last_seen_at = now() where user_id = auth.uid();
end;
$$;
revoke execute on function public.touch_last_seen() from public, anon;
grant execute on function public.touch_last_seen() to authenticated;

-- Done inside one block so the client-update guard lets it through.
do $$
begin
  perform set_config('trainhog.claiming', '1', true);
  update public.clients c
    set last_seen_at = u.last_sign_in_at
    from auth.users u
    where c.user_id = u.id
      and u.last_sign_in_at is not null
      and (c.last_seen_at is null or c.last_seen_at < u.last_sign_in_at);
end;
$$;
