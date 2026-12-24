begin;
do $$ begin
 if to_regclass('sndroom_archive.offers') is not null then
   alter table sndroom_archive.offers set schema public;
 end if;
 if not exists(select from storage.buckets where id='beat-originals' and not public and file_size_limit>=52428800 and 'application/zip'=any(allowed_mime_types))
 then raise exception 'Private ZIP storage unavailable'; end if;
end $$;
create table if not exists public.offers(
 id uuid primary key default gen_random_uuid(),
 seller_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
 kind text not null check(kind in ('kit','mix','custom','cover','feat','collab')),
 title text not null check(length(btrim(title)) between 1 and 70),
 description text not null check(length(btrim(description)) between 1 and 1500),
 price int not null check(price between 1 and 100000),
 details text not null check(length(btrim(details)) between 1 and 180),
 example text not null check(length(example)<=500 and example ~ '^https://[a-zA-Z0-9.-]+(:443)?/[^[:space:]]+$'),
 cover text not null check(length(cover)<=300000 and cover ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$'),
 archive uuid, published boolean not null default false,
 created_at timestamptz not null default now(),
 check((kind='kit')=(archive is not null))
);
create index if not exists offers_feed on public.offers(kind,created_at desc) where published;
create index if not exists offers_owner on public.offers(seller_id,created_at desc);
alter table public.offers enable row level security;
revoke all on public.offers from public,anon,authenticated;
grant select(id,seller_id,kind,title,description,price,details,example,cover,published,created_at) on public.offers to anon,authenticated;
grant insert(kind,title,description,price,details,example,cover,archive,published),
 update(title,description,price,details,example,cover,archive,published) on public.offers to authenticated;
create policy offers_live on public.offers for select to anon,authenticated using(published);
create policy offers_own on public.offers for select to authenticated using(seller_id=(select auth.uid()));
create policy offers_create on public.offers for insert to authenticated with check(seller_id=(select auth.uid()));
create policy offers_edit on public.offers for update to authenticated using(seller_id=(select auth.uid())) with check(seller_id=(select auth.uid()));
-- Existing beat_owner permits owner reads only. A separate path cannot match a beat or preview key.
create policy kit_upload on storage.objects for insert to authenticated with check(
 bucket_id='beat-originals' and name ~ ('^'||(select auth.uid())::text||'/kits/[0-9a-f-]{36}[.]zip$'));
create function sndroom_internal.check_offer() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.seller_id is distinct from auth.uid() then raise exception 'Not owner'; end if;
 if new.kind='kit' and not exists(select from storage.objects where bucket_id='beat-originals'
 and name=new.seller_id::text||'/kits/'||new.archive::text||'.zip') then raise exception 'Missing kit'; end if;
 return new;
end $$;
create trigger check_offer before insert or update on public.offers for each row execute function sndroom_internal.check_offer();
revoke all on function sndroom_internal.check_offer() from public,anon,authenticated;
commit;
