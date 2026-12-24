-- First make beat-previews private via Storage. Never modify storage.objects directly.
do $$ begin
 if (select public from storage.buckets where id='beat-previews') is distinct from false then
  raise exception 'Make beat-previews private before applying this migration';
 end if;
end $$;

-- Existing work keeps its original preview path until the first replacement.
alter table public.beat_details add column if not exists preview_version uuid;
create policy insert_clip_version on storage.objects for insert to authenticated
with check (
 bucket_id='beat-previews' and
 name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}-[0-9a-f-]{36}[.]wav$' and
 exists(select from public.listings l where l.seller_id=(select auth.uid())
   and left(name,74)=l.seller_id::text||'/'||l.id::text||'-')
);

create function public.save_beat_edit(p_id uuid,p_title text,p_description text,p_price integer,
 p_genre text,p_tags text,p_cover text,p_bpm smallint,p_key text,p_subgenre text,p_credits text,p_version uuid)
returns void language plpgsql security invoker set search_path='' as $$
begin
 -- edit_beat checks ownership and locks the listing. Any later error rolls back both writes.
 perform public.edit_beat(p_id,p_title,p_description,p_price,p_genre,p_tags,p_cover,p_bpm,p_key);
 if p_version is not null and not exists(
   select from storage.objects where bucket_id='beat-previews'
   and name=auth.uid()::text||'/'||p_id::text||'-'||p_version::text||'.wav'
 ) then raise exception 'Missing clip'; end if;
 update public.beat_details set bpm=p_bpm,musical_key=p_key,subgenre=p_subgenre,credits=p_credits,
   preview_version=coalesce(p_version,preview_version)
 where listing_id=p_id;
 if not found then raise exception 'Beat unavailable'; end if;
end $$;
revoke all on function public.save_beat_edit(uuid,text,text,integer,text,text,text,smallint,text,text,text,uuid) from public,anon;
grant execute on function public.save_beat_edit(uuid,text,text,integer,text,text,text,smallint,text,text,text,uuid) to authenticated;
