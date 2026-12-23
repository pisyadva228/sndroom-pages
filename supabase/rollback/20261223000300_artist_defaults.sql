begin;
drop trigger valid_artist_links on public.author_cards;
drop trigger profile_public_default on public.profiles;
drop function sndroom_internal.check_artist_links();
drop function sndroom_internal.new_card();
drop function sndroom_internal.seed_card(uuid);
grant delete on public.author_cards to authenticated;
-- Remove untouched placeholders only. Preserve user edits and existing public cards.
delete from public.author_cards where exists (
 select from sndroom_internal.seeded_cards s where s.id=author_cards.id and s.username=author_cards.username
) and username ~ '^artist_[0-9a-f]{16}$'
 and nickname='Артист '||right(username,6) and bio='' and avatar is null
 and roles='{}' and links='{}';
drop table sndroom_internal.seeded_cards;
drop table public.bandlink_checks;
commit;