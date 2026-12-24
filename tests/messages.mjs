// Local integration. Real Postgres policies and supabase-js, simulated HTTP and Realtime transports.
import {PGlite} from '@electric-sql/pglite';
import {chromium} from 'playwright-core';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const pg=new PGlite(),browser=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',args:['--no-sandbox']});
const base='https://sn.test/',ids=[1,2,3].map(n=>n+'1111111-1111-4111-8111-111111111111');
const beat='45678901-1234-4567-8000-012345678901';
const sockets=new Map(),errors=[];
const names=['NOVA','Kite','Moon'];
try{
await pg.exec(`
create role anon;create role authenticated;create schema auth;
create function auth.uid() returns uuid language sql stable as $$select current_setting('request.uid')::uuid$$;
grant usage on schema auth to authenticated;
create table profiles(id uuid primary key);
create table author_cards(id uuid primary key,username text,nickname text,avatar text);
grant select on author_cards to authenticated;
create table listings(id uuid primary key,published boolean);
create table beat_details(listing_id uuid,kind text);
insert into listings values('${beat}',true);
`);
for(const [i,id] of ids.entries()){
 await pg.query('insert into profiles values($1)',[id]);
 await pg.query('insert into author_cards values($1,$2,$3,null)',[id,names[i].toLowerCase(),names[i]]);
}
await pg.exec(readFileSync('supabase/migrations/20261225000100_messages.sql','utf8'));
async function session(i,width){
 const page=await browser.newPage({viewport:{width,height:width<600?812:820},hasTouch:width<600});
 page.on('pageerror',e=>errors.push(e.message));
 page.setDefaultTimeout(4500);
 await page.addInitScript(id=>localStorage.setItem('sb-sn-auth-token',JSON.stringify({user:{id},access_token:'local',refresh_token:'mock',token_type:'bearer',expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600})),ids[i]);
 await page.routeWebSocket('**/*',ws=>ws.onMessage(raw=>{
   const [join,ref,topic,event,payload]=JSON.parse(raw);
   const filters=payload.config?.postgres_changes||[];
   if(event==='phx_join')sockets.set(i,{ws,join,topic});
   ws.send(JSON.stringify([join,ref,topic,'phx_reply',{status:'ok',response:{postgres_changes:filters.map((f,j)=>({...f,id:j+1}))}}]));
 }));
 await page.route('**/*',async r=>{
  const req=r.request(),url=new URL(req.url()),p=url.pathname,q=url.searchParams;
  if(url.origin+'/'!==base||p.includes('original')){errors.push(p);return r.abort()}
  if(p==='/auth-config.js')return r.fulfill({contentType:'text/javascript',body:"window.SNDROOM_AUTH={url:'https://sn.test',key:'test'}"});
  if(p==='/site.webmanifest')return r.abort();
  if(!p.startsWith('/rest/'))return r.fulfill({path:p.slice(1)});
  const table=p.split('/').pop(),d=req.postDataJSON();
  try{
   const json=await pg.transaction(async tx=>{
    await tx.exec("set local role authenticated;set local request.uid='"+ids[i]+"'");
    if(table==='dm_command'){
      await tx.query('select dm_command($1,$2,$3,$4,$5,$6)',[d.op,d.peer_id,d.content||'',d.beat,d.token,d.upto]);return null;
    }
    if(table==='author_cards'){
      const rows=(await tx.query('select * from author_cards')).rows;
      return rows.filter(x=>['username','nickname'].every(k=>!q.has(k)||x[k].toLowerCase().includes(q.get(k).slice(6).replaceAll('%','').toLowerCase()))&&(!q.get('id')?.startsWith('neq.')||x.id!==ids[i]));
    }
    if(table==='listings'){
      assert.equal(q.get('published'),'eq.true');assert(!q.get('select').includes('original'));
      return [{id:beat,title:'Slow Motion',price:2500,beat_details:{cover:null,kind:'beat'}}];
    }
    if(table==='dm_messages')return (await tx.query('select * from dm_messages where room_id=$1 order by id desc',[q.get('room_id').slice(3)])).rows;
    assert(['dm_rooms','dm_blocks'].includes(table));
    return (await tx.query('select * from '+table)).rows;
   });
   if(table==='dm_command'){
     if(['send','read'].includes(d.op))for(const j of [i,ids.indexOf(d.peer_id)]){
       const s=sockets.get(j);if(!s)continue;
       s.ws.send(JSON.stringify([s.join,null,s.topic,'postgres_changes',{ids:[2],data:{type:'UPDATE',schema:'public',table:'dm_rooms',record:{},columns:[]}}]));
     }
     return r.fulfill({status:204});
   }
   return r.fulfill({json});
  }catch(e){if(!e.message.startsWith('dm_'))errors.push(e.message);return r.fulfill({status:400,json:{message:e.message}})}
 });
 await page.goto(base+'messages.html');
 await page.waitForSelector('#mail');
 return page;
}
const a=await session(0,1366),b=await session(1,375),c=await session(2,375);
const send=async(p,msg)=>{await p.fill('#message',msg);await p.click('#submit');await p.getByText(msg,{exact:true}).last().waitFor()};
await a.fill('#lookupPerson','kite');await a.click('#rooms .person');
await send(a,'Привет! Как тебе этот бит?');
await b.waitForSelector('.inbox b:not([hidden])',{timeout:3500});
await b.click('#rooms .person');
await b.bringToFront();
await a.waitForSelector('[aria-label="Прочитано"]');
await b.fill('#message','Черновик');
await b.click('#emoji');await b.locator('.pick-moth').first().click();
await a.waitForSelector('.sticker-message [aria-label="На вайбе"]');
assert.equal(await b.inputValue('#message'),'Черновик');
await b.fill('#message','');
await b.click('#emoji');await b.click('.smile');assert.equal(await b.inputValue('#message'),'🔥');
await send(b,'Привет! Скинь послушать 🔥');
await a.click('#attach');await a.click('#choices .beat-tile');await a.click('#submit');
await b.waitForSelector('#history .beat-tile');
assert.equal(await b.getAttribute('#history .beat-tile','href'),'beat.html?id='+beat);
await send(b,'Классный бас. Какой тут BPM?');
await send(a,'152. Могу скинуть ещё пару вариантов.');
await b.getByText('152.',{exact:false}).last().waitFor();
assert.equal(await c.locator('#rooms .person').count(),0);
for(const [p,size] of [[a,'desktop'],[b,'mobile']]){
 assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth&&document.querySelector('#submit').getBoundingClientRect().bottom<=innerHeight));
 if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/SNDRoom-'+size+'.png'});
}
await b.click('#options');await b.getByText('Пожаловаться').click();await b.fill('#picker textarea','Спам');await b.click('#choices .primary');
await b.waitForSelector('#picker',{state:'hidden'});
await b.click('#options');await b.click('#choices .danger');await b.waitForSelector('#unblock');
await a.fill('#message','blocked');await a.click('#submit');await a.getByText('Переписка ограничена.').waitFor();
await b.click('#unblock');await b.waitForSelector('#submit');
await b.click('#back');await b.waitForSelector('#rooms .person');
assert.equal((await pg.query('select count(*) n from dm_reports')).rows[0].n,1);
assert.deepEqual(errors,[]);
console.log('PASS: messages, responsive, search, unread, receipts, card, emoji, block and report');
} finally {await browser.close();await pg.close()}
