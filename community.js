// Public data only. Private avatars never leave their bucket as original files.
const community = (() => {
  const roleNames = {artist:'Артист',beatmaker:'Битмейкер',vocalist:'Вокалист',engineer:'Звукорежиссёр',
    sound_designer:'Саунд-дизайнер',cover_designer:'Дизайнер обложек',motion_designer:'Моушн-дизайнер',
    video_editor:'Видеомонтажёр',samplemaker:'Сэмплмейкер',developer:'Разработчик'};
  const platforms = {'t.me':'Telegram','instagram.com':'Instagram','youtube.com':'YouTube','youtu.be':'YouTube',
    'genius.com':'Genius','soundcloud.com':'SoundCloud','open.spotify.com':'Spotify','music.apple.com':'Apple Music',
    'music.yandex.ru':'Яндекс Музыка','vk.com':'VK','bandcamp.com':'Bandcamp','beatstars.com':'BeatStars'};
  function social(value) {
    try {
      const url = new URL(value);
      const host = url.hostname.replace(/^www\./,'');
      const platform = Object.keys(platforms).find(h=>host===h || host.endsWith('.'+h));
      if (!platform || url.protocol!=='https:' || url.username || url.password || url.port ||
          url.pathname==='/' || url.href.length>500) return null;
      return {text:platforms[platform],href:url.href};
    } catch { return null; }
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
  async function beats(client,people,owner) {
    const byId=new Map(people.map(person=>[person.id,person]));
    const rows=await pages(()=>{
      let q=client.from('listings').select('id,seller_id,title,price,genre,description,beat_details(kind,bpm,musical_key,subgenre,tags,credits)')
        .eq('published',true).order('created_at',{ascending:false}).order('id');
      return owner?q.eq('seller_id',owner):q;
    });
    return rows.map(({beat_details,...row})=>({
      ...row,...(Array.isArray(beat_details)?beat_details[0]:beat_details),remote:true,source:'cloud',
      sellerId:row.seller_id,author:byId.get(row.seller_id),
      src:client.storage.from('beat-previews').getPublicUrl(row.seller_id+'/'+row.id).data.publicUrl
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
  return {roleNames,social,thumbnail,authorLink,authors,beats,covers,cardFields};
})();
