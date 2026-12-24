import assert from 'node:assert/strict';
import {servePreview} from '../supabase/functions/beat-preview/serve.mjs';
const env={base:'https://test.invalid',anon:'reader',key:'server'};
const id='22222222-2222-4222-8222-222222222222';
const seller='11111111-1111-4111-8111-111111111111';
const version='33333333-3333-4333-8333-333333333333';
let published=false,details=null,reads=0,checks=0,object,broken=false;
async function mock(url,options){
  if(url.startsWith(env.base+'/rest/v1/listings?')){
    checks++;
    assert(url.includes('published=eq.true&id=eq.'+id));
    assert.equal(options.headers.Authorization,'Bearer reader');
    if(broken)return new Response(null,{status:500});
    return Response.json(published?[{seller_id:seller,beat_details:details}]:[]);
  }
  assert.equal(options.headers.Authorization,'Bearer server');
  reads++;object=url;
  const partial=options.headers.Range;
  const headers={'content-type':'audio/wav','cache-control':'public, max-age=3600'};
  if(partial)headers['content-range']='bytes 0-1/4';
  return new Response(options.method==='HEAD'?null:partial?'ab':'abcd',{headers,status:partial?206:200});
}
async function request(status,method='GET',range='',value=id){
 const headers={authorization:'Bearer visitor'};
 if(range)headers.range=range;
 const result=await servePreview(new Request(env.base+'/functions/v1/beat-preview?id='+value,{method,headers}),env,mock);
 assert.equal(result.status,status);
 assert.match(result.headers.get('cache-control'),/no-store/);
 assert.equal(result.headers.get('cdn-cache-control'),'no-store');
 assert(!result.headers.has('location'));
 return result;
}
await request(405,'POST');await request(204,'OPTIONS');
await request(404,'GET','','not-an-id');await request(416,'GET','bytes=0-5,10-12');
assert.equal(checks,0);
await request(404);assert.equal(reads,0);
published=true;
const base=env.base+'/storage/v1/object/authenticated/beat-previews/'+seller+'/'+id;
assert.equal(await (await request(200)).text(),'abcd');assert.equal(object,base);
details={preview_version:version};
const part=await request(206,'GET','bytes=0-1');
assert.equal(part.headers.get('content-range'),'bytes 0-1/4');assert.equal(await part.text(),'ab');
assert.equal(object,base+'-'+version+'.wav');
await request(200,'HEAD');
published=false;await request(404);await request(404,'GET','bytes=0-1');await request(404,'HEAD');
assert.equal(reads,3);
published=true;await request(200);assert.equal(reads,4);
broken=true;await request(503);assert.equal(reads,4);
console.log('PASS: private drafts, legacy playback, ranges, HEAD, revoked links, no-store, replacement, republish');
