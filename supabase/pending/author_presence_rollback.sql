-- Roll back only after removing the frontend feature. Removes stored opt-in flags and timestamps.
begin;
drop table if exists public.author_presence;
drop function if exists public.stamp_author_presence();
commit;
