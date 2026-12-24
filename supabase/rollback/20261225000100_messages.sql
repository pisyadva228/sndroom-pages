begin;
do $$ begin
 if exists(select from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='dm_rooms')
 and not exists(select from pg_publication where pubname='supabase_realtime' and puballtables) then
   alter publication supabase_realtime drop table public.dm_rooms;
 end if;
end $$;
drop function public.dm_command(text,uuid,text,uuid,uuid,bigint);
drop function sndroom_chat.command(text,uuid,text,uuid,uuid,bigint);
drop policy dm_participants on public.dm_messages;
drop policy dm_members on public.dm_rooms;
drop policy dm_own_blocks on public.dm_blocks;
create schema if not exists sndroom_archive;
revoke all on schema sndroom_archive from public,anon,authenticated;
revoke all on public.dm_rooms,public.dm_messages,public.dm_blocks,public.dm_reports from public,anon,authenticated;
alter table public.dm_reports set schema sndroom_archive;
alter table public.dm_messages set schema sndroom_archive;
alter table public.dm_blocks set schema sndroom_archive;
alter table public.dm_rooms set schema sndroom_archive;
commit;
