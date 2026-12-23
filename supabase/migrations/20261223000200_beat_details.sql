begin;
do $$ begin
 if to_regclass('sndroom_archive.beat_details') is not null then
   alter table sndroom_archive.beat_details set schema public;
 end if;
end $$;
-- Keep old listings readable even without a details row.
create table if not exists public.beat_details (
 listing_id uuid primary key references public.listings(id) on delete cascade,
 kind text not null default 'beat' check(kind='beat'),
 bpm smallint not null check(bpm between 20 and 400),
 musical_key text not null check(musical_key ~ '^[A-G](#|b)? (maj|min)$'),
 subgenre text not null check(length(subgenre)<=50),
 tags text not null check(length(tags)<=160),
 credits text not null check(length(credits)<=160),
 cover text check(length(cover)<=160000 and cover ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$')
);
alter table public.beat_details enable row level security;
revoke all on public.beat_details from public,anon,authenticated;
grant select on public.beat_details to anon,authenticated;
grant insert,update,delete on public.beat_details to authenticated;
create policy published_details on public.beat_details for select to anon,authenticated
 using(exists(select from public.listings l where l.id=listing_id and l.published));
create policy own_details on public.beat_details for all to authenticated
 using(exists(select from public.listings l where l.id=listing_id and l.seller_id=(select auth.uid())))
 with check(exists(select from public.listings l where l.id=listing_id and l.seller_id=(select auth.uid())));
commit;
