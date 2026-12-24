// Public endpoint, private bucket. Never return storage URLs or forward caller credentials.
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export async function servePreview(req,{base,anon,key},send=fetch){
  const headers=new Headers({
    'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, HEAD, OPTIONS',
    'Access-Control-Allow-Headers':'Range','Access-Control-Expose-Headers':'Accept-Ranges, Content-Range, Content-Length',
    'Cache-Control':'private, no-store, max-age=0, must-revalidate','CDN-Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff'
  });
  const reply=(status,body=null)=>new Response(body,{status,headers});
  if(req.method==='OPTIONS')return reply(204);
  if(!['GET','HEAD'].includes(req.method))return reply(405);
  const id=new URL(req.url).searchParams.get('id');
  if(!id||!uuid.test(id))return reply(404);
  const range=req.headers.get('range');
  if(range&&!/^bytes=(?:\d{1,10}-\d{0,10}|-\d{1,10})$/.test(range))return reply(416);
  const auth=token=>({apikey:token,Authorization:'Bearer '+token,'Cache-Control':'no-cache'});
  const opts={redirect:'error',signal:req.signal};
  try{
    // Use anonymous RLS even if the caller is the owner.
    const check=await send(base+'/rest/v1/listings?select=seller_id,beat_details(preview_version)&published=eq.true&id=eq.'+id,
      {...opts,headers:auth(anon)});
    if(!check.ok)return reply(503);
    const [row]=await check.json();
    if(!row||!uuid.test(row.seller_id))return reply(404);
    const details=Array.isArray(row.beat_details)?row.beat_details[0]:row.beat_details;
    const version=details?.preview_version;
    if(version!=null&&!uuid.test(version))return reply(404);
    const object=row.seller_id+'/'+id.toLowerCase()+(version?'-'+version+'.wav':'');
    const storage=auth(key);
    if(range)storage.Range=range;
    const file=await send(base+'/storage/v1/object/authenticated/beat-previews/'+object,
      {...opts,method:req.method,headers:storage});
    if(file.status!==200&&file.status!==206){
      await file.body?.cancel();
      if(file.status===416&&file.headers.has('content-range'))headers.set('Content-Range',file.headers.get('content-range'));
      return reply(file.status===416?416:file.status>=500?503:404);
    }
    const type=file.headers.get('content-type')?.split(';')[0];
    if(!/^audio\/(wav|x-wav|mpeg|mp4|ogg|flac)$/.test(type)){
      await file.body?.cancel();return reply(404);
    }
    headers.set('Content-Type',type);
    headers.set('Accept-Ranges','bytes');
    for(const name of ['Content-Length','Content-Range'])if(file.headers.has(name))headers.set(name,file.headers.get(name));
    return reply(file.status,file.body);
  }catch{return reply(503)}
}
