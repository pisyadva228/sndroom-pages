-- Fresh Supabase project only. Never run against the existing Tatnet database.
begin;
create table public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text not null check (char_length(btrim(display_name)) between 2 and 40),
 roles text[] not null default '{}' check (roles <@ array['artist','beatmaker','vocalist','engineer','sound_designer','cover_designer','motion_designer','video_editor','samplemaker']::text[]),
 bio text not null default '' check (char_length(bio)<=500),
 avatar_path text check (avatar_path = id::text || '/avatar')
);
alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select, update(display_name, roles, bio, avatar_path) on public.profiles to authenticated;
create policy own_profile on public.profiles for select to authenticated using (id=(select auth.uid()));
create policy edit_profile on public.profiles for update to authenticated
 using (id=(select auth.uid())) with check (id=(select auth.uid()));

create function public.sndroom_profile() returns trigger language plpgsql
security definer set search_path = '' as $$
declare
 metadata jsonb := new.raw_user_meta_data;
 nick text := btrim(metadata->>'display_name');
begin
 insert into public.profiles(id,display_name,roles)
 values (new.id,case when char_length(nick) between 2 and 40 then nick else 'SNDRoom' end,
 case when jsonb_typeof(metadata->'roles')='array'
 then array(select distinct value from jsonb_array_elements_text(metadata->'roles')
 where value in ('artist','beatmaker','vocalist','engineer','sound_designer','cover_designer','motion_designer','video_editor','samplemaker')) else '{}'::text[] end);
 return new;
end;
$$;
revoke execute on function public.sndroom_profile() from public,anon,authenticated;
create trigger sndroom_signup after insert on auth.users for each row execute function public.sndroom_profile();

create table public.listings (
 id uuid primary key default gen_random_uuid(),
 seller_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
 title text not null check (char_length(btrim(title)) between 1 and 70),
 price integer not null check (price between 1 and 1000000),
 genre text not null check (char_length(btrim(genre)) between 1 and 50),
 description text not null default '' check (char_length(description)<=500),
 published boolean not null default false,
 created_at timestamptz not null default now()
);
create index listings_owner on public.listings(seller_id);
create index listings_feed on public.listings(created_at desc) where published;
alter table public.listings enable row level security;
revoke all on public.listings from public,anon,authenticated;
grant select on public.listings to anon,authenticated;
grant insert(id,title,price,genre,description), update(title,price,genre,description,published), delete on public.listings to authenticated;
create policy catalog on public.listings for select to anon,authenticated using (published);
create policy manage_listings on public.listings for all to authenticated
 using (seller_id=(select auth.uid())) with check (seller_id=(select auth.uid()));

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values
 ('profile-avatars','profile-avatars',false,2097152,array['image/png','image/jpeg','image/webp']),
 ('beat-previews','beat-previews',true,20971520,array['audio/mpeg','audio/mp4','audio/ogg','audio/wav','audio/x-wav','audio/flac']),
 ('beat-originals','beat-originals',false,52428800,array['audio/mpeg','audio/mp4','audio/ogg','audio/wav','audio/x-wav','audio/flac','application/zip','application/x-zip-compressed']);
create policy avatar_owner on storage.objects for all to authenticated
 using (bucket_id='profile-avatars' and name=(select auth.uid())::text || '/avatar')
 with check (bucket_id='profile-avatars' and name=(select auth.uid())::text || '/avatar');
-- Keys: <seller uuid>/<listing uuid>. Only previews have a public download URL.
create policy beat_owner on storage.objects for all to authenticated
 using (bucket_id in ('beat-previews','beat-originals') and (storage.foldername(name))[1]=(select auth.uid())::text)
 with check (bucket_id in ('beat-previews','beat-originals') and (storage.foldername(name))[1]=(select auth.uid())::text
 and exists (select 1 from public.listings l where l.seller_id=(select auth.uid()) and name=l.seller_id::text || '/' || l.id::text));
commit;
