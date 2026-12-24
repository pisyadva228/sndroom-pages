const music = (() => {
  const songs = [
    ['pulse','Night Pulse','Хип-хоп',96,1500,'Мягкие клавиши, плотный бас и ломаный ритм.'],
    ['ruby','Red Bloom','Трэп',140,2200,'Тёмный синтезатор и быстрые хэты.'],
    ['drive','Overdrive','Электроника',124,1900,'Ровная бочка и пульсирующий синтезатор.'],
    ['orbit','Low Orbit','R&B',80,1600,'Просторные аккорды в медленном темпе.']
  ].map(([key,title,genre,bpm,price,description])=>({
    key,id:key==='pulse'?'sample-beat':'sample-'+key,title,genre,bpm,price,description,
    duration:1920/bpm,src:'assets/'+key+'.mp3',sellerId:'demo-seller'
  }));
  const money = n=>n.toLocaleString('ru-RU')+' ₽';
  const audio=new Audio();
  const output=soundLevel.media(audio);
  audio.preload='none';
  const mini=document.querySelector('.mini');
  const dailyIndex=Math.floor(Date.now()/86400000)%songs.length;
  let active=null, previewUrl, loading=0, selected=dailyIndex;
  let saved=new Set();
  try{saved=new Set(JSON.parse(localStorage.getItem('sndroom-likes')||'[]'))}catch{}
  const format=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
  const status=document.createElement('p');
  status.setAttribute('role','status');
  status.className='toast';
  document.body.append(status);
  let timer;
  function notify(s){
    clearTimeout(timer);
    status.textContent=s;
    timer=setTimeout(()=>status.textContent='',3600);
  }
  audio.onerror=()=>{notify('Не удалось воспроизвести файл. Попробуй другой трек.');update()};
  const controls=new Map();
  function update(){
    for(const [el,item] of controls){
      const on=active===item && !audio.paused;
      const btn=el.querySelector('.play-btn');
      btn.classList.toggle('playing',on);
      btn.setAttribute('aria-label',(on?'Пауза — ':'Слушать — ')+item.title);
      const duration=active===item && Number.isFinite(audio.duration)?audio.duration:item.duration;
      const pos=active===item?audio.currentTime:0;
      const fraction=duration?pos/duration:0;
      const seek=el.querySelector('input');
      seek.value=fraction*1000;
      seek.setAttribute('aria-valuetext',format(pos));
      el.querySelector('rect').setAttribute('width',String(200*fraction));
      el.querySelector('time').textContent=pos && !audio.ended ? format(pos) : duration ? format(duration) : '–:––';
    }
  }
  for(const event of ['timeupdate','loadedmetadata','pause','play','ended'])audio.addEventListener(event,update);
  function stop(){
    ++loading;
    audio.pause();
    audio.removeAttribute('src');audio.load();
    if(previewUrl)URL.revokeObjectURL(previewUrl);
    previewUrl=null;active=null;
    update();
  }
  async function start(item,seek){
    if(mini && item.key && songs[selected]!==item){selected=songs.indexOf(item);showMini()}
    if(item===active && audio.src && !audio.error) {
      if(seek!==undefined && isFinite(audio.duration))audio.currentTime=seek*audio.duration;
      if(seek===undefined&&!audio.paused){audio.pause();return}
    }else{
      stop();
      const seq=loading;
      active=item;
      if(item.src)audio.src=item.src;
      else {
        const file=await item.getFile();
        if(seq!==loading)return;
        if(!file?.blob){notify('Файл недоступен в этом браузере.');return}
        previewUrl=URL.createObjectURL(file.blob);
        audio.src=previewUrl;
      }
      audio.onloadedmetadata=()=>{
        if(seq===loading && seek!==undefined)audio.currentTime=audio.duration*seek;
      };
    }
    try{output.start();await audio.play()}catch(err){if(err.name!=='AbortError')notify('Не удалось запустить аудио. Проверь формат файла.')}
  }
  const peaks={"pulse":[27,13,8,23,13,27,13,4,24,22,16,11,5,23,23,14,28,13,8,25,13,27,13,4,25,24,17,10,5,24,24,14,26,13,8,24,13,27,13,4,24,22,16,10,5,22,23,14,28,13,8,25,13,27,13,4,25,24,16,10,5,24,24,13],"ruby":[26,11,9,24,8,23,27,16,27,12,10,25,8,23,27,16,28,12,4,26,8,23,26,16,25,12,9,22,8,21,23,16,26,11,8,24,8,23,26,15,27,11,8,24,8,23,26,16,28,11,9,26,8,23,26,16,25,12,8,22,8,21,23,14],"orbit":[28,13,8,25,14,28,13,4,25,23,17,11,5,24,25,14,27,13,8,23,14,26,13,4,28,27,16,11,5,27,26,14,28,13,9,25,14,28,13,4,25,24,16,11,5,24,25,14,26,13,9,23,15,26,13,4,28,27,17,11,5,27,26,14],"drive":[27,10,25,5,24,6,24,6,27,7,26,5,26,5,27,6,23,8,22,7,21,5,21,5,28,8,27,5,27,6,27,6,25,6,24,6,24,5,24,5,26,7,26,6,25,4,25,5,23,7,21,5,20,5,21,5,28,7,27,5,26,5,26,4]};
  let serial=0;
  function bind(el,item){
    controls.set(el,item);
    el.querySelector('.play-btn').onclick=()=>start(item);
    const id='clip'+serial++;
    const wave=el.querySelector('.scrub');
    let seed=[...item.id].reduce((a,c)=>a+c.charCodeAt(0),100);
    const bars=Array.from({length:64},(_,i)=>{
      seed=seed*16807%2147483647;
      const h=peaks[item.key]?.[i] ?? 3+Math.round((.25+.75*seed/2147483647)*26*(.67+.33*Math.sin(i/2)));
      return 'M'+(1+i*3.13)+' '+(16-h/2)+'v'+h;
    }).join('');
    wave.innerHTML=`<svg viewBox="0 0 200 32" preserveAspectRatio="none" aria-hidden="true">
      <defs><clipPath id="${id}"><rect height="32" width="0"/></clipPath></defs>
      <g stroke-width="1.85" stroke-linecap="round"><path stroke="#777" d="${bars}"/><path stroke="#fff" clip-path="url(#${id})" d="${bars}"/></g>
      </svg><input type="range" min="0" max="1000" value="0" step="1"><time></time>`;
    const seek=wave.querySelector('input');
    wave.append(soundLevel.button());
    seek.setAttribute('aria-label','Перемотка — '+item.title);
    seek.oninput=()=>start(item,Number(seek.value)/1000);
  }
  function showMini(){
    const item=songs[selected];
    mini.querySelector('.record').src='assets/'+item.key+'.webp';
    mini.querySelector('small').textContent=selected===dailyIndex?'Бит дня':'Сейчас в плеере';
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      mini.querySelector('.pin').animate([
        {translate:'0 0'}, {translate:'-24% -32%', rotate:'-14deg'}, {translate:'0 0'}
      ],{duration:650,easing:'ease-in-out'});
    }
    mini.querySelector('strong').textContent=item.title;
    mini.querySelector('.name span').textContent=item.genre+' · '+item.bpm+' BPM';
    bind(mini,item);
    update();
  }
  if(mini){
    showMini();
    mini.querySelector('.next-track').onclick=()=>{
      selected=(selected+1)%songs.length;
      showMini();
      start(songs[selected]);
    };
  }

  function beatUrl(item){
    return 'beat.html?id='+encodeURIComponent(item.id)+(item.key?'&source=demo':item.remote?'':'&source=local');
  }
  function favorite(like,item,options={}){
    function mark(){
      if(like.classList.contains('full-like'))like.textContent=saved.has(item.id)?'В избранном':'В избранное';
      like.setAttribute('aria-pressed',String(saved.has(item.id)));
      like.setAttribute('aria-label',(saved.has(item.id)?'Убрать из избранного — ':'В избранное — ')+item.title);
    }
    mark();
    like.onclick=()=>{
      if(saved.has(item.id))saved.delete(item.id);else saved.add(item.id);
      try{localStorage.setItem('sndroom-likes',JSON.stringify([...saved]))}
      catch{notify('Избранное доступно только до обновления страницы.')}
      mark();
      if(options.onLike)options.onLike();
    };
  }
  function list(items,options={}){
    const target=options.target || document.getElementById('tracks');
    for(const node of target.children)controls.delete(node);
    if(!options.keepPlaying && active && !items.includes(active) && !document.getElementById('demoShelf'))stop();
    target.replaceChildren();
    for(const item of items){
      const el=document.querySelector('#row').content.firstElementChild.cloneNode(true);
      const builtIn=!!item.key;
      const art=el.querySelector('img');
      art.id='art-'+item.id;
      art.src=item.cover?.startsWith('data:image/jpeg;base64,')?item.cover:'assets/'+(item.key||'beats')+'.webp';
      const title=document.createElement('a');
      title.href=beatUrl(item);
      title.textContent=item.title;
      el.querySelector('h3').append(title);
      const artwork=document.createElement('a');
      artwork.href=title.href;
      artwork.setAttribute('aria-label','Открыть бит '+item.title);
      art.replaceWith(artwork);
      artwork.append(art);
      if(!document.body.classList.contains('index')){
        const player=document.createElement('div');
        player.className='track-player';
        const wave=el.querySelector('.scrub');
        wave.replaceWith(player);
        player.append(el.querySelector('.play-btn'),wave);
      }
      const byline=el.querySelector('.name span');
      if(item.author)byline.append(community.authorLink(item.author));
      else byline.textContent=builtIn?'SNDRoom · демо':item.remote?'Профиль скрыт':'Локальная запись';
      const details=[...(item.subgenres||[item.subgenre]),item.musical_key,item.tags].filter(Boolean).join(' · ');
      const extra=[details,item.credits?'Соавторы (по словам автора): '+item.credits:'',item.remote?item.description:''].filter(Boolean);
      if(extra.length){
        const note=document.createElement('p');
        note.className='metadata';
        note.textContent=extra.join('\n');
        el.append(note);
      }
      const style=document.createElement('i');
      style.textContent=' · '+item.genre;
      byline.append(style);
      if(item.remote&&item.author)el.querySelector('.name').append(inbox.write(item.author,item,'compact'));
      el.querySelector('.genre').textContent=item.genre;
      el.querySelector('.tempo').textContent=item.bpm?item.bpm+' BPM':'';
      favorite(el.querySelector('.like'),item,options);
      const price=el.querySelector('.price');
      price.textContent=money(item.price);
      if(!options.buy){
        price.href='demo.html?source='+(builtIn?'demo':'cloud')+'&beat='+encodeURIComponent(item.id)+'#catalog';
        price.setAttribute('aria-label','Открыть в каталоге — '+item.title);
      }else if(options.bought.has(item.id)){
        price.href='#purchases';price.textContent='Куплено';
      }else if(options.seller||item.remote){
        const label=document.createElement('span');
        label.textContent=price.textContent;
        label.className='seller-price';
        price.replaceWith(label);
      }else{
        const buy=document.createElement('button');
        buy.className=price.className;
        buy.textContent=price.textContent;
        buy.setAttribute('aria-label','Тестовая покупка — '+item.title+' за '+price.textContent);
        buy.onclick=()=>options.buy(item);
        price.replaceWith(buy);
      }
      bind(el,item);
      target.append(el);
    }
    update();
  }
  if(document.querySelector('#selection')){
    const order=['pulse','orbit','drive','ruby'];
    const shelf=mini ? [...songs].sort((a,b)=>order.indexOf(a.key)-order.indexOf(b.key)) : songs;
    list(shelf,{target:document.getElementById('demoTracks')});
    const status=document.getElementById('feedStatus');
    async function refreshFeed(){
      status.textContent='Загрузка битов…';
      try {
        const client=window.sndClient;
        const people=await community.authors(client).catch(()=>[]);
        const items=(await community.beats(client,people)).slice(0,mini?4:12);
        list(items);
        status.textContent=items.length?'':'Пока нет опубликованных работ.';
        community.covers(client,items);
      } catch {
        const retry=document.createElement('button');
        retry.className='btn light';
        retry.textContent='Повторить';
        retry.onclick=refreshFeed;
        status.replaceChildren('Не удалось загрузить биты. ',retry);
      }
    }
    refreshFeed();
  }
  return {songs, list, saved, stop, money, bind, favorite, beatUrl};
})();
