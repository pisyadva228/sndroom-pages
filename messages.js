(()=>{
  const db=window.sndClient, $=s=>document.querySelector(s);
  const mail=$('#mail'), list=$('#rooms'), log=$('#history'), text=$('#message');
  const dialog=$('#picker'), choices=$('#choices'), search=$('#lookupPerson');
  const params=new URLSearchParams(location.search);
  const fields='id,username,nickname,avatar', beatFields='id,title,price,beat_details(cover,kind)';
  const people=new Map(), drafts=new Map();
  let me, active, rooms=[], blocked=new Set(), messages=[], pending, busy=false;
  let revision=0, reading=0, historyVersion=0, searchTimer, noticeTimer;
  const login=new URL('account.html',location.href);
  login.searchParams.set('next','messages');
  for(const name of ['to','beat'])if(params.has(name))login.searchParams.set(name,params.get(name));
  $('#guest a').href=login.href;
  function fitKeyboard(){
    const view=window.visualViewport;
    if(!view||view.scale!==1)return;
    document.body.style.height=view.height+'px';
    document.body.style.transform='translateY('+view.offsetTop+'px)';
    if(active)log.scrollTop=log.scrollHeight;
  }
  window.visualViewport?.addEventListener('resize',fitKeyboard);
  window.visualViewport?.addEventListener('scroll',fitKeyboard);
  fitKeyboard();
  const room=()=>rooms.find(r=>inbox.peer(r)===active?.id);
  const el=(tag,cls,value)=>{
    const node=document.createElement(tag);node.className=cls||'';
    if(value!=null)node.textContent=value;
    return node;
  };
  const button=(label,action,cls='option')=>{
    const b=el('button',cls,label);b.type='button';b.onclick=action;return b;
  };
  function notify(s){
    clearTimeout(noticeTimer);$('#notice').textContent=s;
    noticeTimer=setTimeout(()=>$('#notice').textContent='',4500);
  }
  function fail(error){
    const labels={dm_invalid:'Проверь сообщение.',dm_blocked:'Переписка ограничена.',dm_limit:'Слишком часто. Попробуй позже.',dm_profile:'Профиль недоступен.',dm_beat:'Бит снят с публикации.'};
    notify(labels[error?.message]||'Нет связи с сообщениями. Попробуй ещё раз.');
  }
  async function data(query){
    const result=await query;if(result.error)throw result.error;return result.data;
  }
  const action=(op,payload={},id=active.id)=>data(db.rpc('dm_command',{op,peer_id:id,...payload}));
  const clock=t=>new Date(t).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
  const date=t=>new Date(t).toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'});
  function avatar(p){
    const face=el('span','face',p.nickname.slice(0,1).toUpperCase());
    if(p.avatar?.startsWith('data:image/jpeg;base64,')){
      const img=new Image();img.alt='';img.src=p.avatar;face.replaceChildren(img);
    }
    return face;
  }
  const moths=['На вайбе','Огонь','Любовь','До слёз','Золотой хит','Спокойной ночи'];
  const codes=moths.map((_,i)=>':sndroom-moth-'+(i+1)+':');
  function preview(body){
    const i=codes.indexOf(body);
    return i<0?body:'Стикер · '+moths[i];
  }
  function sticker(i){
    const art=el('span','moth-art');
    art.setAttribute('role','img');
    art.setAttribute('aria-label',moths[i]);
    art.style.backgroundPosition=(i%3)*50+'% '+Math.floor(i/3)*100+'%';
    return art;
  }
  function person(p,r){
    const b=button('',()=>select(p),'person');
    const copy=el('div'),right=el('div');
    copy.append(el('b','',p.nickname),el('small','',r?preview(r.last_text):'@'+p.username));
    if(r){
      const count=r['unread_'+inbox.side(r)];
      right.append(el('time','',date(r.updated_at)===date(Date.now())?clock(r.updated_at):date(r.updated_at)));
      if(count)right.append(el('span','dm-count',count));
    }
    b.setAttribute('aria-current',String(active?.id===p.id));
    b.append(avatar(p),copy,right);return b;
  }
  function renderList(){
    if(search.value.trim())return;
    $('.section-title').textContent='Диалоги';
    const rows=rooms.map(r=>person(people.get(inbox.peer(r))||{id:inbox.peer(r),nickname:'Профиль недоступен'},r));
    list.replaceChildren(...(rows.length?rows:[el('p','empty','Здесь появятся твои диалоги')]));
  }
  function tile(b){
    if(!b)return el('small','','Бит недоступен');
    const a=el('a','beat-tile'), image=new Image(), copy=el('div');
    const art=(Array.isArray(b.beat_details)?b.beat_details[0]:b.beat_details)?.cover;
    image.src=art?.startsWith('data:image/jpeg;base64,')?art:'assets/beats.webp';image.alt='';
    a.href='beat.html?id='+encodeURIComponent(b.id);
    copy.append(el('b','',b.title),el('small','',b.price.toLocaleString('ru-RU')+' ₽  ·  Открыть ↗︎'));
    a.append(image,copy);return a;
  }
  const published=()=>db.from('listings').select(beatFields).eq('published',true);
  function composer(){
    const locked=blocked.has(active?.id);
    $('#send').hidden=locked;$('#unblock').hidden=!locked;
    $('#pending').hidden=!pending||locked;
    $('#pending').replaceChildren();
    if(pending)$('#pending').append(tile(pending),button('×',()=>{pending=null;composer()}));
    $('#submit').disabled=busy||locked||(!text.value.trim()&&!pending);
    text.style.height='auto';text.style.height=Math.min(120,text.scrollHeight)+'px';
  }
  function popup(title){
    choices.replaceChildren();$('#modalName').textContent=title;
    if(!dialog.open)dialog.showModal();
  }
  dialog.querySelector('button').onclick=()=>dialog.close();

  function receipt(m,seen){
    const status=el('span'),read=m.id<=seen;
    status.title=read?'Прочитано':'Отправлено';
    status.setAttribute('aria-label',status.title);
    status.innerHTML='<svg viewBox="0 0 24 24"><path d="M2 12l5 5L18 6'+(read?' M10 15l2 2L23 6':'')+'"/></svg>';
    return status;
  }
  function read(){
    const r=room(),id=messages.at(-1)?.id;
    if(!r||!id||dialog.open||id<=reading||!r['unread_'+inbox.side(r)]||document.hidden||!document.hasFocus()||log.scrollHeight-log.scrollTop-log.clientHeight>45)return;
    const peer=active.id;reading=id;
    action('read',{upto:id}).then(inbox.refresh).catch(e=>{if(active?.id===peer)reading=0;fail(e)});
  }
  dialog.addEventListener('close',read);
  log.addEventListener('scroll',read);
  window.addEventListener('focus',read);
  document.addEventListener('visibilitychange',read);
  async function historyPage(older=false){
    const r=room(),version=++historyVersion;
    if(!r){
      messages=[];log.replaceChildren(el('p','empty','Начни диалог'));return;
    }
    const before=messages[0]?.id;
    let q=db.from('dm_messages').select('id,sender,body,created_at,beat_id').eq('room_id',r.id).order('id',{ascending:false});
    if(older&&before)q=q.lt('id',before);
    const size=older?50:Math.min(1000,Math.max(50,messages.length+(messages.length&&r.last_id!==messages.at(-1)?.id?1:0)));
    const page=await data(q.limit(size));
    if(version!==historyVersion)return;
    const merged=older?[...page.reverse(),...messages]:[...page].reverse();
    const ids=[...new Set(merged.map(m=>m.beat_id).filter(Boolean))];
    const beats=new Map();
    for(let i=0;i<ids.length;i+=40){
      for(const b of await data(published().in('id',ids.slice(i,i+40))))beats.set(b.id,b);
    }
    if(version!==historyVersion)return;
    const pin=!messages.length||log.scrollHeight-log.scrollTop-log.clientHeight<50||merged.at(-1)?.sender===me;
    const previous=log.scrollHeight,top=log.scrollTop;
    messages=merged;
    const seen=r[inbox.side(r)==='a'?'seen_b':'seen_a'];
    const fragment=document.createDocumentFragment();
    if(page.length===size){
      const more=button('Показать предыдущие',()=>historyPage(true).catch(fail));
      more.id='older';fragment.append(more);
    }
    let day;
    for(const m of messages){
      if(day!==date(m.created_at)){day=date(m.created_at);fragment.append(el('div','date-label',day))}
      const own=me===m.sender,bubble=el('div',own?'bubble mine':'bubble');
      if(m.beat_id)bubble.append(tile(beats.get(m.beat_id)));
      const sprite=codes.indexOf(m.body);
      if(sprite>=0&&!m.beat_id){
        bubble.classList.add('sticker-message');
        bubble.append(sticker(sprite));
      }else if(m.body)bubble.append(el('div','body-text',m.body));
      const meta=el('div','meta',clock(m.created_at));
      if(own)meta.append(receipt(m,seen));
      bubble.append(meta);fragment.append(bubble);
    }
    log.replaceChildren(fragment);
    log.scrollTop=older?top+log.scrollHeight-previous:pin?log.scrollHeight:top;
    read();
  }
  function select(p,beat){
    if(active)drafts.set(active.id,{value:text.value,pending});
    active=p;historyVersion++;messages=[];reading=0;
    search.value='';mail.classList.toggle('chatting',!!p);
    $('#intro').hidden=!!p;
    for(const id of ['#threadHead','#history','#composer'])$(id).hidden=!p;
    log.replaceChildren();renderList();
    const url=new URL(location.href);url.search='';
    if(p?.username)url.searchParams.set('to',p.username);
    history.replaceState(null,'',url);
    if(!p)return;
    const contact=$('#contact'),copy=el('div');
    if(p.username)contact.href='profile.html?u='+encodeURIComponent(p.username);
    else contact.removeAttribute('href');
    copy.append(el('b','',p.nickname),el('small','',p.username?'@'+p.username:''));
    if(p.username)copy.append(window.sndPresence.badge(p.id));
    contact.replaceChildren(avatar(p),copy);
    pending=beat||drafts.get(p.id)?.pending;text.value=drafts.get(p.id)?.value||'';
    composer();historyPage().catch(fail);
  }
  $('#back').onclick=()=>select(null);
  text.oninput=composer;
  text.onkeydown=e=>{
    if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&matchMedia('(pointer:fine)').matches){
      e.preventDefault();if(!$('#submit').disabled)$('#send').requestSubmit();
    }
  };
  let retry;
  $('#send').onsubmit=async e=>{
    e.preventDefault();
    if(!active||busy||$('#submit').disabled)return;
    await send();
  };
  async function send(code){
    if(!active||busy||blocked.has(active.id))return;
    const id=active.id,content=code||text.value.trim(),beat=code?null:pending?.id||null;
    const signature=JSON.stringify([me,id,content,beat]);
    if(retry?.signature!==signature)retry={signature,token:crypto.randomUUID()};
    busy=true;composer();
    try{
      await action('send',{content,beat,token:retry.token},id);
      retry=null;
      if(!code&&active?.id===id){
        if(text.value.trim()===content)text.value='';
        if(pending?.id===beat)pending=null;
      }else if(!code)drafts.delete(id);
      await inbox.refresh();
    }catch(error){fail(error)}
    finally{busy=false;composer()}
  };
  $('#emoji').onclick=()=>{
    popup('Стикеры SNDRoom');
    const pack=el('div','moth-pack');
    moths.forEach((name,i)=>{
      const pick=button('',()=>{dialog.close();send(codes[i])},'pick-moth');
      pick.title=name;pick.setAttribute('aria-label','Отправить стикер «'+name+'»');
      pick.append(sticker(i));pack.append(pick);
    });
    choices.append(pack,el('h3','emoji-label','Эмодзи'));
    for(const emoji of '🔥 ❤️ 🖤 🤝 🙌 🎧 🎹 🎤 🎶 🦋 💿 🚀 💯 👋 👍 👀 😎 😭 😂 🤍'.split(' ')){
      choices.append(button(emoji,()=>{
        if(text.value.length+emoji.length<=2000)text.setRangeText(emoji,text.selectionStart,text.selectionEnd,'end');
        dialog.close();text.focus();composer();
      },'smile'));
    }
  };
  $('#attach').onclick=()=>{
    popup('Прикрепить бит');
    const input=el('input'),out=el('div');
    input.type='search';input.placeholder='Поиск по названию';input.maxLength=80;
    choices.append(input,out);input.focus();
    let timer;
    async function update(){
      const term=input.value.trim();
      let q=published().order('created_at',{ascending:false});
      if(term)q=q.ilike('title','%'+term.replace(/[\\%_]/g,'\\$&')+'%');
      const rows=await data(q.limit(30));
      if(term!==input.value.trim())return;
      out.replaceChildren();
      for(const b of rows){
        const a=tile(b);a.onclick=e=>{e.preventDefault();pending=b;dialog.close();composer()};out.append(a);
      }
      if(!rows.length)out.append(el('p','empty','Битов не найдено'));
    }
    input.oninput=()=>{clearTimeout(timer);timer=setTimeout(()=>update().catch(fail),250)};
    update().catch(fail);
  };
  async function block(id,remove){
    await action(remove?'unblock':'block',{},id);
    if(remove)blocked.delete(id);else blocked.add(id);
    dialog.close();composer();notify(remove?'Пользователь разблокирован':'Пользователь заблокирован');
  }
  $('#unblock').onclick=()=>block(active.id,true).catch(fail);
  $('#manage').onclick=async()=>{
    popup('Заблокированные');
    try{
      const ids=[...blocked];
      if(!ids.length){choices.append(el('p','empty','Список пуст'));return}
      const users=await data(db.from('author_cards').select(fields).in('id',ids));
      for(const id of ids)choices.append(button('Разблокировать · '+(users.find(p=>p.id===id)?.nickname||'Профиль недоступен'),()=>block(id,true).catch(fail)));
    }catch(e){fail(e)}
  };
  $('#options').onclick=()=>{
    popup('Диалог');
    const id=active.id,locked=blocked.has(id);
    choices.append(button(locked?'Разблокировать':'Заблокировать',()=>block(id,locked).catch(fail),'option danger'));
    const last=messages.findLast(m=>m.sender===id);
    if(last)choices.append(button('Пожаловаться',()=>{
      popup('Жалоба на сообщение');
      const target=el('select');target.setAttribute('aria-label','Выбери сообщение');
      for(const m of messages.filter(m=>m.sender===id).reverse()){
        target.add(new Option(clock(m.created_at)+' · '+(preview(m.body)||'Карточка бита').slice(0,65),m.id));
      }
      const reason=el('textarea');reason.placeholder='Что произошло?';reason.maxLength=500;
      const send=button('Отправить жалобу',async()=>{
        if(!reason.value.trim()){reason.focus();return}
        try{
          await action('report',{upto:Number(target.value),content:reason.value.trim()},id);
          dialog.close();notify('Жалоба сохранена для проверки.');
        }catch(e){fail(e)}
      },'btn primary');
      choices.append(target,reason,send);
    }));
  };
  search.oninput=()=>{
    clearTimeout(searchTimer);
    const q=search.value.trim();
    if(!q){renderList();return}
    $('.section-title').textContent='Пользователи';
    list.replaceChildren();
    searchTimer=setTimeout(async()=>{
      try{
        const term='%'+q.replace(/^@/,'').replace(/[\\%_]/g,'\\$&')+'%';
        const rows=await Promise.all(['username','nickname'].map(k=>data(db.from('author_cards').select(fields).ilike(k,term).neq('id',me).limit(20))));
        if(search.value.trim()!==q)return;
        for(const p of new Map(rows.flat().map(p=>[p.id,p])).values())list.append(person(p));
        if(!list.children.length)list.append(el('p','empty','Никого не нашли'));
      }catch(e){fail(e)}
    },230);
  };
  let initial=true;
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&active)historyPage().catch(fail)});
  async function update(rows,id,reset){
    const seq=++revision;
    if(reset){
      me=id;active=null;messages=[];rooms=[];historyVersion++;reading=0;initial=true;
      people.clear();drafts.clear();blocked.clear();dialog.close();log.replaceChildren();list.replaceChildren();
      clearTimeout(searchTimer);search.value=text.value='';pending=retry=null;
      choices.replaceChildren();$('#contact').replaceChildren();$('#pending').replaceChildren();
      mail.hidden=!id;$('#guest').hidden=!!id;mail.classList.remove('chatting');
      $('#intro').hidden=false;$('#threadHead').hidden=log.hidden=$('#composer').hidden=true;
      if(id)list.textContent='Загрузка…';
      return;
    }
    if(!rows){list.replaceChildren(button('Повторить загрузку',inbox.refresh));return}
    const missing=rows.map(inbox.peer).filter(uid=>!people.has(uid));
    for(let i=0;i<missing.length;i+=40){
      const cards=await data(db.from('author_cards').select(fields).in('id',missing.slice(i,i+40)));
      if(seq!==revision)return;
      for(const p of cards)people.set(p.id,p);
    }
    const old=room();
    rooms=rows;renderList();
    if(initial){
      const blocks=await data(db.from('dm_blocks').select('peer'));
      if(seq!==revision)return;
      blocked=new Set(blocks.map(b=>b.peer));
      const handle=params.get('to'),beat=params.get('beat');
      if(handle&&/^[a-z0-9_]{3,24}$/i.test(handle)){
        const [p]=await data(db.from('author_cards').select(fields).ilike('username',handle.replaceAll('_','\\_')).limit(1));
        const [b]=beat&&/^[a-f0-9-]{36}$/i.test(beat)?await data(published().eq('id',beat)):[];
        if(seq!==revision)return;
        if(!active&&p&&p.id!==me)select(p,b);
        else if(!active)notify('Выбери другого собеседника.');
      }
      initial=false;composer();
    }else if(active&&(!old||room()?.last_id!==old.last_id||room()?.seen_a!==old.seen_a||room()?.seen_b!==old.seen_b))await historyPage();
  }
  inbox.subscribe((...args)=>update(...args).catch(fail));
})();
