begin;
create table public.support_tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  topic text not null check (topic in ('registration','code','forgot','wrongcode','username','profile','avatar','links','online','flow','search','favorites','publish','price','genres','preview','recut','works','unpublish','contact','buy','chat','report','bug','other')),
  question text not null check (char_length(btrim(question)) between 5 and 1200),
  status text not null default 'pending' check(status in ('pending','escalated','answered')),
  answer text check(answer is null or char_length(btrim(answer)) between 1 and 2000),
  created_at timestamptz not null default now(),
  answered_at timestamptz,
  owner_notified_at timestamptz,
  constraint support_response_state check(
    (status in ('pending','escalated') and answer is null and answered_at is null)
    or (status='answered' and answer is not null and answered_at is not null and answered_at>=created_at)
  )
);
create index support_tickets_owner_time on public.support_tickets(user_id,created_at desc);
create index support_tickets_pending_time on public.support_tickets(created_at) where status='pending';
alter table public.support_tickets enable row level security;
revoke all on table public.support_tickets from PUBLIC,anon,authenticated;
grant select on table public.support_tickets to authenticated;
grant insert(id,user_id,topic,question) on table public.support_tickets to authenticated;
create policy support_select_own on public.support_tickets for select to authenticated using ((select auth.uid())=user_id);
create policy support_insert_own on public.support_tickets for insert to authenticated with check ((select auth.uid())=user_id and status='pending' and answer is null and answered_at is null);
create function public.guard_support_create() returns trigger language plpgsql security invoker set search_path='' as $fn$
begin
  if auth.uid() is null or new.user_id<>auth.uid() then raise exception 'Support authorization required' using errcode='42501'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.user_id::text,0));
  if (select count(*) from public.support_tickets where user_id=new.user_id and created_at>=now()-interval '24 hours')>=5 then
    raise exception 'Support daily limit' using errcode='P0001';
  end if;
  if (select count(*) from public.support_tickets where user_id=new.user_id and status in ('pending','escalated'))>=3 then
    raise exception 'Support open limit' using errcode='P0001';
  end if;
  return new;
end $fn$;
revoke all on function public.guard_support_create() from PUBLIC,anon,authenticated;
create trigger guard_support_create before insert on public.support_tickets for each row execute function public.guard_support_create();
commit;