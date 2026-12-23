// Run with Node 24. No network or Supabase credentials required.
import assert from 'node:assert/strict';
import {stripTypeScriptTypes} from 'node:module';
import {readFileSync} from 'node:fs';
import {inspectPage} from '../supabase/functions/verify-bandlink/check.mjs';
let handle,writes=0;
const deno={serve:fn=>handle=fn,env:{get:key=>key==='SUPABASE_URL'?'https://db.test':'test'}};
const mock=async(url,init)=>{
 if(url==='https://db.test/auth/v1/user')return Response.json({id:'owner'});
 if(url.startsWith('https://db.test/rest/')){
   assert.equal(JSON.parse(init.body).id,'owner');
   assert.equal(JSON.parse(init.body).url,'https://band.link/profile');
   writes++;return new Response();
 }
 assert(url.startsWith('https://band.link/'));
 if(url.endsWith('/redirect'))return Response.redirect('https://other.test/profile');
 const type=url.split('/').pop();
 return new Response(JSON.stringify({bandLink:{selected_domain:null,custom_domain:null,type,base_artist_id:1}}),{headers:{'Content-Type':'text/html'}});
};
const code=readFileSync('supabase/functions/verify-bandlink/index.ts','utf8');
new Function('Deno','fetch','inspectPage',stripTypeScriptTypes(code.replace(/^import .*;/,'')))(deno,mock,url=>inspectPage(url,mock));
for(const [url,valid] of [['https://band.link/profile',true],['https://band.link/release',false],['https://band.link/redirect',false],['https://other.test/profile',false]]){
 const res=await handle(new Request('https://db.test',{method:'POST',headers:{authorization:'Bearer test'},body:JSON.stringify({url})}));
 assert.equal(res.status,200);assert.equal((await res.json()).valid,valid);
}
assert.equal(writes,1);
console.log('PASS: artist, release, domain and redirect checks');
