-- One transaction for the two tables. RLS stays in force for the caller.
create function public.edit_beat(p_id uuid,p_title text,p_description text,p_price integer,
 p_genre text,p_tags text,p_cover text,p_bpm smallint,p_key text)
returns void language plpgsql security invoker set search_path='' as $$
begin
 update public.listings set title=btrim(p_title),description=p_description,price=p_price,genre=btrim(p_genre)
 where id=p_id and seller_id=auth.uid();
 if not found then raise exception 'Beat unavailable' using errcode='42501'; end if;
 -- For pre-metadata listings, allow the owner to supply missing BPM and key.
 insert into public.beat_details(listing_id,bpm,musical_key,subgenre,tags,credits,cover)
 values(p_id,p_bpm,p_key,'',p_tags,'',p_cover)
 on conflict (listing_id) do update set tags=excluded.tags,cover=excluded.cover;
end $$;
revoke all on function public.edit_beat(uuid,text,text,integer,text,text,text,smallint,text) from public,anon;
grant execute on function public.edit_beat(uuid,text,text,integer,text,text,text,smallint,text) to authenticated;
