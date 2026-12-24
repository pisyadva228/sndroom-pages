-- Keep subgenre as the first value for older clients. A legacy label is opaque, even with commas.
alter table public.beat_details add column subgenres text[] not null default '{}';
update public.beat_details set subgenres=array[subgenre] where subgenre<>'';
do $$ begin
  if to_regclass('sndroom_archive.beat_subgenres') is not null then
    update public.beat_details d set subgenres=a.styles
      from sndroom_archive.beat_subgenres a
      where a.listing_id=d.listing_id and a.styles[1]=d.subgenre;
  end if;
end $$;
alter table public.beat_details add constraint beat_subgenres_limit
  check (cardinality(subgenres)<=5 and coalesce(array_ndims(subgenres),1)=1
    and coalesce(array_lower(subgenres,1),1)=1 and array_position(subgenres,null) is null);

create function sndroom_internal.sync_beat_subgenres() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if tg_op='INSERT' and cardinality(new.subgenres)=0 and new.subgenre<>'' then
    new.subgenres:=array[new.subgenre];
  elsif tg_op='UPDATE' and new.subgenres is not distinct from old.subgenres
      and new.subgenre is distinct from old.subgenre then
    if cardinality(old.subgenres)>1 then
      raise exception 'Update subgenres as a list' using errcode='23514';
    end if;
    new.subgenres:=case when new.subgenre='' then '{}'::text[] else array[new.subgenre] end;
  end if;
  if cardinality(new.subgenres)>5 or exists(
    select 1 from unnest(new.subgenres) s
      where s is null or length(s)>50 or btrim(s)=''
  ) or cardinality(new.subgenres)<>(select count(distinct lower(btrim(s))) from unnest(new.subgenres) s)
    then raise exception 'Invalid subgenre list' using errcode='23514';
  end if;
  new.subgenre:=coalesce(new.subgenres[1],'');
  return new;
end $$;
revoke all on function sndroom_internal.sync_beat_subgenres() from public,anon,authenticated;
create trigger sync_beat_subgenres before insert or update of subgenres,subgenre on public.beat_details
  for each row execute function sndroom_internal.sync_beat_subgenres();

create function public.save_beat_styles(p_id uuid,p_title text,p_description text,p_price integer,
 p_genre text,p_tags text,p_cover text,p_bpm smallint,p_key text,p_subgenres text[],p_credits text,p_version uuid)
returns void language plpgsql security invoker set search_path='' as $$
begin
  -- Reuse the owner and preview checks. Both writes commit or fail together.
  perform public.save_beat_edit(p_id,p_title,p_description,p_price,p_genre,p_tags,p_cover,p_bpm,p_key,
    coalesce((select subgenre from public.beat_details where listing_id=p_id),''),p_credits,p_version);
  update public.beat_details set subgenres=p_subgenres where listing_id=p_id;
  if not found then raise exception 'Beat unavailable' using errcode='42501'; end if;
end $$;
revoke all on function public.save_beat_styles(uuid,text,text,integer,text,text,text,smallint,text,text[],text,uuid) from public,anon;
grant execute on function public.save_beat_styles(uuid,text,text,integer,text,text,text,smallint,text,text[],text,uuid) to authenticated;
