begin;
create schema if not exists sndroom_archive;
revoke all on schema sndroom_archive from public,anon,authenticated;
drop policy published_details on public.beat_details;
drop policy own_details on public.beat_details;
revoke all on public.beat_details from public,anon,authenticated;
alter table public.beat_details set schema sndroom_archive;
commit;
