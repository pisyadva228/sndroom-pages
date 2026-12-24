const DB_NAME = 'sndroom-demo-v1';
const SELLER = 'demo-seller';
const BUYER = 'demo-buyer';
const tabs = ['catalog', 'create', 'purchases', 'sales'];
const money = new Intl.NumberFormat('ru-RU');
let db;
let role = sessionStorage.getItem('sndroom-demo-role') === 'seller' ? 'seller' : 'buyer';

const notice = document.getElementById('demoNotice');

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const store = request.result;
      store.createObjectStore('listings', { keyPath: 'id' });
      store.createObjectStore('orders', { keyPath: 'id' });
      store.createObjectStore('files', { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

async function all(storeName) {
  return requestResult(db.transaction(storeName, 'readonly').objectStore(storeName).getAll());
}

async function one(storeName, id) {
  return requestResult(db.transaction(storeName, 'readonly').objectStore(storeName).get(id));
}

const $ = selector => document.querySelector(selector);
const form=$('#listingForm');
if(new URLSearchParams(location.search).get('save')==='draft')form.elements.destination.value='draft';
const styles=genresUI.bind(form);
const lookup=$('#lookup');
const modal=$('#checkout');
const params=()=>new URLSearchParams(location.search);
const current=()=>location.hash.slice(1)||'catalog';
const getTab=()=>[...tabs,'favorites'].includes(current())?current():'catalog';
const aliases={'Хип-хоп':'hiphop hip hop rap рэп','Трэп':'trap треп','R&B':'rnb рнб','Электроника':'electronic электро','Поп':'pop'};
const clean=s=>s.toLowerCase().replace(/ё/g,'е').replace(/й/g,'и').normalize('NFD').replace(/\p{M}/gu,'').replace(/♯/g,'#').replace(/♭/g,'b').replace(/[^\p{L}\d#]/gu,'');
const describe=p=>p?[p.nickname,p.username,...p.roles.flatMap(r=>[r,community.roleNames[r]])].join(' '):'';
const identity=p=>p?p.nickname+' @'+p.username:'';
function source(){
  const requested=params().get('source');
  if(['local','demo','cloud'].includes(requested))return requested;
  return params().get('beat')?.startsWith('sample-')?'demo':'cloud';
}
for(const button of document.querySelectorAll('[data-source]')){
  button.onclick=()=>go(getTab(),{source:button.dataset.source});
}
let people=[],cloudError=false;
async function myCard(){
  const {data}=await market.auth.getSession();
  const id=data.session?.user.id;
  return id?people.find(p=>p.id===id):null;
}
const create=(tag,txt,cls='')=>{
  const el=document.createElement(tag);el.className=cls;el.textContent=txt;return el;
};
let listings=[],orders=[],dirty=false;
let noticeText='';
function showNotice(message){notice.textContent=message}
function go(hash,query={}){
  const search=new URLSearchParams(query).toString();
  history.pushState({},'',location.pathname+(search?'?'+search:'')+'#'+hash);
  render();
}
function empty(parent,message,url,label){
  const panel=create('div','','empty');
  const a=create('a',label);a.href=url;
  panel.append(create('p',message),a);
  parent.append(panel);
}
function displayCatalog(){
  const fav=getTab()==='favorites';
  const query=params().get('q')||'';
  const filter=params().get('genre');
  const selected=genresUI.unique(params().getAll('subgenre')).slice(0,5);
  const id=params().get('beat');
  const src=source();
  const terms=query.trim().split(/\s+/).map(x=>clean(x.replace(/^#/,''))).filter(Boolean);
  const alternate=genresUI.words(query.trim().replace(/^#/, '')).map(clean).filter(Boolean);
  function matches(value,beat=false){
    const text=clean(value);
    return terms.every(t=>text.includes(t))||(beat&&alternate.length>1&&alternate.some(t=>text.includes(t)));
  }
  for(const button of document.querySelectorAll('[data-source]')){
    button.setAttribute('aria-pressed',String(button.dataset.source===src));
  }
  $('#sourceNote').textContent={
    cloud:'Опубликованные работы. Доступно только прослушивание превью.',
    local:'Локальные записи этого браузера. Не опубликованы.',
    demo:'Демо-каталог SNDRoom. Тестовые заказы без оплаты.'
  }[src];
  const related=$('#results');
  related.replaceChildren();
  lookup.elements.q.value=query;
  const pool=listings.filter(s=>s.source===src && (!fav||music.saved.has(s.id)));
  const options=['Все жанры',...new Set(pool.map(s=>s.genre))];
  const genres=$('.genres');
  genres.replaceChildren();
  for(const [index,name] of options.entries()){
    const btn=create('button',name);
    btn.setAttribute('aria-pressed',String(index?!!filter&&genresUI.key(filter)===genresUI.key(name):!filter));
    btn.onclick=()=>go(getTab(),{source:src,...(query?{q:query}:{}),...(index?{genre:name}:{})});
    genres.append(btn);
  }
  genresUI.filter(genres,pool,filter,selected,items=>{
    const next=new URLSearchParams({source:src});
    if(query)next.set('q',query);
    if(filter)next.set('genre',filter);
    for(const style of items)next.append('subgenre',style);
    go(getTab(),next);
  });
  genres.hidden=!pool.length;
  const directory=params().has('artists') && !fav && src==='cloud';
  if(directory){
    $('h1').textContent='Исполнители';
    document.title='Исполнители · SNDRoom';
    $('#sourceNote').textContent='Публичные профили. Ищи по никнейму, @username или роли.';
    genres.hidden=true;
  }
  if((terms.length || directory) && !fav && src==='cloud'){
    for(const person of people.filter(person=>matches(describe(person)))){
      const a=community.authorLink(person);
      a.className='person';
      related.append(a);
    }
  }
  if(directory){
    if(!related.childElementCount)related.append(create('p',cloudError?'Не удалось загрузить профили.':'Исполнители не найдены.'));
    music.list([]);
    return;
  }
  if(id||query||filter||selected.length){
    const reset=create('a','Сбросить фильтры');reset.href='demo.html?source='+src+'#'+getTab();
    related.append(reset);
  }
  const tracks=pool.filter(item=>(!id||id===item.id)&&(!filter||genresUI.key(filter)===genresUI.key(item.genre))&&
    (!selected.length||genresUI.styles(item).some(value=>selected.some(s=>genresUI.key(s)===genresUI.key(value))))&&
    matches([item.title,...genresUI.tokens(item),aliases[item.genre],item.tags,item.credits,item.description,
      item.bpm?item.bpm+' BPM':'',item.musical_key,describe(item.author),item.key?'sndroom':'','бит биты инструментал beats'].join(' '),true));
  community.covers(market,tracks);
  music.list(tracks,{
    buy:openOrder, seller:role==='seller',bought:new Set(orders.map(o=>o.listingId)),
    onLike:fav?displayCatalog:null
  });
  if(!tracks.length) {
    if(src==='cloud'&&cloudError)related.append(create('p','Общий каталог временно недоступен. Попробуй обновить страницу.'));
    else if(!pool.length&&fav)empty(related,'В этом разделе пока нет избранного.','demo.html?source='+src+'#catalog','Перейти к битам');
    else if(!pool.length)empty(related,src==='cloud'?'Пока нет опубликованных работ.':'На устройстве пока нет записей.','demo.html#create','Добавить бит');
    else related.append(create('p','Работ по этому запросу нет. Попробуй другой жанр или название.'));
  }
}
function openOrder(item){
  $('#buyTitle').textContent=item.title;
  $('#checkout .details').textContent=item.genre+' · '+(item.bpm?item.bpm+' BPM · ':'')+(item.description||'Бит для тестовой покупки.');
  const confirm=$('#checkout .primary');
  confirm.textContent='Купить за '+music.money(item.price)+' в тесте';
  const error=$('#checkout [role=alert]');
  error.textContent='';
  $('#checkout .round').onclick=()=>modal.close();
  confirm.onclick=async()=>{
    confirm.disabled=true;
    try{
      const order={id:crypto.randomUUID(),listingId:item.id,sellerId:item.sellerId,buyerId:BUYER,title:item.title,price:item.price,
        seller:item.key?'SNDRoom':identity(item.author),buyer:identity(await myCard()),
        deliveryId:item.deliveryId,track:item.key,status:'test-paid',createdAt:new Date().toISOString()};
      const tx=db.transaction('orders','readwrite');
      const store=tx.objectStore('orders');
      const check=store.getAll();
      let duplicate=false;
      check.onsuccess=()=>{
        duplicate=check.result.some(o=>o.listingId===item.id&&o.buyerId===BUYER);
        if(!duplicate)store.add(order);
      };
      await transactionDone(tx);
      orders=await all('orders');
      modal.close();
      noticeText=duplicate?'Этот бит уже есть в твоих покупках.':'Тестовая покупка «'+item.title+'» готова. Деньги не списывались.';
      go('purchases');
    }catch{error.textContent='Не удалось сохранить покупку. Разреши хранение данных и повтори попытку.'}
    finally{confirm.disabled=false}
  };
  modal.showModal();
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function licenseText(order) {
  const line=value=>String(value||'не указан').replace(/[\r\n]/g,' ');
  return ['SNDRoom · Демо-документ','Тестовый заказ без оплаты. Документ не передаёт права.','',
    'Работа: '+line(order.title),'Продавец: '+line(order.seller || (order.track?'SNDRoom':'')),
    'Покупатель: '+line(order.buyer),'Цена: '+money.format(order.price)+' ₽',
    'Номер тестового заказа: '+order.id,'Дата: '+new Date(order.createdAt).toLocaleString('ru-RU')].join('\n');
}


function displayOrders(seller){
  const target=$('#orders');
  target.replaceChildren();
  const items=orders.filter(order=>seller?order.sellerId===SELLER:order.buyerId===BUYER).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  if(!items.length){
    empty(target,seller?'Пока нет тестовых продаж. Добавь бит, а затем переключись на покупателя.':'Пока нет тестовых покупок. Выбери бит в каталоге.',seller?'#create':'#catalog',seller?'Добавить бит':'Открыть каталог');
  }
  for(const order of items){
    const row=create('article','','order');
    row.append(create('h3',order.title),create('p',music.money(order.price)+' · '+new Date(order.createdAt).toLocaleString('ru-RU')));
    if(!seller){
      const actions=create('div','','actions');
      const fileButton=create('button','Скачать бит','btn primary');
      const license=create('button','Пример лицензии','btn light');
      fileButton.onclick=async()=>{
        const track=order.track&&music.songs.find(s=>s.key===order.track);
        if(track){
          const a=create('a','');
          a.href=track.src;a.download=track.key+'.mp3';document.body.append(a);a.click();a.remove();
        }else{
          const file=await one('files',order.deliveryId);
          if(file?.blob)download(file.blob,file.name);
          else showNotice('Файл недоступен. Проверь, что используешь тот же браузер.');
        }
      };
      license.onclick=()=>download(new Blob([licenseText(order)],{type:'text/plain;charset=utf-8'}),'sndroom-demo-license-'+order.id.slice(0,8)+'.txt');
      actions.append(fileButton,license);
      row.append(actions);
    }
    target.append(row);
  }
}
function render(){
  if(!db && !listings.length && !cloudError)return;
  const tab=getTab();
  if(tab==='create'||tab==='sales')role='seller';
  if(tab==='purchases'||tab==='favorites')role='buyer';
  document.body.dataset.profile=role;
  sessionStorage.setItem('sndroom-demo-role',role);
  for(const button of document.querySelectorAll('[data-role]'))button.setAttribute('aria-pressed',String(button.dataset.role===role));
  for(const link of document.querySelectorAll('[data-tab]')){
    if(link.dataset.tab===tab){
      link.setAttribute('aria-current','page');
      $('h1').textContent=link.firstElementChild.textContent;
      document.title=link.firstElementChild.textContent+' — SNDRoom';
    }else link.removeAttribute('aria-current');
  }
  $('#browse').hidden=!['catalog','favorites'].includes(tab);
  $('#new').hidden=tab!=='create';
  $('#orders').hidden=!['purchases','sales'].includes(tab);
  if(!$('#browse').hidden)displayCatalog();
  else music.stop();
  if(!$('#orders').hidden)displayOrders(tab==='sales');
  showNotice(noticeText);
  noticeText='';
}
for(const btn of document.querySelectorAll('[data-role]')){
  btn.onclick=()=>{
    role=btn.dataset.role;
    if((role==='buyer'&&['create','sales'].includes(getTab()))||(role==='seller'&&['purchases','favorites'].includes(getTab())))go('catalog');
    else render();
  };
}
lookup.onsubmit=e=>{
  e.preventDefault();
  const q=lookup.elements.q.value.trim();
  const next=params();
  next.delete('beat');next.set('source',source());
  if(q)next.set('q',q);else next.delete('q');
  go(getTab(),next);
};
for(const a of document.querySelectorAll('[data-tab]')){
  a.onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    go(a.dataset.tab,['catalog','favorites'].includes(a.dataset.tab)?{source:source()}:{});
  };
}
window.addEventListener('popstate',()=>{if(modal.open)modal.close();render()});
window.addEventListener('beforeunload',event=>{
  if(dirty){event.preventDefault();event.returnValue=true}
});
form.oninput=()=>{dirty=true;$('#formError').textContent=''};
const market=window.supabase.createClient(window.SNDROOM_AUTH.url,window.SNDROOM_AUTH.key);
const formats={mp3:'audio/mpeg',wav:'audio/wav',m4a:'audio/mp4',ogg:'audio/ogg',flac:'audio/flac',zip:'application/zip'};
function mime(file){
  const ext=file.name.toLowerCase().match(/\.(mp3|wav|m4a|ogg|flac|zip)$/)?.[1];
  return formats[ext];
}
async function publishBeat(fields,details,preview,delivery,publish){
  const {data,error}=await market.auth.getUser();
  if(error||!data.user)throw Error('Для публикации войди в аккаунт SNDRoom.');
  const card=await market.from('author_cards').select('id').eq('id',data.user.id).maybeSingle();
  if(card.error)throw Error('Не удалось проверить профиль.');
  if(!card.data)throw Error('Не удалось найти карточку автора. Открой профиль и сохрани изменения.');
  const id=fields.id, path=data.user.id+'/'+id;
  const draft=await market.from('listings').insert(fields);
  if(draft.error)throw Error('Не удалось создать черновик. Проверь подключение.');
  const uploaded=[];
  try{
    const meta=await market.from('beat_details').insert({listing_id:id,...details});
    if(meta.error)throw Error('Не удалось сохранить параметры бита.');
    for(const [bucket,file] of [['beat-originals',delivery],['beat-previews',preview]]){
      const storage=market.storage.from(bucket);
      const result=await storage.upload(path,file,{contentType:mime(file),cacheControl:'0'});
      if(result.error)throw Error('Ошибка загрузки. Проверь формат, размер файла и подключение.');
      uploaded.push(storage);
    }
  }catch(err){
    const cleaned=await Promise.allSettled(uploaded.map(storage=>storage.remove([path])));
    if(cleaned.every(x=>x.status==='fulfilled'&&!x.value.error))
      await market.from('listings').delete().eq('id',id).eq('published',false);
    throw err;
  }
  if(!publish)return;
  // An ambiguous network failure may have committed; never remove a published item.
  const done=await market.from('listings').update({published:true}).eq('id',id).select('id').single();
  if(done.error)throw Error('Публикация не подтверждена. Обнови каталог перед повторной попыткой.');
}
async function loadListings(){
  let shared=[];
  people=[];
  cloudError=false;
  try{
    people=await community.authors(market);
    shared=await community.beats(market,people);
  }catch{cloudError=true}
  const local=(await all('listings')).filter(s=>s.id!=='sample-beat').sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  listings=[...shared,...local.map(s=>({...s,source:'local',author:people.find(p=>p.id===s.authorId),getFile:()=>one('files',s.previewId)})),
    ...music.songs.map(s=>({...s,source:'demo'}))];
}
form.onsubmit=async event=>{
  event.preventDefault();
  const data=new FormData(form);
  const title=data.get('title').trim();
  const price=Number(data.get('price'));
  const preview=clipEditor.file(),delivery=data.get('delivery');
  const error=$('#formError');
  function invalid(name,msg){
    error.textContent=msg;
    form.elements[name].focus();
    form.elements[name].setAttribute('aria-describedby','formError');
  }
  if(!title)return invalid('title','Введи название бита.');
  if(!Number.isInteger(price)||price<1||price>100000)return invalid('price','Укажи целую цену от 1 до 100 000 ₽.');
  if(!preview)return invalid('delivery','Выбери и подтверди фрагмент для превью.');
  if(!delivery.size||delivery.size>80*1024*1024||!mime(delivery))return invalid('delivery','Выбери аудио или ZIP до 80 МБ.');
  const publish=data.get('destination')==='public', shared=publish||data.get('destination')==='draft';
  if(shared&&delivery.size>50*1024*1024)return invalid('delivery','Для публикации выбери файл до 50 МБ.');
  const id=crypto.randomUUID();
  const btn=form.querySelector('button[type=submit]');
  btn.disabled=true;btn.textContent='Сохранение…';
  try{
    if(data.get('kind')!=='beat')return invalid('kind','Пока можно добавить только бит.');
    const fields={id,title,price,genre:data.get('genre'),description:data.get('description').trim()};
    const details={kind:'beat',bpm:Number(data.get('bpm')),musical_key:data.get('musical_key'),
      tags:data.get('tags').trim(),credits:data.get('credits').trim(),subgenres:styles.values()};
    const cover=data.get('cover');
    if(cover.size){
      try{details.cover=await community.thumbnail(cover,320)}
      catch{return invalid('cover','Проверь изображение. JPG, PNG или WebP до 2 МБ.')}
    }
    if(shared){
      try{await publishBeat(fields,details,preview,delivery,publish)}
      catch(err){error.textContent=err.message;return}
      dirty=false;form.reset();
      if(!publish){location.assign('works.html');return}
      noticeText='Бит опубликован. Покупки пока отключены.';
      await loadListings();go('catalog');return;
    }
    const author=await myCard();
    const tx=db.transaction(['listings','files'],'readwrite');
    for(const [suffix,blob] of [['preview',preview],['delivery',delivery]]){
      tx.objectStore('files').put({id:id+'-'+suffix,name:blob.name,blob});
    }
    tx.objectStore('listings').put({...fields,...details,sellerId:SELLER,authorId:author?.id,previewId:id+'-preview',deliveryId:id+'-delivery',createdAt:new Date().toISOString()});
    await transactionDone(tx);
    dirty=false;
    form.reset();
    await loadListings();
    noticeText='«'+title+'» добавлен в каталог. Для тестовой покупки выбери профиль покупателя.';
    go('catalog',{source:'local'});
  }catch{error.textContent='Не удалось сохранить файлы. Проверь доступное место в браузере.'}
  finally{btn.disabled=false;btn.textContent='Сохранить бит'}
};
(async()=>{
  try{
    db=await openDb();
    await loadListings();
    orders=await all('orders');
    render();
  }catch{
    showNotice('Браузер не открыл хранилище. Разреши хранение данных и обнови страницу.');
    // IndexedDB is optional for public browsing. Do not mix in demo content.
    db=null;
    try{
      people=await community.authors(market);
      listings=await community.beats(market,people);
    }catch{cloudError=true}
    listings.push(...music.songs.map(s=>({...s,source:'demo'})));
    noticeText='Локальные записи и заказы недоступны. Разреши хранение данных.';
    render();
  }
})();
