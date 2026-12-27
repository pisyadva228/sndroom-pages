(async()=>{
  const find=s=>document.querySelector(s), params=new URLSearchParams(location.search);
  const id=params.get('id'), source=params.get('source'), status=find('#message');
  const client=window.sndClient;
  const local=source==='local', demo=source==='demo';
  const unavailable=()=>status.textContent='Бит не найден или снят с публикации.';
  async function localBeat(){
    const read=req=>new Promise((resolve,reject)=>{
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
    const request=indexedDB.open('sndroom-demo-v1');
    request.onupgradeneeded=()=>request.transaction.abort();
    const db=await read(request);
    const get=(store,key)=>read(db.transaction(store).objectStore(store).get(key));
    const row=await get('listings',id);
    if(!row||row.previewId!==id+'-preview')return;
    return {...row,getFile:()=>get('files',id+'-preview')};
  }
  async function published(){
    const result=await client.from('listings')
      .select('id,seller_id,title,price,genre,description,beat_details(bpm,musical_key,tags,subgenre,subgenres,credits,cover)')
      .eq('published',true).eq('id',id).maybeSingle();
    if(result.error)throw result.error;
    if(!result.data)return;
    const {beat_details,...row}=result.data;
    const {data:author}=await client.from('author_cards').select(community.cardFields).eq('id',row.seller_id).maybeSingle();
    return {...row,...(Array.isArray(beat_details)?beat_details[0]:beat_details),remote:true,author,
      src:community.previewUrl(id)};
  }
  function chips(selector,values){
    for(const value of values.filter(Boolean)){
      const chip=document.createElement('span');
      chip.textContent=value;
      find(selector).append(chip);
    }
  }
  function share(item){
    const url=new URL(music.beatUrl(item),location.href).href;
    find('#share').onclick=async()=>{
      const note=find('#feedback');
      try{
        if(navigator.share){await navigator.share({title:item.title,url});return}
        await navigator.clipboard.writeText(url);
        note.textContent='Ссылка скопирована.';
      }catch(err){if(err.name!=='AbortError')note.textContent=url}
    };
  }
  try{
    if(!demo&&!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id))return unavailable();
    const item=demo?music.songs.find(x=>x.id===id):local?await localBeat():await published();
    if(!item)return unavailable();
    document.title=item.title+' · SNDRoom';
    find('h1').textContent=item.title;
    find('#kind').textContent=local?'Локальная запись':demo?'Демо · SNDRoom':'Бит · Превью';
    find('#artwork').src=item.cover?.startsWith('data:image/jpeg;base64,')?item.cover:'assets/'+(item.key||'beats')+'.webp';
    if(item.author){
      const roles=document.createElement('span');
      roles.textContent=item.author.roles.map(r=>community.roleNames[r]).filter(Boolean).join(' · ');
      find('#by').append(community.authorLink(item.author),roles);
      if(item.remote) find('#by').append(window.sndPresence.badge(item.author.id));
      const contact=inbox.write(item.author,item);
      if(item.remote){
        contact.classList.remove('light');
        contact.classList.add('primary','beat-contact');
        contact.lastChild.textContent='Связаться с автором';
        contact.title='Связаться с автором';
        contact.setAttribute('aria-label','Связаться с автором '+item.author.nickname);
        find('#amount').after(contact);
      }else find('.studio-actions').append(contact);
    }else find('#by').textContent=demo?'SNDRoom':local?'Доступно только в этом браузере':'Профиль автора недоступен';
    chips('#facts',[item.genre,...(item.subgenres||[item.subgenre]),item.bpm&&item.bpm+' BPM',item.musical_key]);
    chips('#tags',(item.tags||'').split(',').map(t=>t.trim()).filter(Boolean).map(t=>t.startsWith('#')?t:'#'+t));
    find('#amount').textContent=music.money(item.price);
    find('#description').textContent=item.description||'';
    if(item.credits)find('#credits').textContent='Соавторы по словам автора: '+item.credits;
    music.bind(find('#transport'),item);
    music.favorite(find('.full-like'),item);
    if(local)find('#share').hidden=true;else share(item);
    status.textContent='';
    find('#single').hidden=false;
    if(local)return;
    find('#more').hidden=false;
    const others=find('#others');
    others.textContent='Загружаем…';
    try{
      const all=demo?music.songs:await community.beats(client,item.author?[item.author]:[],item.seller_id);
      const tracks=all.filter(t=>t.id!==id);
      music.list(tracks,{keepPlaying:true});
      others.textContent=tracks.length?'':'У автора пока нет других опубликованных битов.';
      await community.covers(client,tracks);
    }catch{others.textContent='Другие работы сейчас недоступны.'}
  }catch{status.textContent=local?'Запись недоступна на этом устройстве.':'Не удалось загрузить бит. Обнови страницу.'}
})();
