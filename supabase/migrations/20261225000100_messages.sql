begin;
create schema if not exists sndroom_chat;
revoke all on schema sndroom_chat from public,anon,authenticated;
grant usage on schema sndroom_chat to authenticated;
do $$
declare t text;
begin
  foreach t in array array['dm_rooms','dm_messages','dm_blocks','dm_reports'] loop
    if to_regclass('sndroom_archive.'||t) is not null then
      execute format('alter table sndroom_archive.%I set schema public',t);
    end if;
  end loop;
end $$;

create table if not exists public.dm_rooms(
  id uuid primary key default gen_random_uuid(),
  member_a uuid not null references public.profiles(id) on delete cascade,
  member_b uuid not null references public.profiles(id) on delete cascade,
  check(member_a<member_b), unique(member_a,member_b),
  last_id bigint not null default 0, last_text text not null default '',
  updated_at timestamptz not null default now(),
  unread_a int not null default 0, unread_b int not null default 0,
  seen_a bigint not null default 0, seen_b bigint not null default 0
);
create index if not exists dm_a on public.dm_rooms(member_a,updated_at desc);
create index if not exists dm_b on public.dm_rooms(member_b,updated_at desc);
create table if not exists public.dm_messages(
  id bigint generated always as identity primary key,
  room_id uuid not null references public.dm_rooms(id) on delete cascade,
  sender uuid not null references public.profiles(id) on delete cascade,
  body text not null check(length(body)<=2000),
  beat_id uuid, -- resolve against published listings at read time, never copy file paths
  nonce uuid not null, unique(sender,nonce),
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists dm_history on public.dm_messages(room_id,id desc);
create index if not exists dm_rate on public.dm_messages(sender,created_at desc);
create table if not exists public.dm_blocks(
  owner_id uuid not null references public.profiles(id) on delete cascade,
  peer uuid not null references public.profiles(id) on delete cascade,
  primary key(owner_id,peer), check(owner_id<>peer)
);
create table if not exists public.dm_reports(
  id uuid primary key default gen_random_uuid(),
  reporter uuid not null references public.profiles(id) on delete cascade,
  message_id bigint not null references public.dm_messages(id) on delete cascade,
  reason text not null check(length(reason) between 1 and 500),
  created_at timestamptz not null default now(), unique(reporter,message_id)
);
alter table public.dm_rooms enable row level security;
alter table public.dm_messages enable row level security;
alter table public.dm_blocks enable row level security;
alter table public.dm_reports enable row level security;
revoke all on public.dm_rooms,public.dm_messages,public.dm_blocks,public.dm_reports from public,anon,authenticated;
grant select on public.dm_rooms,public.dm_messages,public.dm_blocks to authenticated;
create policy dm_members on public.dm_rooms for select to authenticated
  using ((select auth.uid()) in(member_a,member_b));
create policy dm_participants on public.dm_messages for select to authenticated
  using (exists(select from public.dm_rooms r where r.id=room_id and (select auth.uid()) in(r.member_a,r.member_b)));
create policy dm_own_blocks on public.dm_blocks for select to authenticated using(owner_id=(select auth.uid()));
-- Reports are intentionally inaccessible to clients. Only room metadata triggers a refresh.
do $$ begin
  if exists(select from pg_publication where pubname='supabase_realtime' and not puballtables) then
    alter publication supabase_realtime add table public.dm_rooms;
  end if;
end $$;

-- Sole write path. Both IDs are derived from the session and the chosen peer.
-- Serialize per sender for quotas, and per pair for simultaneous first messages and blocks.
create function sndroom_chat.command(op text,peer_id uuid,content text,beat uuid,token uuid,upto bigint)
returns void language plpgsql security definer set search_path='' as $$
declare
  me uuid:=auth.uid();
  lo uuid:=least(me,peer_id);
  hi uuid:=greatest(me,peer_id);
  room public.dm_rooms%rowtype;
  mid bigint;
  msg text:=btrim(coalesce(content,''),E' \n\t\r');
  remaining int;
begin
  if me is null or peer_id is null or me=peer_id then raise exception 'dm_invalid'; end if;
  perform pg_advisory_xact_lock(817,hashtext(me::text));
  perform pg_advisory_xact_lock(818,hashtext(lo::text||hi::text));
  select * into room from public.dm_rooms where member_a=lo and member_b=hi for update;
  if op='unblock' then
    delete from public.dm_blocks where owner_id=me and peer=peer_id;
  elsif op='block' then
    if room.id is null and not exists(select from public.author_cards where id=peer_id) then raise exception 'dm_invalid'; end if;
    insert into public.dm_blocks values(me,peer_id) on conflict do nothing;
  elsif op='report' then
    if msg='' or length(msg)>500 or not exists(select from public.dm_messages where id=upto and room_id=room.id and sender=peer_id)
      then raise exception 'dm_invalid'; end if;
    if (select count(*) from public.dm_reports where reporter=me and created_at>now()-interval '1 hour')>=10 then raise exception 'dm_limit'; end if;
    insert into public.dm_reports(reporter,message_id,reason) values(me,upto,msg) on conflict do nothing;
  elsif op='read' then
    if not exists(select from public.dm_messages where room_id=room.id and id=upto) then raise exception 'dm_invalid'; end if;
    if upto<=(case when me=lo then room.seen_a else room.seen_b end) then return; end if;
    select count(*) into remaining from public.dm_messages where room_id=room.id and sender=peer_id and id>upto;
    if me=lo then update public.dm_rooms set seen_a=upto,unread_a=remaining where id=room.id;
    else update public.dm_rooms set seen_b=upto,unread_b=remaining where id=room.id; end if;
  elsif op='send' then
    if token is null or (msg='' and beat is null) or length(msg)>2000 then raise exception 'dm_invalid'; end if;
    if exists(select from public.dm_messages where sender=me and nonce=token) then return; end if;
    if (select count(*) from public.author_cards where id in(me,peer_id))<>2 then raise exception 'dm_profile'; end if;
    if exists(select from public.dm_blocks where (owner_id=me and peer=peer_id) or (owner_id=peer_id and peer=me))
      then raise exception 'dm_blocked'; end if;
    if beat is not null and not exists(select from public.listings l left join public.beat_details d on d.listing_id=l.id
        where l.id=beat and l.published and coalesce(d.kind,'beat')='beat') then raise exception 'dm_beat'; end if;
    if (select count(*) from public.dm_messages where sender=me and created_at>now()-interval '1 minute')>=25
      or (select count(*) from public.dm_messages where sender=me and created_at>now()-interval '5 seconds')>=5
      or (room.id is null and (select count(distinct room_id) from public.dm_messages where sender=me and created_at>now()-interval '10 minutes')>=8)
      or exists(select from public.dm_messages where room_id=room.id and sender=me and body=msg and beat_id is not distinct from beat and created_at>now()-interval '10 seconds')
      then raise exception 'dm_limit'; end if;
    if room.id is null then insert into public.dm_rooms(member_a,member_b) values(lo,hi) returning * into room; end if;
    insert into public.dm_messages(room_id,sender,body,beat_id,nonce) values(room.id,me,msg,beat,token) returning id into mid;
    update public.dm_rooms set last_id=mid, last_text=left(case when beat is null then msg else '♫ Бит '||msg end,140),
      updated_at=clock_timestamp(),unread_a=unread_a+(me=hi)::int,unread_b=unread_b+(me=lo)::int where id=room.id;
  else raise exception 'dm_invalid'; end if;
end $$;
create function public.dm_command(op text,peer_id uuid,content text default '',beat uuid default null,token uuid default null,upto bigint default null)
returns void language sql security invoker set search_path='' as $$
  select sndroom_chat.command($1,$2,$3,$4,$5,$6)
$$;
revoke all on function sndroom_chat.command(text,uuid,text,uuid,uuid,bigint),public.dm_command(text,uuid,text,uuid,uuid,bigint) from public,anon,authenticated;
grant execute on function sndroom_chat.command(text,uuid,text,uuid,uuid,bigint),public.dm_command(text,uuid,text,uuid,uuid,bigint) to authenticated;
commit;
