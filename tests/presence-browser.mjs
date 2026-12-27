// Browser integration, entirely synthetic API fixtures. No production calls.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/chromium',args:['--no-sandbox']});
const base='https://sn.test/', id='11111111-1111-4111-8111-111111111111', beat='22222222-2222-4222-8222-222222222222';
const card={id,username:'test_author',nickname:'Test author',roles:['beatmaker'],bio:'',links:[],avatar:null};
const listing={id:beat,seller_id:id,title:'Fixture',price:1000,genre:'Trap',description:'',published:true,beat_details:{kind:'beat',bpm:140,musical_key:'A min',tags:'',subgenres:['Rage'],credits:'',cover:null}};
let state=null, peerState=null, writes=0, fail=false;
const problems=[];
async function page(actor=id){
 const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
 p.setDefaultTimeout(5000);p.on('pageerror',e=>problems.push(e.message));
 await p.route('**/*',async r=>{
  const req=r.request(),url=new URL(req.url()),path=url.pathname,method=req.method(),q=url.searchParams;
  if(url.origin+'/'!==base)return r.abort();
  const send=(json,status=200)=>r.fulfill({json,status});
  if(path==='/auth-config.js')return r.fulfill({contentType:'text/javascript',body:"window.SNDROOM_AUTH={url:'https://sn.test',key:'test'}"});
  const user={id:actor,email:'fixture@example.invalid',user_metadata:{}};
  if(path==='/auth/v1/token')return send({user,expires_in:3600,token_type:'bearer',access_token:'local-token',refresh_token:'local-refresh'});
  if(path==='/auth/v1/user')return send(user);
  if(path==='/auth/v1/logout')return send({});
  if(path==='/rest/v1/profiles')return send({display_name:card.nickname,roles:card.roles,bio:'',avatar_path:null});
  if(path==='/rest/v1/author_cards')return send([card]);
  if(path==='/rest/v1/listings')return send([listing]);
  if(path==='/rest/v1/beat_details')return send([]);
  if(path==='/rest/v1/dm_rooms')return send([]);
  if(path==='/rest/v1/dm_messages')return send([]);
  if(path==='/rest/v1/dm_blocks')return send([]);
  if(path==='/rest/v1/author_presence'){
    if(fail)return send({message:'fixture unavailable'},500);
    if(method==='POST'){
      writes++;const input=req.postDataJSON();assert.equal(input.user_id,actor);
      const entry={user_id:actor,share_activity:input.share_activity,last_seen_at:input.share_activity?new Date().toISOString():null};
      if(actor===id)state=entry;else peerState=entry;
      return send(entry);
    }
    if(method==='PATCH'){
      writes++;assert.equal(q.get('share_activity'),'eq.true');
      if(!state?.share_activity)return send([]);
      state.last_seen_at=new Date().toISOString();return send([state]);
    }
    return send([state,peerState].filter(e=>e&&(!q.has('user_id')||q.get('user_id')==='eq.'+e.user_id||q.get('user_id').startsWith('in.'))&&(!q.has('share_activity')||e.share_activity)));
  }
  if(path.startsWith('/functions/')||path.startsWith('/storage/'))return r.fulfill({status:404});
  if(path==='/')return r.fulfill({path:'index.html'});
  if(/^\/(vendor\/)?[\w.-]+\.(js|html|css)$/.test(path)||path.startsWith('/assets/'))return r.fulfill({path:path.slice(1)});
  return r.abort();
 });
 return p;
}
try{
 const owner=await page();
 await owner.goto(base+'account.html');
 await owner.fill('#loginForm [name=email]','fixture@example.invalid');
 await owner.fill('#loginForm [name=password]','test-only-credential');
 await owner.click('#loginForm button');
 await owner.waitForSelector('#showActivity:enabled');
 assert.equal(await owner.isChecked('#showActivity'),true);
 assert.equal(writes,0,'no write before opt-in');
 await owner.locator('.presence-prompt').getByRole('button',{name:'Показывать',exact:true}).click();
 await owner.getByText('Активность видна другим.').waitFor();
 assert.equal(state.share_activity,true);
 const viewer=await page();
 await viewer.goto(base+'beat.html?id='+beat);
 await viewer.locator('#by .author-presence').getByText('В сети',{exact:true}).waitFor();
 assert.equal(await viewer.locator('#by .author-presence').evaluate(n=>getComputedStyle(n).color),'rgb(142, 216, 172)');
 await viewer.goto(base+'profile.html?u=test_author');
 await viewer.locator('.author-presence').getByText('В сети',{exact:true}).waitFor();
 await viewer.goto(base+'flow.html');
 await viewer.locator('.current .author-presence').getByText('В сети',{exact:true}).waitFor();
 // The label engine handles elapsed time without using fixture data as real activity.
 assert.equal(await viewer.evaluate(()=>sndPresence.label(new Date(Date.now()-15*60000).toISOString())),'Был(а) в сети 15 мин назад');
 const peer=await page('33333333-3333-4333-8333-333333333333');
 await peer.goto(base+'account.html');
 await peer.fill('#loginForm [name=email]','fixture-peer@example.invalid');
 await peer.fill('#loginForm [name=password]','test-only-credential');
 await peer.click('#loginForm button');
 await peer.waitForSelector('#showActivity:enabled');
 assert.equal(await peer.isChecked('#showActivity'),true);
 await peer.locator('.presence-prompt').getByRole('button',{name:'Скрыть',exact:true}).click();
 await peer.getByText('Активность скрыта.').waitFor();
 assert.equal(peerState.last_seen_at,null);
 await peer.goto(base+'messages.html?to=test_author');
 await peer.locator('#contact .author-presence').getByText('В сети',{exact:true}).waitFor();
 await owner.uncheck('#showActivity');
 await owner.getByText('Активность скрыта.').waitFor();
 assert.equal(state.last_seen_at,null);
 const before=writes;
 await viewer.goto(base+'beat.html?id='+beat);
 await viewer.locator('#single:not([hidden])').waitFor();
 await viewer.waitForTimeout(500);
 assert(await viewer.locator('#by .author-presence').isHidden());
 assert.equal(writes,before,'guests never write activity');
 fail=true;await viewer.reload();
 await viewer.locator('#single:not([hidden])').waitFor();
 await viewer.waitForTimeout(500);
 assert(await viewer.locator('#by .author-presence').isHidden());
 assert.equal(problems.length,0,problems.join('\n'));
 console.log('PASS: real mobile account, beat, profile, Flow, chat; default-on suggested, no writes before choice; no guest writes; disabling and API failure hide status');
}finally{await browser.close()}
