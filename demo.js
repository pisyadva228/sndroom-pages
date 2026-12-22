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
const lookup=$('#lookup');
const modal=$('#checkout');
const params=()=>new URLSearchParams(location.search);
const current=()=>location.hash.slice(1)||'catalog';
const getTab=()=>[...tabs,'favorites'].includes(current())?current():'catalog';
const categories=[
 ['beats','Биты','бит инструментал минус beat'],
 ['vocals-features','Вокал и фиты','вокал фиты голос певец коллаборация'],
 ['sound-kits','Саунд-киты','семплы сэмплы лупы саундкиты драмкиты drums loops sound kit'],
 ['mix-master','Сведение и мастеринг','сведение мастеринг микс обработка mix mastering'],
 ['custom-beats','Биты на заказ','биты на заказ custom инструментал на заказ'],
 ['covers','Обложки','дизайн обложки cover'],
 ['visualizers','Визуалайзеры и сниппеты','видео визуалайзеры сниппеты ролики motion']
];
const aliases={'Хип-хоп':'hiphop hip hop rap рэп','Трэп':'trap треп','R&B':'rnb рнб','Электроника':'electronic электро','Поп':'pop'};
const clean=s=>s.toLowerCase().replace(/ё/g,'е').replace(/[^a-zа-я0-9]/g,'');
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
  const id=params().get('beat');
  const q=clean(query);
  const related=$('#results');
  related.replaceChildren();
  lookup.elements.q.value=query;
  const pool=listings.filter(s=>!fav||music.saved.has(s.id));
  const options=['Все жанры',...new Set(pool.map(s=>s.genre))];
  const genres=$('.genres');
  genres.replaceChildren();
  for(const [index,name] of options.entries()){
    const btn=create('button',name);
    btn.setAttribute('aria-pressed',String(index?filter===name:!filter));
    btn.onclick=()=>go(getTab(),{...(query?{q:query}:{}),...(index?{genre:name}:{})});
    genres.append(btn);
  }
  genres.hidden=!pool.length;
  if(query&&!fav){
    for(const [slug,name,words] of categories){
      if(!q||!clean(name+' '+words).includes(q))continue;
      const a=create('a',name);a.href=slug+'.html';related.append(a);
    }
  }
  if(id||query||filter){
    const reset=create('a','Сбросить фильтры');reset.href='demo.html#'+getTab();
    related.append(reset);
  }
  const tracks=pool.filter(item=>(!id||id===item.id)&&(!filter||filter===item.genre)&&
    clean([item.title,item.genre,aliases[item.genre]||'',item.description,item.bpm||'',item.key?'sndroom':'','бит биты инструментал beats'].join(' ')).includes(q));
  music.list(tracks,{
    buy:openOrder, seller:role==='seller',bought:new Set(orders.map(o=>o.listingId)),
    onLike:fav?displayCatalog:null
  });
  if(!tracks.length) {
    if(!pool.length&&fav)empty(related,'Здесь будут биты, которые ты отметишь сердцем.','demo.html#catalog','Перейти к битам');
    else related.append(create('p','Битов по этому запросу нет. Попробуй другой жанр или название.'));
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
  return `SNDRoom — ДЕМО-ДОКУМЕНТ\nЭто пример экрана выдачи лицензии, не юридический договор.\n\nБит: ${order.title}\nЦена в тесте: ${money.format(order.price)} ₽\nТестовый заказ: ${order.id}\nДата: ${new Date(order.createdAt).toLocaleString('ru-RU')}\n\nУсловия реальной лицензии будут утверждены перед запуском продаж.`;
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
  if(!db)return;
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
  go(getTab(),q?{q}:{});
};
for(const a of document.querySelectorAll('[data-tab]')){
  a.onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    go(a.dataset.tab);
  };
}
window.addEventListener('popstate',()=>{if(modal.open)modal.close();render()});
window.addEventListener('beforeunload',event=>{
  if(dirty){event.preventDefault();event.returnValue=true}
});
form.oninput=()=>{dirty=true;$('#formError').textContent=''};
const market=window.supabase.createClient(window.SNDROOM_AUTH.url,window.SNDROOM_AUTH.key);
async function publicBeats(){
  const {data,error}=await market.from('listings')
    .select('id,seller_id,title,price,genre,description').eq('published',true)
    .order('created_at',{ascending:false}).limit(150);
  if(error)throw error;
  return data.map(row=>({...row,remote:true,sellerId:row.seller_id,
    src:market.storage.from('beat-previews').getPublicUrl(row.seller_id+'/'+row.id).data.publicUrl}));
}
async function publishBeat(fields,preview,delivery){
  const {data,error}=await market.auth.getUser();
  if(error||!data.user)throw Error('Для публикации войди в аккаунт SNDRoom.');
  const id=fields.id, path=data.user.id+'/'+id;
  const draft=await market.from('listings').insert(fields);
  if(draft.error)throw Error('Не удалось создать черновик. Проверь подключение.');
  const uploaded=[];
  try{
    for(const [bucket,file] of [['beat-originals',delivery],['beat-previews',preview]]){
      const storage=market.storage.from(bucket);
      const result=await storage.upload(path,file,{contentType:/\.zip$/i.test(file.name)?'application/zip':file.type});
      if(result.error)throw Error('Ошибка загрузки. Проверь формат, размер файла и подключение.');
      uploaded.push(storage);
    }
  }catch(err){
    await Promise.allSettled(uploaded.map(storage=>storage.remove([path])));
    await market.from('listings').delete().eq('id',id);
    throw err;
  }
  const done=await market.from('listings').update({published:true}).eq('id',id).select('id').single();
  if(done.error)throw Error('Публикация не подтверждена. Обнови каталог перед повторной попыткой.');
}
async function loadListings(){
  let shared=[];
  try{shared=await publicBeats()}catch{noticeText='Общий каталог временно недоступен. Показаны локальные биты.'}
  const local=(await all('listings')).filter(s=>s.id!=='sample-beat').sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
  listings=[...shared,...local.map(s=>({...s,getFile:()=>one('files',s.previewId)})),...music.songs];
}
form.onsubmit=async event=>{
  event.preventDefault();
  const data=new FormData(form);
  const title=data.get('title').trim();
  const price=Number(data.get('price'));
  const preview=data.get('preview'),delivery=data.get('delivery');
  const error=$('#formError');
  function invalid(name,msg){
    error.textContent=msg;
    form.elements[name].focus();
    form.elements[name].setAttribute('aria-describedby','formError');
  }
  if(!title)return invalid('title','Введи название бита.');
  if(!Number.isInteger(price)||price<1||price>1000000)return invalid('price','Укажи целую цену от 1 до 1 000 000 ₽.');
  if(!preview.size||!preview.type.startsWith('audio/')||preview.size>20*1024*1024)return invalid('preview','Выбери аудиофайл до 20 МБ.');
  if(!delivery.size||delivery.size>80*1024*1024||(!delivery.type.startsWith('audio/')&&!/\.zip$/i.test(delivery.name)))return invalid('delivery','Выбери аудио или ZIP до 80 МБ.');
  const shared=data.has('publish');
  if(shared&&delivery.size>50*1024*1024)return invalid('delivery','Для публикации выбери файл до 50 МБ.');
  const id=crypto.randomUUID();
  const btn=form.querySelector('button');
  btn.disabled=true;btn.textContent='Сохранение…';
  try{
    if(shared){
      try{await publishBeat({id,title,price,genre:data.get('genre'),description:data.get('description').trim()},preview,delivery)}
      catch(err){error.textContent=err.message;return}
      dirty=false;form.reset();
      noticeText='Бит опубликован. Покупки пока отключены.';
      await loadListings();go('catalog');return;
    }
    const tx=db.transaction(['listings','files'],'readwrite');
    for(const [suffix,blob] of [['preview',preview],['delivery',delivery]]){
      tx.objectStore('files').put({id:id+'-'+suffix,name:blob.name,blob});
    }
    tx.objectStore('listings').put({id,sellerId:SELLER,title,price,genre:data.get('genre'),description:data.get('description').trim(),previewId:id+'-preview',deliveryId:id+'-delivery',createdAt:new Date().toISOString()});
    await transactionDone(tx);
    dirty=false;
    form.reset();
    await loadListings();
    noticeText='«'+title+'» добавлен в каталог. Для тестовой покупки выбери профиль покупателя.';
    go('catalog');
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
    music.list(music.songs,{seller:true,buy:()=>{}});
  }
})();
