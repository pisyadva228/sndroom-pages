begin;
create table public.author_presence (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  share_activity boolean not null default true,
  last_seen_at timestamptz,
  check (share_activity or last_seen_at is null)
);
alter table public.author_presence enable row level security;
revoke all on public.author_presence from public, anon, authenticated;
grant select on public.author_presence to anon, authenticated;
grant insert(user_id,share_activity), update(user_id,share_activity) on public.author_presence to authenticated;
create policy presence_public on public.author_presence for select to anon, authenticated
  using ((share_activity and exists (select 1 from public.author_cards c where c.id = user_id)) or user_id = (select auth.uid()));
create policy presence_insert on public.author_presence for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy presence_update on public.author_presence for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Server time only; when disabled the timestamp is cleared immediately. No historical records.
create function public.stamp_author_presence() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  if new.share_activity then
    new.last_seen_at := pg_catalog.date_trunc('minute', pg_catalog.clock_timestamp());
  else
    new.last_seen_at := null;
  end if;
  return new;
end;
$$;
revoke all on function public.stamp_author_presence() from public, anon, authenticated;
create trigger stamp_author_presence before insert or update on public.author_presence
  for each row execute function public.stamp_author_presence();
commit;
