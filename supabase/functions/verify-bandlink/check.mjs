// Read only the top-level BandLink type, never infer it from titles or tags.
export async function inspectPage(url, request=fetch) {
  if(typeof url!=='string'||!/^https:\/\/(band\.link|bnd\.lc)\/[a-zA-Z0-9_-]{1,100}$/.test(url))return 'invalid';
  const signal=AbortSignal.timeout(8000);
  for(let hop=0;hop<4;hop++){
    const response=await request(url,{redirect:'manual',signal,headers:{accept:'text/html'}});
    if(response.status>=300 && response.status<400){
      const location=response.headers.get('location');
      await response.body?.cancel();
      if(!location)return 'invalid';
      const next=new URL(location,url);
      if(!['https://band.link','https://bnd.lc'].includes(next.origin)||next.username||next.password||
        !/^\/[\w-]{1,100}\/?$/.test(next.pathname))return 'invalid';
      url=next.origin+next.pathname;
      continue;
    }
    if(!response.ok||!response.body||!response.headers.get('content-type')?.includes('text/html'))return 'unknown';
    const reader=response.body.getReader(),decoder=new TextDecoder();
    let text='',size=0;
    try{
      while(size<=1500000){
        const {done,value}=await reader.read();
        if(done)break;
        size+=value.length;
        text+=decoder.decode(value,{stream:true});
      }
    }finally{await reader.cancel()}
    const type=text.replaceAll('\\"','"').match(/"bandLink":\{"selected_domain":(?:null|"[^"]*"),"custom_domain":(?:null|"[^"]*"),"type":"(\w+)","base_artist_id":/);
    return type?.[1]||'unknown';
  }
  return 'unknown';
}