(()=>{
  const db=window.sndClient, find=s=>document.querySelector(s);
  const types={
    kit:['Драмкит','sound-kits','Состав и форматы','24 кика, 16 снейров, WAV 24 бит','Демо набора'],
    mix:['Сведение / мастеринг','mix-master','Объём и сроки','До 30 дорожек, 2 правки, 5 дней','Пример до и после'],
    custom:['Бит на заказ','custom-beats','Стиль, сроки и результат','Trap, 3 дня, WAV и дорожки','Портфолио битов'],
    cover:['Обложка','covers','Формат, сроки и правки','3000 × 3000, PNG, 2 правки','Портфолио дизайнера'],
    feat:['Фит','vocals-features','Вокальная партия и срок','Куплет 16 строк, 7 дней','Пример вокала'],
    collab:['Коллаборация','collabs','Кого ищешь и что предлагаешь','Ищу гитариста, делаю аранжировку','Демо проекта']
  };
  const columns='id,seller_id,kind,title,description,price,details,example,cover,published,created_at';
  const create=(tag,cls,label)=>{
    const node=document.createElement(tag);node.className=cls||'';node.textContent=label||'';return node;
  };
  const link=(href,label,cls='btn light')=>{const a=create('a',cls,label);a.href=href;return a};
  const page=k=>types[k][1]+'.html#offers';
  const params=new URLSearchParams(location.search);
  const checked=async query=>{const {data,error}=await query;if(error)throw error;return data};
  const user=async()=>{const {data}=await db.auth.getUser();return data?.user?.id};
  function validExample(value){
    try{
      const u=new URL(value);
      return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&u.pathname.length>1&&
        /^https:\/\/[a-z\d.-]+\//i.test(value)&&!u.hostname.endsWith('.supabase.co');
    }catch{return false}
  }
  function editor(kind,item){
    const [, ,detail,hint,sample]=types[kind];
    const form=create('form','demo-form offer-editor');
    form.innerHTML=`
      <label>Название<input name="title" required maxlength="70"></label>
      <label>Цена, ₽<input name="price" type="number" inputmode="numeric" min="1" max="100000" required value="1500"><small>От 1 до 100 000 ₽</small></label>
      <label>Описание<textarea name="description" rows="4" required maxlength="1500"></textarea></label>
      <label>${detail}<input name="details" maxlength="180" required placeholder="${hint}"></label>
      <label>${sample}<input name="example" type="url" required maxlength="500" placeholder="https://…"><small>Публичная HTTPS-ссылка на пример. Не указывай исходники и закрытые ссылки.</small></label>
      <label>Обложка<input name="picture" type="file" accept="image/png,image/jpeg,image/webp" ${item?'':'required'}><small>JPG, PNG или WebP до 2 МБ. Публикуется миниатюра.</small></label>
      ${kind==='kit'?'<label>Архив с ударными<input type="file" name="archive" accept=".zip" '+(item?'':'required')+'><small>ZIP до 50 МБ. Доступ только у владельца.</small></label>':''}
      <label>Статус<select name="status"><option value="live">Опубликовать</option><option value="draft">Черновик</option></select></label>
      <p role="status"></p><button class="btn primary" type="submit">${item?'Сохранить изменения':'Сохранить объявление'}</button>`;
    const fields=form.elements, note=form.querySelector('p'), save=form.querySelector('button');
    if(item){
      for(const field of ['title','price','description','details','example'])fields[field].value=item[field];
      note.textContent='Оставь поля файлов пустыми, чтобы сохранить прежние.';
      form.append(link('works.html','Отмена'));
    }
    fields.status.value=(item?!item.published:params.get('save')==='draft')?'draft':'live';
    let submitting=false;
    form.onsubmit=async e=>{
      e.preventDefault();
      if(submitting)return;
      const data=new FormData(form);
      const values={price:Number(data.get('price')),published:data.get('status')==='live'};
      for(const k of ['title','description','details','example'])values[k]=data.get(k).trim();
      if(!values.title||!values.description||!values.details){note.textContent='Заполни текстовые поля.';return}
      if(!validExample(values.example)){note.textContent='Нужна публичная HTTPS-ссылка на страницу работы.';return}
      const zip=data.get('archive');
      submitting=true;save.disabled=true;find('#publicationKind').disabled=true;
      note.textContent='Сохраняем…';
      try{
        const uid=await user();
        if(!uid||item&&uid!==item.seller_id){note.textContent='Войди в аккаунт автора.';return}
        if(data.get('picture').size)values.cover=await community.thumbnail(data.get('picture'),400);
        if(!item&&!values.cover){note.textContent='Выбери обложку.';return}
        if(zip?.size){
          const signature=new Uint8Array(await zip.slice(0,4).arrayBuffer());
          if(!/\.zip$/i.test(zip.name)||zip.size>52428800||signature.join(',')!=='80,75,3,4'){
            note.textContent='Нужен непустой ZIP до 50 МБ.';return
          }
          values.archive=crypto.randomUUID();
          await checked(db.storage.from('beat-originals').upload(uid+'/kits/'+values.archive+'.zip',zip,{contentType:'application/zip',upsert:false}));
        }
        const query=item?db.from('offers').update(values).eq('id',item.id).eq('seller_id',uid):db.from('offers').insert({...values,kind});
        await checked(query.select('id').single());
        location.assign(item||!values.published?'works.html':page(kind));
      }catch(error){
        note.textContent=error.message?.startsWith('Выбери')?error.message:'Не удалось сохранить. Проверь файлы и подключение.';
      }finally{submitting=false;save.disabled=false;find('#publicationKind').disabled=!!item}
    };
    return form;
  }
  async function setup(select){
    const host=find('#offerForm'),beat=find('#listingForm'),forms=new Map();
    for(const [k,[label]] of Object.entries(types)){
      select.add(new Option(label,k));find('#offerLinks').append(link(page(k),label,'offer-link'));
    }
    const edit=params.get('offer');
    if(edit){
      select.disabled=true;beat.hidden=true;host.textContent='Загружаем работу…';
      const uid=await user();
      if(!uid)throw Error();
      const item=await checked(db.from('offers').select(columns).eq('id',edit).eq('seller_id',uid).single());
      select.value=item.kind;
      host.replaceChildren(editor(item.kind,item));return;
    }
    function change(){
      const k=select.value;
      beat.hidden=k!=='beat';host.replaceChildren();
      if(beat.hidden){
        if(!forms.has(k))forms.set(k,editor(k));
        host.append(forms.get(k));
      }
    }
    select.onchange=change;
    if(Object.hasOwn(types,params.get('kind')))select.value=params.get('kind');
    change();
  }
  async function collection(root,kind){
    const own=!kind, uid=own?await user():null;
    if(own&&!uid)return;
    const head=create('div','offer-head');
    head.append(create('h2','',own?'Услуги и наборы':'Объявления'));
    if(!own)head.append(link('demo.html?kind='+kind+'#create','Создать объявление'));
    const grid=create('div','offer-grid'),more=create('button','btn light','Показать ещё');
    const status=create('p','','Загрузка…');
    root.replaceChildren(head,grid,status,more);
    let offset=0;
    async function load(){
      more.hidden=true;
      try{
        let q=db.from('offers').select(columns);
        q=own?q.eq('seller_id',uid):q.eq('kind',kind).eq('published',true);
        const rows=await checked(q.order('created_at',{ascending:false}).order('id').range(offset,offset+11));
        const authors=own||!rows.length?[]:await checked(db.from('author_cards').select('id,nickname,username').in('id',[...new Set(rows.map(r=>r.seller_id))]));
        for(const row of rows){
          const card=create('article','offer-card'),art=new Image(),actions=create('div','offer-actions');
          art.alt='';art.loading='lazy';art.src=row.cover;
          const state=create('small','',types[row.kind][0]);
          card.append(art,state,create('h3','',row.title),create('strong','',row.price.toLocaleString('ru-RU')+' ₽'));
          const person=authors.find(p=>p.id===row.seller_id);
          if(person)card.append(community.authorLink(person));
          card.append(create('p','',row.description),create('p','offer-detail',row.details));
          if(validExample(row.example)){
            const sample=link(row.example,'Пример ↗');sample.target='_blank';sample.rel='noopener noreferrer nofollow ugc';actions.append(sample);
          }
          if(person)actions.append(inbox.write(person));
          if(own){
            const toggle=create('button','btn light');
            const paint=()=>{
              state.textContent=types[row.kind][0]+(row.published?' · Опубликовано':' · Черновик');
              toggle.textContent=row.published?'Снять с публикации':'Опубликовать';
            };
            paint();actions.append(link('demo.html?offer='+row.id+'#create','Изменить'),toggle);
            toggle.onclick=async()=>{
              toggle.disabled=true;
              try{
                await checked(db.from('offers').update({published:!row.published}).eq('id',row.id).eq('seller_id',uid).select('id').single());
                row.published=!row.published;paint();status.textContent='';
              }catch{status.textContent='Не удалось изменить статус.'}
              finally{toggle.disabled=false}
            };
          }
          card.append(actions);grid.append(card);
        }
        offset+=rows.length;more.hidden=rows.length<12;
        status.textContent=offset?'':own?'Пока нет услуг и наборов.':'Пока нет опубликованных объявлений.';
      }catch{status.textContent='Не удалось загрузить объявления.';more.hidden=false;more.textContent='Повторить'}
    }
    more.onclick=load;await load();
  }
  if(find('#publicationKind'))setup(find('#publicationKind')).catch(()=>find('#offerForm').textContent='Работа недоступна для редактирования.');
  const root=find('[data-offers],#manageOffers');
  if(root)collection(root,root.dataset.offers).catch(()=>root.textContent='Не удалось загрузить объявления.');
})();
