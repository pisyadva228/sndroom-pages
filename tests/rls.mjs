// Run from the repository root with @electric-sql/pglite 0.3.14. In memory only.
import {PGlite} from '@electric-sql/pglite';
import {readFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const pg=new PGlite();
const sql=async s=>pg.exec(s);
const a='11111111-1111-4111-8111-111111111111', b='22222222-2222-4222-8222-222222222222';
const id='33333333-3333-4333-8333-333333333333';
const as=uid=>sql("reset role; set role "+(uid?'authenticated':'anon')+"; set request.uid='"+(uid||'')+"';");
const count=async(table,expected)=>assert.equal((await pg.query('select count(*) as n from '+table)).rows[0].n,expected,table);
const run=async (dir,file)=>sql(readFileSync('supabase/'+dir+'/'+file,'utf8'));
const migrations=readdirSync('supabase/migrations').filter(x=>x>'20261222000100_sndroom.sql').sort();
try{
await sql(`create publication supabase_realtime;create role service_role bypassrls;create role anon;create role authenticated;
create schema auth;create schema storage;
create table auth.users(id uuid primary key, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid',true),'')::uuid $$;
create table storage.buckets(id text,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text);
alter table storage.objects enable row level security;
create function storage.foldername(text) returns text[] language sql as $$ select string_to_array($1,'/') $$;
grant usage on schema auth,storage to anon,authenticated;
grant select,insert,delete,update on storage.objects to anon,authenticated;`);
await run('migrations','20261222000100_sndroom.sql');
await sql(`insert into auth.users values ('${a}','{"display_name":"Old","roles":["artist"]}'),('${b}','{"display_name":"Guest","roles":["developer","engineer"]}');`);
// Mirror the owner-only check already deployed after the repository baseline.
const omni='60fffab8-cffd-4918-ac6c-5cb4a57664c5';
const check=(await pg.query("select pg_get_constraintdef(oid) as def from pg_constraint where conrelid='public.profiles'::regclass and conname='profiles_roles_check'")).rows[0].def;
await sql(`alter table profiles drop constraint profiles_roles_check, add constraint profiles_roles_check ${check.replace("ARRAY[","ARRAY['developer'::text,")};
alter table profiles add check(id='${omni}' or not roles && array['developer']);
insert into auth.users values ('${omni}','{}');
update profiles set roles=array['developer'] where id='${omni}';`);
for(const f of migrations){
  if(f.endsWith('_preview_edits.sql')){
    // Simulate the private-bucket switch performed via the Storage API.
    await sql("update storage.buckets set public=false where id='beat-previews'");
  }
  if(f.endsWith('_beat_subgenres.sql')){
    await sql(`insert into public.listings(id,seller_id,title,price,genre) values('${id}','${a}','Legacy',100,'Old');
     insert into public.beat_details(listing_id,bpm,musical_key,subgenre,tags,credits) values('${id}',105,'A min','Old, custom','','');`);
  }
  await run('migrations',f);
  if(f.endsWith('_beat_subgenres.sql')){
    await count("beat_details where subgenres=array['Old, custom']",1);
    await sql("delete from listings where title='Legacy'");
  }
}
await as(omni);
await pg.query("select save_author('Omni','',array['developer'],null,'OnlyDev',array[]::text[],null)");
await count("author_cards where 'developer'=any(roles)",1);
await assert.rejects(sql('delete from author_cards'),/permission denied/);
await sql("reset role;insert into auth.users values ('44444444-4444-4444-8444-444444444444','{}')");
await as();await count("author_cards where nickname like 'Артист %' and bio='' and avatar is null",3);
await as();await count('author_cards',4);
await assert.rejects(pg.query('select * from profiles'),/permission denied/);
await as(a);await count('profiles',1);
const save=name=>pg.query("select save_author('Alias','bio',array['artist'],null,$1,array[]::text[],null)",[name]);
await save('My_Beat');
const link=url=>pg.query('update author_cards set links=array[$1::text] where id=auth.uid()',[url]);
await assert.rejects(link('https://band.link/song'),/Unverified/);
await assert.rejects(link('https://evil.example/artist'),/Invalid/);
await assert.rejects(pg.query("insert into bandlink_checks(id,url) values(auth.uid(),'https://band.link/song')"),/permission denied/);
await sql("reset role;insert into bandlink_checks(id,url) values('"+a+"','https://band.link/oqjav')");
await as(a);await link('https://band.link/oqjav');
await as(b);await count('bandlink_checks',0);
await assert.rejects(link('https://band.link/oqjav'),/Unverified/);
await as(a);await link('https://t.me/artist');
await sql(`insert into listings(id,title,price,genre) values('${id}','Test',1,'Pop');
insert into beat_details(listing_id,bpm,musical_key,subgenre,tags,credits) values('${id}',110,'A min','','','');
insert into storage.objects values('beat-originals','${a}/${id}'),('profile-avatars','${a}/avatar');`);
await sql('update listings set price=100000');
await assert.rejects(sql('update listings set price=100001'),/listings_price_check/);
await assert.rejects(sql('update listings set price=0'),/listings_price_check/);
await count('storage.objects',2);
await as(b);await count('listings',0);await count('beat_details',0);await count('storage.objects',0);
await assert.rejects(save('my_beat'),/unique/);
await assert.rejects(save('bad-name'),/check constraint/);
await assert.rejects(pg.query("update profiles set roles=array['developer']"),/check constraint/);
assert.equal((await pg.query("select display_name from profiles")).rows[0].display_name,'Guest');
assert.equal((await pg.query("update author_cards set nickname='No' where id<>auth.uid()")).affectedRows,0);
await as(a);await sql('update listings set published=true');
await as();await count('author_cards',4);await count('listings',1);await count('beat_details',1);await count('storage.objects',0);
await as(b);await count('listings',1);await count('beat_details',1);await count('storage.objects',0);
assert.equal((await pg.query("update beat_details set credits='No'")).affectedRows,0);
await assert.rejects(pg.query("insert into storage.objects values('beat-originals',$1)",[a+'/'+id]),/row-level/);
const edit=(title,tag='ambient')=>pg.query("select public.edit_beat($1,$2,'body',900,'Pop',$3,null,110::smallint,'A min')",[id,title,tag]);
await assert.rejects(edit('foreign'),/unavailable/);
assert.equal((await pg.query("update listings set published=false,title='foreign'")).affectedRows,0);
await as();await assert.rejects(edit('anon'),/permission denied/);
await as(a);await edit('Revised');
await assert.rejects(edit('partial','x'.repeat(161)),/check constraint/);
await count("listings where title='Revised' and price=900",1);
await count("beat_details where tags='ambient'",1);
await sql('update listings set published=false');
await count('storage.objects',2);
await as();await count('listings',0);await count('beat_details',0);
await as(b);await assert.rejects(edit('foreign draft'),/unavailable/);
assert.equal((await pg.query('update listings set published=true')).affectedRows,0);
await as(a);await sql('update listings set published=true');
await as();await count("listings where title='Revised'",1);
const version='77777777-7777-4777-8777-777777777777';
const replace=ver=>pg.query("select public.save_beat_edit($1,'Next','body',800,'House','test',null,142::smallint,'C maj','UK','@user',$2)",[id,ver]);
const upload=()=>pg.query("insert into storage.objects values('beat-previews',$1)",[a+'/'+id+'-'+version+'.wav']);
await assert.rejects(replace(null),/permission denied/);
await as(b);await assert.rejects(upload(),/row-level/);await assert.rejects(replace(null),/unavailable/);
await as(a);await assert.rejects(replace(version),/Missing clip/);
await count("listings where title='Revised'",1);
await upload();await replace(version);await replace(null);
await count("beat_details where bpm=142 and musical_key='C maj' and subgenre='UK' and credits='@user' and preview_version='"+version+"'",1);
await as(b);await count('storage.objects',0);await assert.rejects(replace(version),/unavailable/);
const saveStyles=arr=>pg.query("select public.save_beat_styles($1,'Styles','body',800,'House','test',null,142::smallint,'C maj',$2::text[],'@user',null)",[id,arr]);
const five=['Deep House','Tech House','Bass House','Afro House','Acid House'];
await assert.rejects(saveStyles(five),/unavailable/);
await as();await count('storage.objects',0);
await assert.rejects(saveStyles(five),/permission denied/);
await as(a);
await count("beat_details where subgenres=array['UK']",1);
await assert.rejects(saveStyles([...five,'Six']),/Invalid subgenre/);
await count("listings where title='Next'",1);
await assert.rejects(sql("update beat_details set subgenres=array['a','b','c','d','e','f']"),/Invalid subgenre/);
await assert.rejects(saveStyles(['House','house']),/Invalid subgenre/);
await saveStyles(five);await saveStyles([]);await count("beat_details where subgenre='' and cardinality(subgenres)=0",1);
await saveStyles(five);await saveStyles(five.toReversed());
await count("beat_details where subgenre='Acid House' and preview_version='"+version+"'",1);
await as();await count("beat_details where cardinality(subgenres)=5",1);
await sql('reset role');
// Direct messages: two participants, one unrelated authenticated account and a guest.
const dm=(op,peer,body='',beat=null,upto=null,token=crypto.randomUUID())=>
  pg.query("select public.dm_command($1,$2,$3,$4,$5,$6)",[op,peer,body,beat,token,upto]);
await as();await assert.rejects(dm('send',a,'guest'),/permission denied/);
await as(a);
await assert.rejects(dm('send',a,'self'),/dm_invalid/);
await assert.rejects(dm('send',b,'','00000000-0000-0000-0000-000000000000'),/dm_beat/);
await assert.rejects(dm('send',b,'x'.repeat(2001)),/dm_invalid/);
await dm('send',b,'Привет 🔥',id,null,id);
await dm('send',b,'Привет 🔥',id,null,id);
await count('dm_messages',1);
await count('dm_rooms where unread_b=1',1);
const msg=(await pg.query('select * from dm_messages')).rows[0];
assert.equal(msg.sender,a);
await as(omni);await count('dm_rooms',0);await count('dm_messages',0);
await assert.rejects(dm('read',a,'',null,msg.id),/dm_invalid/);
await assert.rejects(dm('report',a,'spam',null,msg.id),/dm_invalid/);
await assert.rejects(sql("insert into dm_messages(room_id,sender,body,nonce) values('"+msg.room_id+"','"+a+"','spoof',gen_random_uuid())"),/permission denied/);
await assert.rejects(sql("update dm_rooms set unread_b=0"),/permission denied/);
await as(b);await count('dm_messages',1);
await dm('read',a,'',null,msg.id);
await count('dm_rooms where unread_b=0 and seen_b='+msg.id,1);
await dm('send',a,'Ответ');await count('dm_rooms',1);
await dm('report',a,'Спам',null,msg.id);
await assert.rejects(pg.query('select * from dm_reports'),/permission denied/);
await dm('block',a);await assert.rejects(dm('send',a,'blocked'),/dm_blocked/);
await as(a);await count('dm_blocks',0);await assert.rejects(dm('send',b,'blocked'),/dm_blocked/);
await as(b);await dm('unblock',a);
await sql("reset role;update dm_messages set created_at=now()-interval '1 hour';update listings set published=false");
await as(a);await assert.rejects(dm('send',b,'secret',id),/dm_beat/);
for(let i=0;i<5;i++)await dm('send',b,'message '+i);
await assert.rejects(dm('send',b,'too fast'),/dm_limit/);
await sql("reset role;update listings set published=true");await count('dm_reports',1);
console.log('PASS: messages RLS, third account, sender, reads, limits, reports, blocks and withdrawn beat');
for(const f of [...migrations].reverse())await run('rollback',f);
await count('profiles',4);await count('listings',1);await count('sndroom_archive.author_cards',2);
for(const f of migrations)await run('migrations',f);
await as();await count('author_cards',4);await count('beat_details',1);await count('beat_details where cardinality(subgenres)=5',1);
await as(a);await count('dm_messages',7);await count('dm_rooms',1);await assert.rejects(save(null),/permission denied/);await as();await count('author_cards',4);
console.log('PASS: signup, privacy, handle, ownership, permissions, storage, rollback, restore');
} catch(e){ console.error(e.message,e.detail,e.where);process.exitCode=1; }
finally{await pg.close()}
