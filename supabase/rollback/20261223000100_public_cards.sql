begin;
drop function public.save_author(text,text,text[],text,text,text[],text);
create schema if not exists sndroom_archive;
revoke all on schema sndroom_archive from public,anon,authenticated;
drop policy read_cards on public.author_cards;
drop policy write_card on public.author_cards;
revoke all on public.author_cards from public,anon,authenticated;
alter table public.author_cards set schema sndroom_archive;
commit;
