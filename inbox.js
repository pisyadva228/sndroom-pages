// One auth session and one Realtime channel per page.
const inbox=(()=>{
  const link=document.querySelector('.inbox'), badge=link.querySelector('b');
  const db=window.sndClient=window.supabase?.createClient(SNDROOM_AUTH.url,SNDROOM_AUTH.key,{
    auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}
  });
  const listeners=new Set();
  let me=null, channel, live=false, timer, generation=0, running=false, again=false;
  const side=r=>r.member_a===me?'a':'b';
  const peer=r=>r.member_a===me?r.member_b:r.member_a;
  function show(n){
    badge.textContent=n>99?'99+':String(n);
    badge.hidden=!n;
    link.setAttribute('aria-label',n?'Сообщения, непрочитанных '+n:'Сообщения');
  }
  function write(person,beat,size){
    const a=document.createElement('a');
    a.className='dm-write '+(size||'btn light');
    a.dataset.recipient=person.id;
    a.hidden=me===person.id;
    const q=new URLSearchParams({to:person.username});
    if(beat?.remote)q.set('beat',beat.id);
    a.href='messages.html?'+q;
    a.title='Написать';
    a.setAttribute('aria-label','Написать '+person.nickname);
    a.append(link.querySelector('svg').cloneNode(true));
    if(size!=='icon')a.append('Написать');
    return a;
  }
  async function refresh(){
    if(!me||document.hidden)return;
    if(running){again=true;return}
    running=true;
    const ticket=generation;
    try{
      const rows=[];
      for(let start=0;;start+=100){
        const fields=listeners.size?'*':'member_a,member_b,unread_a,unread_b';
        const {data,error}=await db.from('dm_rooms').select(fields).order('updated_at',{ascending:false}).order('id').range(start,start+99);
        if(ticket!==generation)return;
        if(error)throw error;
        rows.push(...data);
        if(data.length<100)break;
      }
      show(rows.reduce((n,r)=>n+r['unread_'+side(r)],0));
      for(const listener of listeners)listener(rows,me);
    }catch{if(generation===ticket)for(const listener of listeners)listener(null,me)}
    finally{running=false;if(again){again=false;refresh()}}
  }
  function connect(id){
    if(me===id&&(!id||channel))return;
    if(channel)db.removeChannel(channel);
    clearInterval(timer);generation++;live=false;channel=null;
    me=id;show(0);
    for(const a of document.querySelectorAll('[data-recipient]'))a.hidden=a.dataset.recipient===me;
    for(const listener of listeners)listener([],me,true);
    if(!me)return;
    refresh();
    timer=setInterval(()=>{if(!live)refresh()},6000);
    channel=db.channel('inbox-'+me)
      .on('postgres_changes',{schema:'public',table:'dm_rooms',event:'INSERT'},refresh)
      .on('postgres_changes',{schema:'public',table:'dm_rooms',event:'UPDATE'},refresh)
      .subscribe(status=>{live=status==='SUBSCRIBED';if(live)refresh()});
  }
  db?.auth.onAuthStateChange((event,session)=>setTimeout(()=>connect(session?.user.id||null),0));
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
  return {write,side,peer,refresh,subscribe(fn){listeners.add(fn);fn([],me,true);refresh()}};
})();
