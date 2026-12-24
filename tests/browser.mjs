// Local only. playwright-core 1.49.1, Chromium 131. Set CHROME to executable.
import {servePreview} from '../supabase/functions/beat-preview/serve.mjs';
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',args:['--no-sandbox']});
const base='https://sn.test/';
const problems=[];
const people=['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222'];
const profile={display_name:'Alias',roles:['beatmaker'],bio:'',avatar_path:null};
let staged,failEdit=false,related=false,card,listing,details,original,preview,failUpload=false;
function wav(seconds){
  const n=16000*seconds,b=Buffer.alloc(n+44);
  b.write('RIFF');b.writeUInt32LE(n+36,4);b.write('WAVEfmt ',8);
  b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);
  b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);
  b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n,40);
  for(let i=0;i<n/2;i++)b.writeInt16LE(4000*Math.sin(i/3),44+i*2);
  if(seconds===45)b.fill(0,44,44+15*16000);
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
  if(p==='/functions/v1/verify-bandlink')return send({valid:req.postDataJSON().url==='https://band.link/oqjav',reason:'release'});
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
  if(p==='/functions/v1/beat-preview'){
    const response=await servePreview(new Request(req.url(),{method:m,headers:req.headers()}),
      {base:'https://test.invalid',anon:'reader',key:'server'},async(url,opts)=>{
        if(url.includes('/rest/v1/listings?')){
          assert(url.includes('published=eq.true'));
          return Response.json(listing?.published&&q.get('id')===listing.id?[{...listing,beat_details:details}]:[]);
        }
        const suffix=details.preview_version?'-'+details.preview_version+'.wav':'';
        assert(url.endsWith('/beat-previews/'+listing.seller_id+'/'+listing.id+suffix));
        const headers={'content-type':'audio/wav'};
        if(opts.headers.Range==='bytes=0-'){
          headers['content-range']='bytes 0-'+(preview.length-1)+'/'+preview.length;
          return new Response(preview,{status:206,headers});
        }
        return new Response(preview,{headers});
      });
    return route.fulfill({status:response.status,body:Buffer.from(await response.arrayBuffer()),headers:Object.fromEntries(response.headers)});
  }
  if(p==='/rest/v1/rpc/save_beat_styles'){
    if(failEdit)return send({},409);
    const d=req.postDataJSON();
    if(index!==0||d.p_id!==listing.id)return send({},403);
    for(const k of ['title','description','genre','price'])listing[k]=d['p_'+k];
    Object.assign(details,{tags:d.p_tags,cover:d.p_cover,subgenres:d.p_subgenres,subgenre:d.p_subgenres[0]||'',credits:d.p_credits,bpm:d.p_bpm,musical_key:d.p_key});
    if(d.p_version){details.preview_version=d.p_version;assert(staged.path.endsWith(listing.id+'-'+d.p_version+'.wav'));preview=staged.bytes}
    return send(null);
  }
  if(p==='/rest/v1/listings'){
    if(m==='POST'){listing={...req.postDataJSON(),seller_id:user.id,published:false};return send({})}
    if(m==='DELETE'){listing=details=null;return send({})}
    if(m==='PATCH'){assert(original&&preview&&details);listing.published=req.postDataJSON().published;return send({id:listing.id})}
    if(related&&q.has('seller_id')&&q.has('published')){
      assert.equal(q.get('seller_id'),'eq.'+people[0]);assert.equal(q.get('published'),'eq.true');
      return send([{...listing,beat_details:details},{...listing,id:people[1],title:'More',beat_details:details}]);
    }
    const own=q.get('seller_id')==='eq.'+user.id&&listing?.seller_id===user.id&&!q.has('published');
    return send(listing&&(listing.published||own)?[{...listing,beat_details:details}]:[]);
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
        const bytes=body.subarray(start,start+body.readUInt32LE(start+4)+8);
        if(p.endsWith('.wav'))staged={path:p,bytes};else preview=bytes;
      }
      return send({Key:p});
    }
    if(m==='DELETE'){original=null;return send([])}
    if(index===0&&p.endsWith('/beat-originals/'+user.id+'/'+listing.id)){
      const start=original.indexOf('RIFF');
      return route.fulfill({body:original.subarray(start,start+original.readUInt32LE(start+4)+8),contentType:'audio/wav'});
    }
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
 await page.waitForSelector('#profileForm input[name=handle]:enabled');
 assert.equal(await page.locator('[value=developer]').count(),0);
 await responsive(page);
}
let current;
try{
 const a=current=await session(0,1366);
 await login(a);
 assert.equal(await a.locator('[name=share]').count(),0);
 await a.fill('[name=handle]','@AL_ias');
 await a.fill('[name=telegram]','https://t.me.attacker.invalid/a');
 await a.click('#profileForm button[type=submit]');
 await a.getByText(/Проверь ссылку/).waitFor();
 await a.fill('[name=telegram]','https://t.me/alias');
 await a.fill('[name=instagram]','https://www.instagram.com/alias/');
 await a.fill('[name=soundcloud]','https://soundcloud.com/alias');
 await a.fill('[name=youtube]','https://youtube.com/@alias');
 await a.fill('[name=bandlink]','https://band.link/release');
 await a.click('#profileForm button[type=submit]');
 await a.getByText(/Нужна страница артиста/).waitFor();
 await a.fill('[name=bandlink]','https://band.link/oqjav');
 await a.fill('[name=bio]','Test bio');
 await a.setInputFiles('[name=avatar]',picture);
 await a.click('#profileForm button[type=submit]');
 await a.waitForSelector('#publicLink');
 assert.equal(card.username,'al_ias');assert(card.avatar.startsWith('data:image/jpeg'));
 await a.click('#publicLink');
 await a.getByText(/Пока нет опубликованных/).waitFor();
 assert.equal(await a.locator('.author-links a svg').count(),5);
 assert.equal(await a.locator('.author-links a[aria-label=BandLink]').getAttribute('href'),'https://band.link/oqjav');
 await a.goto(base+'demo.html#catalog');
 await a.getByText(/Пока нет опубликованных/).waitFor();
 await a.click('[data-tab=create]');
 await responsive(a);
 await a.fill('[name=title]','Skyline');
 await a.fill('[name=price]','0');
 assert(!await a.locator('[name=price]').evaluate(el=>el.checkValidity()));
 await a.fill('[name=price]','100001');assert(!await a.locator('[name=price]').evaluate(el=>el.checkValidity()));
 await a.fill('[name=price]','1400');
 assert.equal(await a.inputValue('#priceRange'),'14');
 await a.press('#priceRange','ArrowRight');assert.equal(await a.inputValue('[name=price]'),'1500');
 await a.fill('#beatPrice','1555');await a.click('[data-adjust="100"]');assert.equal(await a.inputValue('#beatPrice'),'1655');
 await a.click('[data-adjust="-100"]');assert.equal(await a.inputValue('#beatPrice'),'1555');
 for(const [from,to] of [[10000,10500],[30000,31000]]){
   await a.fill('#beatPrice',String(from));await a.press('#priceRange','ArrowRight');
   assert.equal(await a.inputValue('#beatPrice'),String(to));
 }
 await a.press('#priceRange','End');assert.equal(await a.inputValue('[name=price]'),'100000');
 assert(await a.isDisabled('[data-adjust="100"]'));
 await a.press('#priceRange','Home');assert.equal(await a.inputValue('[name=price]'),'1');
 await a.fill('[name=price]','1400');
 await a.selectOption('[name=genre]','Трэп');
 assert.equal(await a.innerText('#styleCount'),'Выбрано 0/5');
 const choose=async(page,name)=>page.check('#styleList [value="'+name+'"]');
 await a.fill('#styleSearch','дрилл');await choose(a,'Drill');
 await a.fill('#styleSearch','super trap');await choose(a,'Supertrap');
 await a.fill('#styleSearch',"plugg'n'b");await choose(a,'Pluggnb');
 await a.fill('#styleSearch','');await choose(a,'Hoodtrap');await choose(a,'New Jazz');
 assert.equal(await a.innerText('#styleCount'),'Выбрано 5/5');
 assert(await a.isDisabled('#styleList [value="Rage"]'));
 await a.click('#stylesDialog [aria-label="Удалить New Jazz"]');
 await choose(a,'Rage');await a.click('#stylesDone');
 assert.equal(await a.locator('.style-field .style-chip').count(),5);
 await a.click('.style-field .btn');await a.click('#stylesDialog [aria-label="Удалить Rage"]');await a.click('#stylesCancel');
 assert.equal(await a.locator('.style-field .style-chip').count(),5);
 await a.selectOption('[name=genre]','Поп');await a.keyboard.press('Escape');
 assert.equal(await a.inputValue('[name=genre]'),'Трэп');
 assert.equal(await a.inputValue('[name=title]'),'Skyline');
 await a.fill('[name=bpm]','138');
 await a.selectOption('[name=musical_key]','F# min');
 await a.fill('[name=tags]','fog, night');
 await a.fill('[name=credits]','@guest');
 await a.setInputFiles('[name=cover]',picture);
 await a.selectOption('[name=destination]','public');
 const submit=()=>a.click('#listingForm button[type=submit]');
 await a.setInputFiles('[name=delivery]',sample(45));
 await a.waitForSelector('#clipConfirm:enabled');
 // Simulate cancel and a fresh selection before the asynchronous close event.
 await a.evaluate(()=>{
   const input=document.querySelector('[name=delivery]');
   document.querySelector('#clipCancel').click();
   const files=new DataTransfer();
   files.items.add(new File([input.files[0]],'new.wav',{type:'audio/wav'}));
   input.files=files.files;input.dispatchEvent(new Event('change'));
 });
 await a.waitForSelector('#clipConfirm:enabled');
 await a.click('#clipCancel');await submit();await a.getByText(/Выбери и подтверди/).waitFor();
 await a.click('#editClip');await a.waitForSelector('#clipConfirm:enabled');
 const rect=await a.locator('#clipWave').boundingBox();
 await a.mouse.move(rect.x+10,rect.y+20);await a.mouse.down();await a.mouse.move(rect.x+rect.width/5,rect.y+20);await a.mouse.up();
 assert(Number(await a.inputValue('#clipStart'))>0);
 await a.press('#clipStart','End');
 assert.equal(Number(await a.inputValue('#clipStart')),15*44100);
 await a.click('#clipPlay');await a.waitForFunction(()=>parseFloat(document.querySelector('#clipCursor').style.left)>34);
 await a.click('#clipConfirm');
 failUpload=true;await submit();await a.getByText(/Ошибка загрузки/).waitFor();assert(!listing&&!original);
 failUpload=false;await submit();
 await a.waitForSelector('#tracks h3');
 assert(listing.published);assert.deepEqual(details.subgenres,['Drill','Supertrap','Pluggnb','Hoodtrap','Rage']);
 assert.equal(preview.readUInt32LE(40),30*44100*2);
 assert(original.includes(wav(45)));
 assert(preview.subarray(44+88200,44+88200+1024).some(v=>v!==0));
 assert(preview.length===44+30*44100*2);
 assert(!preview.equals(original));assert(details.cover.startsWith('data:image/jpeg'));
 await responsive(a);
 await a.click('[data-tab=create]');
 await a.fill('[name=title]','Device only');
 await a.fill('[name=price]','1');
 await a.selectOption('[name=genre]','Поп');await a.click('#stylesDone');
 await a.fill('[name=bpm]','100');await a.selectOption('[name=musical_key]','A min');
 await a.setInputFiles('[name=delivery]',sample(2));
 await a.waitForSelector('#clipConfirm:enabled');assert(await a.isDisabled('#clipStart'));
 await a.click('#clipConfirm');
 await submit();await a.getByText('Device only',{exact:true}).waitFor();
 const clip=await a.evaluate(async()=>{const file=await one('files',listings.find(x=>x.source==='local').previewId);return file.blob.size});
 assert.equal(clip,44+2*44100*2);
 await a.reload();await a.getByText('Device only',{exact:true}).waitFor();
 assert.equal(await a.locator('#tracks h3').count(),1);
 await a.click('.track h3 a');await a.waitForSelector('#single');assert(await a.isHidden('#share'));
 await a.goto(base+'demo.html?source=local#catalog');await a.waitForSelector('.track');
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
 await b.click('.track .level-button');await b.fill('.level-dialog input','37');await b.click('.level-dialog button');
 await b.click('.track .play-btn');
 await b.waitForFunction(()=>document.querySelector('.scrub input').valueAsNumber>0);
 assert.equal(await b.evaluate(async path=>(await fetch(path)).status,'/storage/v1/object/beat-originals/'+people[0]+'/'+listing.id),403);
 await b.click('.genres [aria-haspopup=dialog]');
 await choose(b,'Supertrap');await b.click('#stylesDone');assert(b.url().includes('subgenre=Supertrap'));
 await b.reload();await b.waitForSelector('#tracks h3');assert.equal(await b.locator('.genres .style-chip').count(),1);
 await b.click('.genres .style-chip');assert(!b.url().includes('subgenre='));
 await b.goto(base+'demo.html?subgenre=Soul#catalog');await b.waitForSelector('.genres .style-chip');assert.equal(await b.locator('#tracks h3').count(),0);
 await b.goto(base+'demo.html?subgenre=Super%20Trap#catalog');await b.waitForSelector('#tracks h3');await b.click('.genres .style-chip');
 for(const q of ['super trap','худтрэп','plugg n b','skyline','fog','трэп','дрилл','138','F# min','@AL_ias','битмейкер','Alias','@guest']){
   await b.fill('[name=q]',q);await b.click('#lookup button');
   assert.equal(await b.locator('#tracks h3').count(),1,q);
 }
 assert((await b.getAttribute('.track .dm-write','href')).endsWith('&beat='+listing.id));
 await b.click('.track .name span a');await b.waitForSelector('#tracks h3');
 assert.equal(await b.locator('h1').innerText(),'Alias');
 assert((await b.getAttribute('.author-info .dm-write','href')).startsWith('messages.html?to='));
 await responsive(b);
 related=true;await b.click('.track .cover a');await b.waitForSelector('#single');await responsive(b);
 await b.waitForSelector('#more .track');
 assert.equal(await b.locator('#more h3').count(),1);
 assert.equal(await b.innerText('#more h3'),'More');
 related=false;
 assert((await b.getAttribute('.studio-actions .dm-write','href')).endsWith('&beat='+listing.id));
 assert.equal(await b.inputValue('.level-dialog input'),'37');
 const link=b.url();assert(link.endsWith('beat.html?id='+listing.id));
 assert.equal(await b.locator('h1').innerText(),'Skyline');
 await b.click('#transport button');await b.waitForFunction(()=>document.querySelector('#transport input').valueAsNumber>0);
 await b.click('.full-like');assert.equal(await b.locator('.full-like').innerText(),'В избранном');
 await b.reload();await b.waitForSelector('#single');assert.equal(await b.locator('.full-like').innerText(),'В избранном');
 await b.click('.full-like');
 await b.evaluate(()=>Object.defineProperty(navigator,'share',{value:async d=>window.shared=d.url}));
 await b.click('#share');assert.equal(await b.evaluate(()=>window.shared),link);
 await b.goto(base+'works.html');await b.waitForSelector('#signin');
 current=a;
 await a.goto(base+'account.html');await a.click('.profile-actions [href="works.html"]');
 await a.waitForSelector('.work-row');await responsive(a);
 const stored=original;
 await a.click('.work-row button:first-child');await a.fill('#editor [name=title]','Edited');
 await a.fill('#editor [name=description]','New description');await a.selectOption('#editor [name=genre]','House');
 assert.equal(await a.innerText('#styleCount'),'Выбрано 0/5');
 await choose(a,'UK House');await choose(a,'Deep House');await a.click('#stylesDone');await a.fill('#editor [name=credits]','@nova');
 await a.fill('#editor [name=tags]','tag1,tag2');await a.fill('#beatPrice','99900');
 await a.click('[data-adjust="100"]');await a.setInputFiles('#editor [name=cover]',picture);
 await a.fill('#editor [name=bpm]','142');await a.selectOption('#editor [name=musical_key]','C maj');
 const previous=preview;
 await a.click('#replaceClip');await a.waitForSelector('#clipConfirm:enabled');await a.press('#clipStart','Home');
 await a.click('#clipPlay');await a.waitForFunction(()=>parseFloat(document.querySelector('#clipCursor').style.left)>0);
 await a.click('#clipConfirm');
 failEdit=true;await a.click('#editor [type=submit]');await a.getByText(/Не удалось сохранить изменения/).waitFor();
 assert.equal(preview,previous);assert.equal(original,stored);const firstUpload=staged;
 failEdit=false;await a.click('#editor [type=submit]');await a.waitForSelector('#editor',{state:'hidden'});
 await a.reload();await a.waitForSelector('.work-row');assert.equal(await a.innerText('.work-row h2'),'Edited');
 assert.equal(firstUpload,staged);assert(!preview.equals(previous));assert(!preview.subarray(88244,89268).some(Boolean));
 assert.equal(listing.price,100000);assert.equal(details.tags,'tag1,tag2');
 await a.setViewportSize({width:375,height:820});await responsive(a);
 await a.click('.work-row button:first-child');await a.waitForSelector('#editor');
 assert(await a.locator('#editor').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 assert.equal(await a.inputValue('#editor [name=bpm]'),'142');
 assert.equal(await a.inputValue('#editor [name=musical_key]'),'C maj');
 assert.equal(await a.locator('#editor .style-chip').count(),2);
 await a.click('#editor .style-field .btn');assert(await a.isChecked('#styleList [value="UK House"]'));
 assert(await a.locator('#stylesDialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 await a.click('#stylesCancel');
 assert.equal(await a.inputValue('#editor [name=credits]'),'@nova');
 await a.click('#replaceClip');await a.waitForSelector('#clipConfirm:enabled');
 await a.click('#clipCancel');
 await a.click('#cancel');await a.click('.work-row button:last-child');await a.getByText('Черновик',{exact:true}).waitFor();
 await b.goto(link);await b.getByText(/снят с публикации/).waitFor();assert(!await b.isVisible('#single'));
 const checkClip=()=>b.evaluate(async id=>(await fetch('/functions/v1/beat-preview?id='+id)).status,listing.id);
 assert.equal(await checkClip(),404);
 assert.equal(await b.evaluate(async url=>(await fetch(url)).status,'/storage/v1/object/public/beat-previews/'+people[0]+'/'+listing.id),403);
 await a.click('.work-row button:last-child');await a.waitForSelector('.state.live');
 assert.equal(original,stored);
 await a.setViewportSize({width:1366,height:900});await a.click('.work-row h2 a');await a.waitForSelector('#single');await responsive(a);
 await b.reload();await b.waitForSelector('#single');assert.equal(await b.innerText('#description'),'New description');
 assert.equal(await b.innerText('h1'),'Edited');assert.equal(await checkClip(),200);
 for(const t of ['UK House','Deep House','142 BPM','C maj'])assert((await b.innerText('#facts')).includes(t));
 assert((await b.innerText('#credits')).includes('@nova'));
 await b.click('#transport button');await b.waitForFunction(()=>document.querySelector('#transport input').valueAsNumber>0);
 await a.goto(base+'works.html');await a.click('.work-head a');
 await a.waitForSelector('[name=destination]');assert.equal(await a.inputValue('[name=destination]'),'draft');
 await a.fill('[name=title]','Draft');
 await a.selectOption('[name=genre]','Поп');await a.click('#stylesDone');await a.fill('[name=bpm]','100');await a.selectOption('[name=musical_key]','A min');
 await a.setInputFiles('[name=delivery]',sample(3));
 await a.waitForSelector('#clipConfirm:enabled');await a.click('#clipConfirm');await submit();
 await a.waitForSelector('.work-row');assert(!listing.published);assert.equal(await checkClip(),404);assert.equal(await a.innerText('.work-row h2'),'Draft');
 await a.click('.work-row button:last-child');await a.waitForSelector('.state.live');
 current=b;
 await b.goto(base+'demo.html#create');await b.waitForSelector('[name=bpm]');await responsive(b);
 await b.selectOption('[name=genre]','Электроника');
 await b.fill('#styleSearch','D&B');await choose(b,'Drum & Bass');
 await b.fill('#styleSearch','днб');assert(await b.isChecked('#styleList [value="Drum & Bass"]'));
 await b.click('#stylesDone');await b.click('.style-field .style-chip');assert.equal(await b.locator('.style-field .style-chip').count(),0);
 const track=await b.locator('#priceRange').boundingBox();
 await b.mouse.move(track.x+12,track.y+track.height/2);await b.mouse.down();
 await b.mouse.move(track.x+track.width/4,track.y+track.height/2,{steps:10});await b.mouse.up();
 const dragged=Number(await b.inputValue('#beatPrice'));
 assert(dragged>=4000 && dragged<=6000 && dragged%100===0);
 await b.click('[data-adjust="100"]');assert.equal(Number(await b.inputValue('#beatPrice')),dragged+100);
 await b.setInputFiles('[name=delivery]',sample(31));await b.waitForSelector('#clipConfirm:enabled');await responsive(b);
 assert(await b.locator('#clipDialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
 await b.click('#clipCancel');
 await b.setInputFiles('[name=delivery]',{name:'stems.zip',mimeType:'application/zip',buffer:Buffer.from('PK')});
 await b.waitForSelector('#zipAudio');await b.setInputFiles('#zipAudio',sample(30));
 await b.waitForSelector('#clipConfirm:enabled');assert(await b.isDisabled('#clipStart'));
 await b.click('#clipCancel');
 await b.goto(base+'demo.html?source=local#catalog');await b.getByText(/пока нет записей/).waitFor();
 await b.click('[data-source=demo]');assert.equal(await b.locator('#tracks h3').count(),4);
 await b.locator('.track h3 a').first().click();await b.waitForSelector('#single');
 assert.equal(await b.locator('#more .track').count(),3);
 await b.goto(base+'demo.html?source=demo#catalog');await b.waitForSelector('.track');
 await b.click('[data-role=buyer]');
 await b.click('.track .like');
 await b.click('[data-tab=favorites]');assert.equal(await b.locator('#tracks h3').count(),1);
 await b.goto(base+'demo.html?artists=1#catalog');
 await b.waitForSelector('#results .person');assert.equal(await b.locator('.track').count(),0);
 await b.goto(base+'account.html?mode=signup');await b.waitForSelector('#signupForm');
 assert.equal(await b.locator('#signupForm input[name=roles]').count(),9);
 await responsive(b);
 await login(b);await b.fill('[name=handle]','AL_ias');
 await b.click('#profileForm button[type=submit]');await b.getByText(/уже занят/).waitFor();
 await b.click('#signOut');await b.waitForSelector('#loginForm');
 const offerRows=[];
 await a.route('**/rest/v1/offers*',async r=>{
   const req=r.request(),q=new URL(req.url()).searchParams;
   assert(!q.get('select').includes('archive'));
   const record=offerRows.find(x=>'eq.'+x.id===q.get('id'));
   const send=json=>r.fulfill({json});
   if(req.method()==='POST'){
     const row={...req.postDataJSON(),seller_id:people[0],id:crypto.randomUUID()};
     assert(row.cover.startsWith('data:image/jpeg'));
     if(row.kind==='kit')assert(row.archive);
     delete row.archive;offerRows.push(row);return send({id:row.id});
   }
   if(req.method()==='PATCH'){assert.equal(q.get('seller_id'),'eq.'+people[0]);Object.assign(record,req.postDataJSON());return send({id:record.id})}
   if(record)return send(record);
   if(q.has('kind')){assert.equal(q.get('published'),'eq.true');return send(offerRows.filter(x=>x.published&&'eq.'+x.kind===q.get('kind')))}
   return send(offerRows);
 });
 await a.route('**/storage/v1/object/beat-originals/*/kits/*',r=>r.fulfill({json:{Key:'private'}}));
 for(const k of ['kit','mix','custom','cover','feat','collab']){
   await a.goto(base+'demo.html?kind='+k+'#create');
   await a.waitForSelector('.offer-editor');await responsive(a);
   const f=a.locator('.offer-editor');
   for(const [field,value] of Object.entries({title:k+' work',description:'Original text',details:'3 days',example:'https://example.org/demo'}))await f.locator('[name='+field+']').fill(value);
   await f.locator('[name=picture]').setInputFiles(picture);
   if(k==='kit')await f.locator('[name=archive]').setInputFiles({name:'kit.zip',mimeType:'application/zip',buffer:Buffer.from([80,75,3,4,0])});
   await f.locator('button').click();
   await a.waitForSelector('.offer-card');
   assert.equal(await a.innerText('.offer-card h3'),k+' work');
   await responsive(a);
 }
 await a.goto(base+'works.html');await a.waitForSelector('#manageOffers .offer-card');
 assert.equal(await a.locator('.offer-card').count(),6);
 await a.locator('.offer-actions button').first().click();await a.getByText('Драмкит · Черновик').waitFor();
 await a.locator('.offer-actions a[href*="offer="]').first().click();
 await a.fill('.offer-editor [name=title]','Edited kit');
 await a.selectOption('.offer-editor select','live');
 await a.click('.offer-editor button');await a.getByText('Edited kit').waitFor();
 assert(offerRows[0].published);
 assert.deepEqual(problems,[]);
 console.log('PASS: draft, edit, unpublish/republish, guest beat, favorites, share, login, profiles, cleanup, two sessions, preview playback, search, 375/1366');
}catch(e){
 console.error(e.stack,await current?.url(),(await current?.locator('body').innerText()).slice(0,440));process.exitCode=1;
}finally{await browser.close()}
