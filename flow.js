(() => {
  const $=s=>document.querySelector(s);
  const feed=$('#feed'), player=$('#main audio'), state=$('#flowState'), paging=$('#paging');
  const [prev,next]=paging.querySelectorAll('button'), type=$('#flowType');
  const client=window.sndClient;
  // A type becomes visible only once it has a public source and detail action.
  const types=[
    {label:'Всё',id:'all'},
    {label:'Биты',id:'beat',details:music.beatUrl,async load(){
      const people=await community.authors(client);
      return (await community.beats(client,people)).filter(b=>!b.kind||b.kind==='beat');
    }},
    {label:'Драмкиты',id:'kit'}, {label:'Сведение',id:'mix'},
    {label:'Фиты',id:'feat'}, {label:'Коллаборации',id:'collab'}
  ];
  const sources=types.filter(t=>t.load&&t.details);
  for(const t of [types[0],...sources])type.add(new Option(t.label,t.id));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const styles=b=>b.subgenres?.length?b.subgenres:[b.subgenre].filter(Boolean);
  const time=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0');
  let pool=[],items=[],index=-1,order='mix',enabled=false,noticeTimer,request=0;
  let attached=null;
  function notify(message){
    clearTimeout(noticeTimer);
    $('#feedback').textContent=message;
    noticeTimer=setTimeout(()=>$('#feedback').textContent='',3800);
  }
  function rank(rows){
    if(order==='latest')return rows; // community.beats orders by created_at and id
    const weights=new Map();
    const tags=b=>[b.genre,...styles(b)].map(t=>t?.trim().toLowerCase());
    for(const beat of rows.filter(b=>music.saved.has(b.id))){
      tags(beat).forEach((tag,i)=>{if(tag)weights.set(tag,(weights.get(tag)||0)+(i?3:1))});
    }
    const score=b=>tags(b).reduce((sum,t)=>sum+(weights.get(t)||0),0);
    return rows.map(beat=>({beat,points:score(beat)})).sort((a,b)=>
      Number(music.saved.has(a.beat.id))-Number(music.saved.has(b.beat.id))||b.points-a.points
    ).map(x=>x.beat);
  }
  function current(){return feed.children[index]}
  function sync(){
    const card=current();
    if(!card)return;
    const playing=attached===items[index]&&!player.paused;
    card.classList.toggle('is-playing',playing);
    card.querySelector('.listen').hidden=enabled;
    for(const el of card.querySelectorAll('.flow-art,.toggle')){
      el.setAttribute('aria-label',playing?'Пауза':enabled?'Воспроизвести':'Включить звук');
    }
    const slider=card.querySelector('input');
    const duration=attached&&Number.isFinite(player.duration)?player.duration:0;
    slider.disabled=!duration;
    slider.max=duration||30;
    slider.value=attached?player.currentTime:0;
    card.querySelector('.timeline span').textContent=time(+slider.value);
    card.querySelector('.timeline span:last-child').textContent=duration?time(duration):'Превью';
  }
  let fade;
  const output=soundLevel.media(player);
  function fadeIn(){
    if(!attached||player.paused)return;
    const start=performance.now();
    function step(now){
      output.fade(Math.min(1,Math.max(0,(now-start)/160)));
      if(now-start<160)fade=requestAnimationFrame(step);
    }
    cancelAnimationFrame(fade);
    step(start);
  }
  player.addEventListener('playing',fadeIn);
  function detach(){
    cancelAnimationFrame(fade);
    request++;
    player.pause();
    attached=null;
    if(player.hasAttribute('src')){
      player.removeAttribute('src');
      player.load();
    }
    sync();
  }
  async function play(){
    const item=items[index];
    if(!item||document.hidden)return;
    const token=++request;
    if(attached!==item||player.error){
      attached=item;
      player.src=community.previewUrl(item.id);
    }
    if(player.ended)player.currentTime=0;
    try{output.start();await player.play()}
    catch(e){
      if(request!==token||e.name==='AbortError')return;
      enabled=false;
      notify(e.name==='NotAllowedError'?'Нажми, чтобы включить звук.':'Превью недоступно. Попробуй ещё раз.');
      sync();
    }
  }
  function toggle(){
    if(!player.paused){request++;player.pause()}
    else {enabled=true;play()}
    sync();
  }
  for(const event of ['timeupdate','durationchange','playing','pause','ended'])player.addEventListener(event,sync);
  document.addEventListener('visibilitychange',()=>{if(document.hidden){request++;player.pause()}});
  window.addEventListener('pagehide',()=>{enabled=false;detach()});
  async function share(item){
    const url=new URL(item.details,location.href).href;
    try{
      if(navigator.share)return await navigator.share({title:item.title,url});
      await navigator.clipboard.writeText(url);
      notify('Ссылка скопирована.');
    }catch(error){if(error.name!=='AbortError')notify(url)}
  }
  function cardFor(item,i){
    const card=$('#flowCard').content.firstElementChild.cloneNode(true);
    const get=s=>card.querySelector(s);
    card.inert=true;
    card.setAttribute('aria-label',item.title+' · '+(i+1)+' из '+items.length);
    get('h2 a').textContent=item.title;
    get('h2 a').href=get('.more').href=item.details;
    get('strong').textContent=music.money(item.price);
    if(item.author?.username){
      const author=community.authorLink(item.author);
      get('.artist').href=author.href;
      get('.rail').prepend(inbox.write(item.author,item,'icon'));
      get('.byline').append(author);
      get('.byline').append(window.sndPresence.badge(item.author.id));
    }else{
      get('.artist').hidden=true;
      get('.byline').textContent='Профиль автора недоступен';
    }
    for(const label of [item.bpm&&item.bpm+' BPM',item.musical_key,item.genre,...styles(item)].filter(Boolean)){
      const chip=document.createElement('span');chip.textContent=label;get('.traits').append(chip);
    }
    music.favorite(get('.save'),item);
    get('.more').before(soundLevel.button());
    get('.share').onclick=()=>share(item);
    get('.flow-art').onclick=get('.toggle').onclick=toggle;
    get('input').oninput=e=>{if(attached===item){player.currentTime=e.target.valueAsNumber;sync()}};
    applyCover(card,item);
    return card;
  }
  function applyCover(card,item){
    if(!item.cover?.startsWith('data:image/jpeg;base64,'))return;
    card.querySelector('img').src=item.cover;
    card.querySelector('.aura').style.backgroundImage='url("'+item.cover+'")';
  }
  // Load cover derivatives near the viewport. Never fetch audio for adjacent cards.
  async function artwork(){
    const near=items.slice(Math.max(index-1,0),index+2);
    const pending=near.filter(item=>item.cover===undefined&&!item.fetching);
    if(!pending.length)return;
    pending.forEach(item=>item.fetching=true);
    try{
      await community.covers(client,pending);
      for(const item of pending){
        const i=items.indexOf(item);
        if(i>=0)applyCover(feed.children[i],item);
      }
    }finally{pending.forEach(item=>item.fetching=false)}
  }
  function activate(i,keepAudio=false){
    if(index===i||!items[i])return;
    if(current()){
      if(current().contains(document.activeElement))feed.focus({preventScroll:true});
      detach();
      current().inert=true;
      current().classList.remove('current');
    }
    index=i;
    const card=current();
    card.inert=false;
    card.classList.add('current');
    prev.disabled=i===0;next.disabled=i===items.length-1;
    paging.querySelector('span').textContent=(i+1)+' / '+items.length;
    artwork().catch(()=>{});
    sync();
    if(enabled&&!keepAudio)play();
  }
  function render(){
    const previous=attached;
    index=-1;
    const rows=pool.filter(x=>type.value==='all'||x.type===type.value);
    items=rank(rows);
    const same=previous&&items[0]===previous;
    if(!same)detach();
    feed.replaceChildren(...items.map(cardFor));
    feed.scrollTop=0;
    state.hidden=!!items.length;
    state.textContent=items.length?'':'Пока нет опубликованных битов.';
    paging.hidden=items.length<2;
    activate(0,same);
  }
  function move(delta){
    const i=index+delta;
    if(items[i])feed.scrollTo({top:i*feed.clientHeight,behavior:reduced.matches?'instant':'smooth'});
  }
  feed.addEventListener('scroll',()=>activate(Math.round(feed.scrollTop/feed.clientHeight)),{passive:true});
  new ResizeObserver(()=>{if(index>=0)feed.scrollTop=index*feed.clientHeight}).observe(feed);
  prev.onclick=()=>move(-1);next.onclick=()=>move(1);
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.target.closest('input,select,dialog,summary')||$('dialog[open],details[open]'))return;
    if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();move(e.key==='ArrowDown'?1:-1)}
    if(e.code==='Space'&&!e.target.closest('button,a')&&items.length){e.preventDefault();if(!e.repeat)toggle()}
  });
  let wheelAt=0;
  feed.addEventListener('wheel',e=>{
    if(e.ctrlKey||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
    e.preventDefault();
    const last=wheelAt;wheelAt=performance.now();
    if(last&&wheelAt-last<180)return;
    move(Math.sign(e.deltaY));
  },{passive:false});
  for(const button of document.querySelectorAll('[data-order]')){
    button.onclick=()=>{
      if(order===button.dataset.order)return;
      order=button.dataset.order;
      for(const b of document.querySelectorAll('[data-order]'))b.setAttribute('aria-pressed',String(b===button));
      if(pool.length)render();
    };
  }
  type.onchange=()=>{if(pool.length)render()};
  async function load(){
    state.textContent='Загружаем биты…';
    try{
      const data=await Promise.all(sources.map(async t=>(await t.load()).map(b=>({...b,type:t.id,details:t.details(b)}))));
      pool=[...new Map(data.flat().map(b=>[b.id,b])).values()];
      render();
    }catch{
      const retry=document.createElement('button');
      retry.className='btn light';retry.textContent='Повторить';retry.onclick=load;
      state.hidden=false;state.replaceChildren('Не удалось загрузить ленту.',retry);
    }
  }
  load();
})();
