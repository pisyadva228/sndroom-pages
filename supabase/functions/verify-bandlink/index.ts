import {inspectPage} from './check.mjs';

const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'};
Deno.serve(async req=>{
  const reply=(valid:boolean,reason='',status=200)=>Response.json({valid,reason},{headers:cors,status});
  if(req.method==='OPTIONS')return new Response(null,{headers:cors});
  if(req.method!=='POST')return reply(false,'method',405);
  const authorization=req.headers.get('authorization');
  if(!authorization)return reply(false,'login',401);
  try{
    const base=Deno.env.get('SUPABASE_URL')!;
    const auth=await fetch(base+'/auth/v1/user',{headers:{authorization,apikey:Deno.env.get('SUPABASE_ANON_KEY')!}});
    if(!auth.ok)return reply(false,'login',401);
    const {id}=await auth.json();
    if(!id)return reply(false,'login',401);
    const {url}=await req.json();
    const result=await inspectPage(url);
    if(result!=='profile')return reply(false,result);
    const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const saved=await fetch(base+'/rest/v1/bandlink_checks?on_conflict=id',{
      method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'},
      body:JSON.stringify({id,url,checked_at:new Date().toISOString()})
    });
    return saved.ok?reply(true):reply(false,'storage',503);
  }catch{return reply(false,'unavailable',503)}
});