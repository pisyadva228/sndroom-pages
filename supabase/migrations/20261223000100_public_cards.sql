begin;
-- No automatic publication of existing accounts. Restore archived rows on re-apply.
do $$ begin
 if to_regclass('sndroom_archive.author_cards') is not null then
   alter table sndroom_archive.author_cards set schema public;
 end if;
end $$;
create table if not exists public.author_cards (
 id uuid primary key references public.profiles(id) on delete cascade,
 username text not null check (username collate "C" ~ '^[A-Za-z0-9_]{3,24}$'),
 nickname text not null check (length(btrim(nickname)) between 2 and 40 and position('@' in nickname)=0),
 bio text not null check (length(bio)<=500),
 roles text[] not null,
 links text[] not null check (cardinality(links)<=10 and octet_length(links::text)<=5200),
 avatar text check (length(avatar)<=90000 and avatar ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$'),
 check (id='60fffab8-cffd-4918-ac6c-5cb4a57664c5' or not roles && array['developer'])
);
create unique index if not exists author_username_ci on public.author_cards(lower(username collate "C"));
alter table public.author_cards enable row level security;
revoke all on public.author_cards from public,anon,authenticated;
grant select on public.author_cards to anon,authenticated;
grant insert,update,delete on public.author_cards to authenticated;
create policy read_cards on public.author_cards for select to anon,authenticated using(true);
create policy write_card on public.author_cards for all to authenticated
 using (id=(select auth.uid())) with check(id=(select auth.uid()) and exists
 (select from public.profiles p where p.id=author_cards.id and p.roles=author_cards.roles));

-- One transaction for the private profile and the optional public snapshot.
create function public.save_author(p_name text,p_bio text,p_roles text[],p_path text,
 p_username text,p_links text[],p_avatar text) returns void
 language plpgsql security invoker set search_path='' as $$
declare uid uuid := auth.uid();
begin
 update public.profiles set display_name=p_name,bio=p_bio,roles=p_roles,avatar_path=p_path where id=uid;
 if not found then raise exception 'Profile missing'; end if;
 if p_username is null then
   delete from public.author_cards where id=uid;
 else
   insert into public.author_cards(id,username,nickname,bio,roles,links,avatar)
   values(uid,p_username,p_name,p_bio,p_roles,p_links,p_avatar)
   on conflict(id) do update set username=excluded.username,nickname=excluded.nickname,
   bio=excluded.bio,roles=excluded.roles,links=excluded.links,avatar=excluded.avatar;
 end if;
end $$;
revoke all on function public.save_author from public,anon;
grant execute on function public.save_author to authenticated;
commit;
