// Local only. playwright-core 1.49.1, Chromium 131. Set CHROME to executable.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',args:['--no-sandbox']});
const base='https://sn.test/';
const problems=[];
const people=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'];
const profile={display_name:'Alias',roles:['beatmaker'],bio:'',avatar_path:null};
let card,listing,details,original,preview,failUpload=false;
function wav(seconds){
  const n=16000*seconds,b=Buffer.alloc(n+44);
  b.write('RIFF');b.writeUInt32LE(n+36,4);b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);
  b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);
  b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n,40);
  for(let i=0;i<n/2;i++)b.writeInt16LE(4000*Math.sin(i/3),44+i*2);
  return b;
}
const sample=seconds=>({buffer:wav(seconds),mimeType:'audio/wav',name:'test.wav'});
const picture={buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64'),name:'test.png',mimeType:'image/png'};
async function session(index,width){
 const page=await browser.newPage({viewport:{width,height:900}});
 page.setDefaultTimeout(4500);
 page.on('pageerror',e=>{problems.push(e.message);console.error(e.message)});
 const user={id:people[index],email:'private'+index+'@example.invalid',user_metadata:{}};
 await page.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url()),p=u.pathname,q=u.searchParams,m=req.method();
  const send=(json,status=200)=>route.fulfill({json,status});
  if(u.origin+'/'!==base)return route.abort();
  if(p==='/auth-config.js')return route.fulfill({contentType:'text/javascript',body:"window.SNDROOM_AUTH={url:'https://sn.test',key:'test'}"});
  if(p==='/auth/v1/token')return send({user,expires_in:3600,token_type:'bearer',access_token:'local-token',refresh_token:'local-refresh'});
  if(p==='/auth/v1/user')return send(user);
  if(p==='/auth/v1/logout')return send({});
  if(p==='/rest/v1/profiles')return send(index?{...profile,avatar_path:null}:profile);
  if(p==='/rest/v1/rpc/save_author'){
    const d=req.postDataJSON();
    if(index!==0)return send({code:'23505',message:'duplicate'},409);
    Object.assign(profile,{display_name:d.p_name,bio:d.p_bio,roles:d.p_roles,avatar_path:d.p_path});
    card={id:user.id,username:d.p_username,nickname:d.p_name,roles:d.p_roles,bio:d.p_bio,links:d.p_links,avatar:d.p_avatar};
    return send(null);
  }
  if(p==='/rest/v1/author_cards')return send(card&&(!q.has('id')||q.get('id')==='eq.'+card.id)?[card]:[]);
  if(p==='/rest/v1/listings'){
    if(m==='POST'){listing={...req.postDataJSON(),seller_id:user.id,published:false};return send({})}
    if(m==='DELETE'){listing=details=null;return send({})}
    if(m==='PATCH'){assert(original&&preview&&details);listing.published=true;return send({id:listing.id})}
    return send(listing?.published?[{...listing,beat_details:details}]:[]);
  }
  if(p==='/rest/v1/beat_details'){
    if(m==='POST'){details=req.postDataJSON();return send({})}
    return send([details]);
  }
  if(p.startsWith('/storage/v1/object/')){
    if(m==='POST'){
      if(p.includes('/beat-originals/')) original=req.postDataBuffer();
      if(p.includes('/beat-previews/')){
        if(failUpload)return send({message:'upload failed'},400);
        const body=req.postDataBuffer(),start=body.indexOf('RIFF');
        assert(start>=0);
        preview=body.subarray(start,start+body.readUInt32LE(start+4)+8);
      }
      return send({Key:p});
    }
    if(m==='DELETE'){original=null;return send([])}
    if(p.includes('/public/beat-previews/') && p.endsWith('/'+listing.seller_id+'/'+listing.id))
      return route.fulfill({body:preview,contentType:'audio/wav'});
    return send({message:'private'},403);
  }
  if(p.startsWith('/assets/')||p.endsWith('.svg'))return route.fulfill({status:404});
  if(/^\/(vendor\/)?[\w.-]+\.(js|html|css)$/.test(p))return route.fulfill({path:p.slice(1)});
  return route.abort();
 });
 return page;
}
const responsive=async page=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),page.url());
async function login(page){
 await page.goto(base+'account.html');
 await page.fill('#loginForm [name=email]','private@example.invalid');
 await page.fill('#loginForm [name=password]','test-only-credential');
 await page.click('#loginForm button');
 await page.waitForSelector('#profileForm input[name=share]:enabled');
 assert.equal(await page.locator('[value=developer]').count(),0);
 await responsive(page);
}
let current;
try{
 const a=current=await session(0,1366);
 await login(a);
 await a.check('[name=share]');
 await a.fill('[name=handle]','@AL_ias');
 await a.fill('[name=socials]','javascript:alert(1)');
 await a.click('#profileForm button[type=submit]');
 await a.getByText(/Проверь площадки/).waitFor();
 await a.fill('[name=socials]','https://t.me/alias');
 await a.fill('[name=bio]','Test bio');
 await a.setInputFiles('[name=avatar]',picture);
 await a.click('#profileForm button[type=submit]');
 await a.waitForSelector('#publicLink');
 assert.equal(card.username,'al_ias');assert(card.avatar.startsWith('data:image/jpeg'));
 await a.click('#publicLink');
 await a.getByText(/Пока нет опубликованных/).waitFor();
 await a.goto(base+'demo.html#catalog');
 await a.getByText(/Пока нет опубликованных/).waitFor();
 await a.click('[data-tab=create]');
 await responsive(a);
 await a.fill('[name=title]','Skyline');
 await a.fill('[name=price]','0');
 assert(!await a.locator('[name=price]').evaluate(el=>el.checkValidity()));
 await a.fill('[name=price]','1400');
 await a.selectOption('[name=genre]','Трэп');
 await a.fill('[name=subgenre]','Дрилл');
 await a.fill('[name=bpm]','138');
 await a.selectOption('[name=musical_key]','F# min');
 await a.fill('[name=tags]','fog, night');
 await a.fill('[name=credits]','@guest');
 await a.setInputFiles('[name=cover]',picture);
 await a.check('[name=publish]');
 await a.setInputFiles('[name=preview]',sample(3));
 await a.setInputFiles('[name=delivery]',sample(3));
 const submit=()=>a.click('#listingForm button');
 await submit();await a.getByText(/совпадают/).waitFor();
 await a.setInputFiles('[name=delivery]',sample(4));
 failUpload=true;await submit();await a.getByText(/Ошибка загрузки/).waitFor();assert(!listing&&!original);
 failUpload=false;await submit();
 await a.waitForSelector('#tracks h3');
 assert(listing.published);assert(details.cover.startsWith('data:image/jpeg'));
 await responsive(a);
 await a.click('[data-tab=create]');
 await a.fill('[name=title]','Device only');
 await a.fill('[name=price]','1');
 await a.selectOption('[name=genre]','Поп');
 await a.fill('[name=bpm]','100');await a.selectOption('[name=musical_key]','A min');
 await a.setInputFiles('[name=preview]',sample(1));await a.setInputFiles('[name=delivery]',sample(2));
 await submit();await a.getByText('Device only',{exact:true}).waitFor();
 await a.reload();await a.getByText('Device only',{exact:true}).waitFor();
 assert.equal(await a.locator('#tracks h3').count(),1);
 await a.click('[data-role=buyer]');await a.click('.track .price');
 await a.click('#checkout .primary');await a.waitForSelector('.order');
 const download=a.waitForEvent('download');
 await a.getByRole('button',{name:'Пример лицензии'}).click();
 const doc=readFileSync(await (await download).path(),'utf8');
 for(const word of ['Демо-документ','Device only','Продавец: Alias @al_ias','Покупатель: Alias @al_ias','1 ₽','Номер тестового заказа','Дата:'])assert(doc.includes(word),word);
 assert(!doc.includes('private0@'));
 const b=current=await session(1,375);
 await b.goto(base+'demo.html#catalog');
 await b.waitForSelector('#tracks h3');
 await responsive(b);
 assert.equal(await b.locator('#tracks h3').count(),1);
 assert(!await b.locator('body').innerText().then(s=>s.includes('private0@')));
 await b.click('.track .play-btn');
 await b.waitForFunction(()=>document.querySelector('.scrub input').valueAsNumber>0);
 assert.equal(await b.evaluate(async path=>(await fetch(path)).status,'/storage/v1/object/beat-originals/'+people[0]+'/'+listing.id),403);
 for(const q of ['skyline','fog','трэп','дрилл','138','F# min','@AL_ias','битмейкер','Alias','@guest']){
   await b.fill('[name=q]',q);await b.click('#lookup button');
   assert.equal(await b.locator('#tracks h3').count(),1,q);
 }
 await b.click('.track .name a');await b.waitForSelector('#tracks h3');
 assert.equal(await b.locator('h1').innerText(),'Alias');
 await responsive(b);
 await b.goto(base+'demo.html#create');await b.waitForSelector('[name=bpm]');await responsive(b);
 await b.goto(base+'demo.html?source=local#catalog');await b.getByText(/пока нет записей/).waitFor();
 await b.click('[data-source=demo]');assert.equal(await b.locator('#tracks h3').count(),4);
 await b.click('[data-role=buyer]');
 await b.click('.track .like');
 await b.click('[data-tab=favorites]');assert.equal(await b.locator('#tracks h3').count(),1);
 await b.goto(base+'demo.html?artists=1#catalog');
 await b.waitForSelector('#results .person');assert.equal(await b.locator('.track').count(),0);
 await b.goto(base+'account.html?mode=signup');await b.waitForSelector('#signupForm');
 assert.equal(await b.locator('#signupForm input[name=roles]').count(),9);
 await responsive(b);
 await login(b);await b.check('[name=share]');await b.fill('[name=handle]','AL_ias');
 await b.click('#profileForm button[type=submit]');await b.getByText(/уже занят/).waitFor();
 await b.click('#signOut');await b.waitForSelector('#loginForm');
 assert.deepEqual(problems,[]);
 console.log('PASS: login/logout, profiles, forms, cleanup, two sessions, preview playback, search, 375/1366');
}catch(e){
 console.error(e.message,await current?.url(),(await current?.locator('body').innerText()).slice(0,440));process.exitCode=1;
}finally{await browser.close()}
