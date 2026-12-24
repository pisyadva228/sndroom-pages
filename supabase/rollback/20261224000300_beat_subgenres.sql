-- Preserve extra selections privately for a subsequent reapplication.
create schema if not exists sndroom_archive;
revoke all on schema sndroom_archive from public,anon,authenticated;
create table if not exists sndroom_archive.beat_subgenres(listing_id uuid primary key, styles text[] not null);
revoke all on sndroom_archive.beat_subgenres from public,anon,authenticated;
insert into sndroom_archive.beat_subgenres
  select listing_id,subgenres from public.beat_details
  on conflict(listing_id) do update set styles=excluded.styles;
drop function public.save_beat_styles(uuid,text,text,integer,text,text,text,smallint,text,text[],text,uuid);
drop trigger sync_beat_subgenres on public.beat_details;
drop function sndroom_internal.sync_beat_subgenres();
alter table public.beat_details drop column subgenres;
