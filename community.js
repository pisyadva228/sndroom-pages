// Public data only. Private avatars never leave their bucket as original files.
const community = (() => {
  const roleNames = {artist:'Артист',beatmaker:'Битмейкер',vocalist:'Вокалист',engineer:'Звукорежиссёр',
    sound_designer:'Саунд-дизайнер',cover_designer:'Дизайнер обложек',motion_designer:'Моушн-дизайнер',
    video_editor:'Видеомонтажёр',samplemaker:'Сэмплмейкер',developer:'Разработчик'};
  const networks = {
    telegram:['Telegram','t.me',/^[a-zA-Z0-9_]{3,32}$/, 'M22 3 2 11l7 2 2 7 3-4 5 4 3-17ZM9 13l9-6-7 8v5'],
    instagram:['Instagram','instagram.com',/^[\w.]{1,30}$/, 'M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5ZM16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM17.5 6.5h.1'],
    soundcloud:['SoundCloud','soundcloud.com',/^[\w-]{1,100}$/, 'M2 13v3m3-6v8m3-10v10m3-12v12h8a3.5 3.5 0 1 0-1.6-6.6A6 6 0 0 0 11 6'],
    youtube:['YouTube','youtube.com',/^(?:@[\p{L}\p{N}_.-]+|(?:channel|c|user)\/[\w.-]+)$/u,'M2 8q0-3 4-3h12q4 0 4 3v8q0 3-4 3H6q-4 0-4-3ZM10 9l5 3-5 3Z'],
    bandlink:['BandLink','band.link',/^[a-zA-Z0-9_-]{1,100}$/, 'M5 3v18h9a4.5 4.5 0 0 0 0-9H5h8a4.5 4.5 0 0 0 0-9H5Zm5 12 4-6']
  };
  function social(value){
    try{
      const url=new URL(value);
      const host=url.hostname.replace(/^www\./,'');
      const path=decodeURIComponent(url.pathname.slice(1).replace(/\/$/,''));
      if(url.protocol!=='https:'||url.port||url.username||url.password||url.href.length>500)return null;
      for(const [key,[text,domain,pattern]] of Object.entries(networks)){
        if(host!==domain && !(key==='bandlink' && host==='bnd.lc'))continue;
        if(!pattern.test(path))return null;
        return {key,text,href:new URL('https://'+host+'/'+path).href};
      }
    }catch{}
    return null;
  }
  function icon(key){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    const path=document.createElementNS(svg.namespaceURI,'path');
    path.setAttribute('d',networks[key][3]);
    svg.append(path);
    return svg;
  }
  async function thumbnail(file, size) {
    if (!file || !file.size || file.size>2097152 || !['image/png','image/jpeg','image/webp'].includes(file.type))
      throw Error('Выбери JPG, PNG или WebP до 2 МБ.');
    const image=await createImageBitmap(file);
    try {
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=size;
      const side=Math.min(image.width,image.height);
      canvas.getContext('2d').drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,size,size);
      return canvas.toDataURL('image/jpeg',0.8);
    } finally { image.close(); }
  }
  function authorLink(person) {
    const link=document.createElement('a');
    link.href='profile.html?u='+encodeURIComponent(person.username);
    link.textContent=person.nickname+' @'+person.username;
    return link;
  }
  const cardFields='id,username,nickname,roles';
  async function pages(make) {
    const result=[];
    for (let start=0;;start+=100) {
      const {data,error}=await make().range(start,start+99);
      if (error) throw error;
      result.push(...data);
      if (data.length<100) return result;
    }
  }
  const authors=client=>pages(()=>client.from('author_cards').select(cardFields).order('id'));
  const previewUrl=id=>SNDROOM_AUTH.url+'/functions/v1/beat-preview?id='+encodeURIComponent(id);
  async function beats(client,people,owner) {
    const byId=new Map(people.map(person=>[person.id,person]));
    const rows=await pages(()=>{
      let q=client.from('listings').select('id,seller_id,title,price,genre,description,beat_details(kind,bpm,musical_key,subgenre,subgenres,tags,credits)')
        .eq('published',true).order('created_at',{ascending:false}).order('id');
      return owner?q.eq('seller_id',owner):q;
    });
    return rows.map(({beat_details,...row})=>({
      ...row,...(Array.isArray(beat_details)?beat_details[0]:beat_details),remote:true,source:'cloud',
      sellerId:row.seller_id,author:byId.get(row.seller_id),
      src:previewUrl(row.id)
    }));
  }
  // Request small derivatives only for the visible result set, in bounded batches.
  async function covers(client,items) {
    const pending=items.filter(x=>x.remote && x.kind && x.cover===undefined);
    while(pending.length) {
      const batch=pending.splice(0,20);
      const {data,error}=await client.from('beat_details').select('listing_id,cover').in('listing_id',batch.map(x=>x.id));
      if(error)return;
      for(const item of batch){
        item.cover=data.find(row=>row.listing_id===item.id)?.cover||null;
        const img=document.getElementById('art-'+item.id);
        if(img && item.cover?.startsWith('data:image/jpeg;base64,'))img.src=item.cover;
      }
    }
  }
  return {previewUrl,roleNames,networks,icon,social,thumbnail,authorLink,authors,beats,covers,cardFields};
})();
