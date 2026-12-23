begin;
-- Only the verification endpoint writes successful checks. No browser write access.
create table public.bandlink_checks(
  id uuid primary key references public.profiles(id) on delete cascade,
  url text not null check(url ~ '^https://(band\.link|bnd\.lc)/[A-Za-z0-9_-]{1,100}$'),
  checked_at timestamptz not null default now()
);
alter table public.bandlink_checks enable row level security;
revoke all on public.bandlink_checks from public,anon,authenticated;
grant select on public.bandlink_checks to authenticated;
grant select,insert,update on public.bandlink_checks to service_role;
create policy read_own_check on public.bandlink_checks for select to authenticated using(id=(select auth.uid()));

-- Generated usernames are random. Never use email, private bio, name or avatar as defaults.
create schema if not exists sndroom_internal;
revoke all on schema sndroom_internal from public,anon,authenticated;
create table sndroom_internal.seeded_cards(
  id uuid primary key references public.profiles(id) on delete cascade,
  username text not null
);
revoke all on sndroom_internal.seeded_cards from public,anon,authenticated;
create function sndroom_internal.seed_card(uid uuid) returns void
language plpgsql security invoker set search_path='' as $$
declare handle text;
begin
  loop
    handle:='artist_'||substr(replace(gen_random_uuid()::text,'-',''),1,16);
    insert into public.author_cards(id,username,nickname,bio,roles,links)
      values(uid,handle,'Артист '||right(handle,6),'','{}','{}')
      on conflict do nothing;
    if found then
      insert into sndroom_internal.seeded_cards values(uid,handle);
      exit;
    end if;
    exit when exists(select from public.author_cards where id=uid);
  end loop;
end $$;
revoke execute on function sndroom_internal.seed_card(uuid) from public,anon,authenticated;
-- The existing signup function inserts profiles under its migration owner.
create function sndroom_internal.new_card() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  perform sndroom_internal.seed_card(new.id);
  return new;
end $$;
revoke execute on function sndroom_internal.new_card() from public,anon,authenticated;
create trigger profile_public_default after insert on public.profiles
for each row execute function sndroom_internal.new_card();
select sndroom_internal.seed_card(p.id) from public.profiles p
where not exists(select from public.author_cards c where c.id=p.id);

-- The old nullable RPC cannot delete a card as an authenticated user.
revoke delete on public.author_cards from authenticated;
create function sndroom_internal.check_artist_links() returns trigger
language plpgsql security invoker set search_path='' as $$
declare link text; platform text; seen text[]:='{}';
begin
  if cardinality(new.links)>5 then raise exception 'Too many links'; end if;
  foreach link in array new.links loop
    if link is null or length(link)>500 or link !~ '^https://(t\.me/[A-Za-z0-9_]{3,32}|instagram\.com/[A-Za-z0-9_.]{1,30}|soundcloud\.com/[A-Za-z0-9_-]{1,100}|youtube\.com/(@[A-Za-z0-9%._-]+|(channel|c|user)/[A-Za-z0-9_.-]+)|(band\.link|bnd\.lc)/[A-Za-z0-9_-]{1,100})$'
      then raise exception 'Invalid artist link'; end if;
    platform:=split_part(link,'/',3);
    if platform in ('band.link','bnd.lc') then
      platform:='band.link';
      if not exists(select from public.bandlink_checks k where k.id=new.id and k.url=link
        and (k.checked_at>now()-interval '10 minutes' or exists(
          select from public.author_cards c where c.id=new.id and link=any(c.links))))
        then raise exception 'Unverified BandLink'; end if;
    end if;
    if platform=any(seen) then raise exception 'Duplicate platform'; end if;
    seen:=array_append(seen,platform);
  end loop;
  return new;
end $$;
revoke execute on function sndroom_internal.check_artist_links() from public,anon,authenticated;
create trigger valid_artist_links before insert or update of links on public.author_cards
for each row execute function sndroom_internal.check_artist_links();
commit;