-- Disable new edits without losing active clips or exposing draft previews.
-- Keep the playback endpoint and private bucket. The column is retained for reapplication.
drop function public.save_beat_edit(uuid,text,text,integer,text,text,text,smallint,text,text,text,uuid);
drop policy insert_clip_version on storage.objects;
