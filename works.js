(()=>{
  const client=window.supabase.createClient(SNDROOM_AUTH.url,SNDROOM_AUTH.key);
  const find=s=>document.querySelector(s), form=find('#listingForm'), editor=find('#editor');
  const message=find('#message'), mine=find('#mine'), sync=clipEditor.syncPrice;
  const styles=genresUI.bind(form);
  let owner,editing,busy=false;
  const replace=find('#replaceClip'), mix=find('#mixFile'), hint=find('#clipMessage');
  let original,staged;
  function resetClip(){
    original=staged=null;
    clipEditor.clear();
    mix.value='';
    find('#mixField').hidden=true;
  }
  editor.onclose=()=>{if(!editor.open)resetClip()};
  replace.onclick=async()=>{
    if(busy)return;
    const item=editing;
    lock(true);
    try{
      if(!original){
        hint.textContent='Загружаем оригинал…';
        const response=await client.storage.from('beat-originals').download(owner+'/'+item.id);
        if(response.error||!response.data)throw Error();
        original=response.data;
      }
      if(!editor.open||editing!==item)return;
      const signature=new Uint8Array(await original.slice(0,4).arrayBuffer());
      if(original.type.includes('zip')||(signature[0]===80&&signature[1]===75)){
        find('#mixField').hidden=false;
        if(!mix.files[0]){hint.textContent='Выбери аудиомикс для архива.';return}
      }
      hint.textContent='';
      await clipEditor.open(mix.files[0]||original);
    }catch{hint.textContent='Оригинал недоступен. Повтори попытку.'}
    finally{lock(false)}
  };
  mix.onchange=()=>{if(mix.files[0]){clipEditor.clear();replace.click()}};

  function node(tag,text,cls){
    const el=document.createElement(tag);
    if(text)el.textContent=text;
    if(cls)el.className=cls;
    return el;
  }
  function lock(value){
    busy=value;replace.disabled=value;mix.disabled=value;
    for(const b of document.querySelectorAll('#mine button,#editor .studio-actions button'))b.disabled=value;
  }
  function edit(item){
    resetClip();editing=item;
    form.reset();
    styles.restore(item);
    for(const key of ['title','description','price','genre','tags','bpm','musical_key','credits']){
      form.elements[key].value=item[key]??'';
    }
    sync();
    find('#editError').textContent='';
    editor.showModal();
  }
  find('#cancel').onclick=()=>editor.close();
  editor.oncancel=e=>{if(busy)e.preventDefault()};
  form.onsubmit=async e=>{
    e.preventDefault();
    if(busy)return;
    const item=editing;
    lock(true);
    const error=find('#editError');
    error.textContent='Сохранение…';
    try{
      const data={p_id:item.id,p_bpm:Number(form.elements.bpm.value),p_key:form.elements.musical_key.value};
      data.p_subgenres=styles.values();
      const patch={bpm:data.p_bpm,musical_key:data.p_key,subgenres:data.p_subgenres,subgenre:data.p_subgenres[0]||''};
      for(const field of ['title','description','price','genre','tags','credits']){
        patch[field]=data['p_'+field]=field==='price'?form.elements.price.valueAsNumber:form.elements[field].value.trim();
      }
      const file=form.elements.cover.files[0];
      let cover=item.cover;
      if(file){
        try{cover=await community.thumbnail(file,320)}
        catch{error.textContent='Нужна обложка JPG, PNG или WebP до 2 МБ.';return}
      }
      data.p_cover=cover??null;
      data.p_version=null;
      const preview=clipEditor.file();
      if(preview&&staged?.file!==preview){
        // A failed save must not overwrite the currently published clip.
        data.p_version=crypto.randomUUID();
        const key=owner+'/'+item.id+'-'+data.p_version+'.wav';
        const upload=await client.storage.from('beat-previews').upload(key,preview,
          {contentType:'audio/wav',cacheControl:'0',upsert:false});
        if(upload.error){error.textContent='Не удалось загрузить превью. Повтори попытку.';return}
        staged={file:preview,version:data.p_version};
      }
      if(preview)data.p_version=staged.version;
      const result=await client.rpc('save_beat_styles',data);
      if(result.error)throw result.error;
      Object.assign(item,patch,{cover});
      editor.close();
      draw(item);
      message.textContent='Изменения сохранены.';
    }catch{error.textContent='Не удалось сохранить изменения. Проверь данные и подключение.'}
    finally{lock(false)}
  };
  async function toggle(item){
    if(busy)return;
    lock(true);
    const published=!item.published;
    message.textContent='Обновляем статус…';
    try{
      const result=await client.from('listings').update({published}).eq('id',item.id)
        .eq('seller_id',owner).eq('published',item.published).select('id').single();
      if(result.error||result.data?.id!==item.id)throw Error();
      item.published=published;
      draw(item);
      message.textContent=published?'Бит опубликован.':'Бит снят с публикации. Файлы сохранены.';
    }catch{message.textContent='Статус не подтверждён. Обнови страницу.'}
    finally{lock(false)}
  }
  function draw(item){
    const row=node('article','','work-row');
    row.id='work-'+item.id;
    const img=node('img');
    img.src=item.cover?.startsWith('data:image/jpeg;base64,')?item.cover:'assets/beats.webp';
    img.alt='';img.loading='lazy';
    const info=node('div'), title=node('h2',item.title);
    if(item.published){
      const link=node('a',item.title);
      link.href=music.beatUrl(item);
      title.replaceChildren(link);
      const art=link.cloneNode();
      art.setAttribute('aria-label','Открыть бит '+item.title);
      art.append(img);row.append(art);
    }else row.append(img);
    info.append(node('span',item.published?'Опубликован':'Черновик',item.published?'state live':'state'),title,
      node('p',[music.money(item.price),(item.bpm||'—')+' BPM',item.musical_key||'—'].join(' · '),'muted'));
    const controls=node('div','','studio-actions');
    const change=node('button','Изменить','btn light');
    change.onclick=()=>edit(item);
    const visibility=node('button',item.published?'Снять с публикации':'Опубликовать',item.published?'btn light':'btn primary');
    visibility.onclick=()=>toggle(item);
    controls.append(change,visibility);
    row.append(info,controls);
    const prev=document.getElementById(row.id);
    if(prev)prev.replaceWith(row);else mine.append(row);
  }
  async function load(){
    const {data,error}=await client.auth.getUser();
    if(error||!data.user){
      message.textContent='Войди, чтобы управлять своими битами.';
      find('#signin').hidden=false;return;
    }
    owner=data.user.id;
    for(let i=0;;i+=10){
      const result=await client.from('listings')
        .select('id,seller_id,published,title,price,genre,description,beat_details(bpm,musical_key,tags,cover,subgenre,subgenres,credits)')
        .eq('seller_id',owner).order('created_at',{ascending:false}).order('id').range(i,i+9);
      if(result.error)throw result.error;
      for(const {beat_details,...row} of result.data){
        if(row.seller_id===owner)draw({...row,...(Array.isArray(beat_details)?beat_details[0]:beat_details),remote:true});
      }
      if(result.data.length<10)break;
    }
    message.textContent=mine.children.length?'':'Пока нет работ. Добавь бит и выбери черновик или публикацию.';
  }
  client.auth.onAuthStateChange((event,session)=>{
    if(owner&&session?.user?.id!==owner){mine.replaceChildren();editor.close();location.reload()}
  });
  load().catch(()=>message.textContent='Не удалось загрузить работы. Обнови страницу.');
})();
