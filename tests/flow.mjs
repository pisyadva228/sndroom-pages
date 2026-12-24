import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/tmp/chromium',args:['--no-sandbox']});
const base='https://sn.test/';
const rows=['Night Shift','After Hours','Low Tide'].map((title,i)=>({
  title,id:'beat-'+i,seller_id:'seller',price:3400,genre:i?'Трэп':'House',
  beat_details:{kind:'beat',bpm:152,musical_key:'F# min',subgenres:i?['Opium','Rage']:['Deep House']}
}));
// Silent media fixture, local browser only.
const silence=Buffer.alloc(44+16000*30);
silence.write('RIFF');silence.writeUInt32LE(silence.length-8,4);silence.write('WAVEfmt ',8);
for(const [offset,n] of [[16,16],[24,8000],[28,16000],[40,silence.length-44]])silence.writeUInt32LE(n,offset);
for(const [offset,n] of [[20,1],[22,1],[32,2],[34,16]])silence.writeUInt16LE(n,offset);
silence.write('data',36);
const problems=[];
try{
 for(const [width,height] of [[1366,800],[375,812]]){
  const page=await browser.newPage({viewport:{width,height},hasTouch:width<600});
  page.setDefaultTimeout(4000);
  page.on('pageerror',e=>problems.push(e.message));
  const cover=await page.evaluate(()=>document.createElement('canvas').toDataURL('image/jpeg'));
  let empty=false;
  const requests=[];
  await page.route('**/*',async r=>{
    const url=new URL(r.request().url()),p=url.pathname;
    if(url.origin+'/'!==base||p.includes('original')){problems.push(p);return r.abort()}
    if(p==='/auth-config.js')return r.fulfill({contentType:'text/javascript',body:"window.SNDROOM_AUTH={url:'https://sn.test',key:'test'}"});
    if(p==='/rest/v1/author_cards')return r.fulfill({json:[{id:'seller',nickname:'Omni',username:'omni',roles:[]}]});
    if(p==='/rest/v1/listings'){
      assert.equal(url.searchParams.get('published'),'eq.true');
      assert(!url.search.includes('original'));
      return r.fulfill({json:empty?[]:[...rows,rows[0],{...rows[0],id:'kit',beat_details:{kind:'kit'}}]});
    }
    if(p==='/rest/v1/beat_details')return r.fulfill({json:rows.map(b=>({listing_id:b.id,cover}))});
    if(p==='/functions/v1/beat-preview'){
      requests.push(url.searchParams.get('id'));
      const start=Number(r.request().headers().range?.match(/bytes=(\d+)/)?.[1]||0);
      return r.fulfill({status:206,headers:{'accept-ranges':'bytes','content-range':'bytes '+start+'-'+(silence.length-1)+'/'+silence.length},contentType:'audio/wav',body:silence.subarray(start)});
    }
    if(p==='/index.html')return r.fulfill({path:'index.html'});
    if(p==='/site.webmanifest')return r.abort();
    return r.fulfill({path:p.slice(1)});
  });
  await page.addInitScript(()=>localStorage.setItem('sndroom-likes','["beat-2"]'));

  await page.goto(base+"index.html");
  const entry=page.locator('.flow-entry'),box=await entry.boundingBox();
  assert(box.x+box.width<=width&&box.y+box.height<=height);
  if(width<600){
    assert(box.y>height-100);
    await page.evaluate(()=>scrollTo({top:500,behavior:'instant'}));
    assert.deepEqual(await entry.boundingBox(),box);
  }else{
    assert(box.x>(await page.locator('.bar .brand').boundingBox()).x);
    assert(box.x+box.width<=(await page.locator('#categories').boundingBox()).x);
  }
  await entry.click();
  await page.waitForSelector('.current');
  assert.equal(await page.locator('.flow-card').count(),3);
  assert.equal(await page.locator('.current h2').innerText(),'After Hours');
  assert.deepEqual(requests,[]);
  assert.equal(await page.locator('.current .dm-write').getAttribute('href'),'messages.html?to=omni&beat=beat-1');
  assert.equal(await page.locator('.current .artist').getAttribute('href'),base+'profile.html?u=omni');
  assert.equal(await page.locator('.current .more').getAttribute('href'),'beat.html?id=beat-1');
  await page.waitForSelector('.current img[src^="data:image/jpeg"]');
  await page.selectOption('#flowType','beat');
  assert.equal(await page.locator('.current img').getAttribute('src'),cover);
  await page.evaluate(()=>Object.defineProperty(navigator,'share',{value:({url})=>window.shared=url}));
  await page.click('.current .share');
  assert.equal(await page.evaluate(()=>window.shared),base+'beat.html?id=beat-1');
  await page.click('.current .save');
  assert(await page.evaluate(()=>JSON.parse(localStorage['sndroom-likes']).includes('beat-1')));
  await page.click('.current .level-button');
  await page.fill('.level-dialog input','31');await page.click('.level-dialog button');
  await page.click('.current .flow-art');
  await page.waitForFunction(()=>document.querySelector('audio').currentTime>0);
  await page.click('.current .toggle');
  await page.locator('.current input').fill('12');
  assert(await page.evaluate(()=>document.querySelector('audio').paused&&document.querySelector('audio').currentTime>=11));
  await page.click('.current .toggle');
  if(width>600){
    await page.keyboard.press('ArrowDown');
  }else{
    const c=await page.context().newCDPSession(page);
    for(const y of [610,550,450,350,240,165,130,128,127,0]){
      await c.send('Input.dispatchTouchEvent',{type:!y?'touchEnd':y===610?'touchStart':'touchMove',touchPoints:y?[{x:100,y}]:[]});
      await page.waitForTimeout(24);
    }
  }
  await page.waitForFunction(()=>document.querySelector('audio').src.endsWith('beat-0')&&!document.querySelector('audio').paused);
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(()=>document.querySelector('audio').volume),.31);
  assert.equal(await page.locator('.current h2').innerText(),'Night Shift');
  if(width>600){
    await page.mouse.move(600,420);await page.mouse.wheel(0,250);
    await page.waitForSelector('article:last-child.current');
    await page.waitForTimeout(500);
    await page.mouse.wheel(0,250);await page.waitForTimeout(400);
    assert.equal(await page.locator('.current h2').innerText(),'Low Tide');
  }
  await page.click('[data-order=latest]');
  assert.equal(await page.locator('.current h2').innerText(),'Night Shift');
  await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
  assert(await page.evaluate(()=>document.querySelector('audio').paused&&!document.querySelector('audio').hasAttribute('src')));
  empty=true;
  await page.reload();await page.getByText('Пока нет опубликованных битов.').waitFor();
  await page.close();
 }
 assert.deepEqual(problems,[]);
 console.log('Flow OK');
}finally{await browser.close()}
