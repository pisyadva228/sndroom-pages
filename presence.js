/* Opt-in activity: one rounded timestamp, no background or guest tracking. */
window.sndPresence=(()=>{
  const db=window.sndClient, interval=60000, refreshEvery=30000;
  let me=null, enabled=false, generation=0, sending=false, lastBeat=0, settingBusy=false;
  let refreshTimer, refreshing=false, refreshAgain=false;
  const toggle=document.querySelector('#showActivity'), notice=document.querySelector('#activityNotice');
  const label=(value,now=Date.now())=>{
    const stamp=Date.parse(value||'');
    if(!Number.isFinite(stamp)||stamp>now+60000)return '';
    const minutes=Math.max(0,Math.floor((now-stamp)/60000));
    if(minutes<2)return 'В сети';
    if(minutes<60)return 'Был(а) в сети '+minutes+' мин назад';
    const today=new Date(now), day=new Date(stamp), yesterday=new Date(now);
    yesterday.setDate(today.getDate()-1);
    if(day.toDateString()===today.toDateString())return 'Был(а) в сети '+Math.floor(minutes/60)+' ч назад';
    if(day.toDateString()===yesterday.toDateString())return 'Был(а) в сети вчера';
    if(minutes<30*1440)return 'Был(а) в сети '+day.toLocaleDateString('ru-RU',{day:'numeric',month:'short'});
    return 'Был(а) в сети давно';
  };
  function render(node,value){
    const text=label(value);
    node.textContent=text;node.hidden=!text;
    node.classList.toggle('is-online',text==='В сети');
  }
  async function refresh(){
    if(!db||document.hidden)return;
    const nodes=[...document.querySelectorAll('[data-author-presence]')];
    if(!nodes.length)return;
    if(refreshing){refreshAgain=true;return}
    const ids=[...new Set(nodes.map(n=>n.dataset.authorPresence))];
    refreshing=true;
    try{
      const rows=new Map();
      for(let i=0;i<ids.length;i+=40){
        const {data,error}=await db.from('author_presence').select('user_id,last_seen_at')
          .eq('share_activity',true).in('user_id',ids.slice(i,i+40));
        if(error)throw error;
        for(const row of data||[])rows.set(row.user_id,row.last_seen_at);
      }
      for(const node of nodes)render(node,rows.get(node.dataset.authorPresence));
    }catch{for(const node of nodes)render(node,null)}
    finally{refreshing=false;if(refreshAgain){refreshAgain=false;requestRefresh()}}
  }
  function requestRefresh(){
    clearTimeout(refreshTimer);
    refreshTimer=setTimeout(refresh,100);
  }
  function badge(id){
    const node=document.createElement('span');
    node.className='author-presence';
    node.dataset.authorPresence=id;
    node.hidden=true;
    requestRefresh();
    return node;
  }
  function showSetting(message=''){
    if(toggle){toggle.checked=enabled;toggle.disabled=!me||settingBusy}
    if(notice)notice.textContent=message;
  }
  async function heartbeat(){
    if(!db||!me||!enabled||document.hidden||sending||settingBusy||Date.now()-lastBeat<55000)return;
    const id=me,ticket=generation;
    sending=true;lastBeat=Date.now();
    try{
      // The condition is evaluated on the server: a stale tab cannot turn sharing back on.
      const {data,error}=await db.from('author_presence').update({share_activity:true})
        .eq('user_id',id).eq('share_activity',true).select('share_activity').maybeSingle();
      if(ticket!==generation)return;
      if(error)throw error;
      if(!data){enabled=false;showSetting()}
    }catch{/* No badge or activity history is manufactured offline. */}
    finally{sending=false}
  }
  async function connect(id){
    if(id===me)return;
    const ticket=++generation;
    me=id;enabled=false;lastBeat=0;settingBusy=!!id;showSetting();
    if(!id)return;
    try{
      const {data,error}=await db.from('author_presence').select('share_activity')
        .eq('user_id',id).maybeSingle();
      if(ticket!==generation)return;
      if(error)throw error;
      enabled=data?.share_activity===true;settingBusy=false;showSetting();
      heartbeat();
    }catch{
      if(ticket===generation){settingBusy=true;showSetting('Настройка активности пока недоступна.')}
    }
  }
  if(toggle)toggle.addEventListener('change',async()=>{
    if(!db||!me||settingBusy)return;
    const desired=toggle.checked,id=me,ticket=generation;
    settingBusy=true;toggle.disabled=true;if(notice)notice.textContent='Сохраняем…';
    try{
      const {data,error}=await db.from('author_presence').upsert({user_id:id,share_activity:desired},
        {onConflict:'user_id'}).select('share_activity').single();
      if(ticket!==generation)return;
      if(error)throw error;
      enabled=data.share_activity===true;settingBusy=false;
      lastBeat=Date.now();showSetting(enabled?'Активность видна другим.':'Активность скрыта.');
      requestRefresh();
    }catch{
      if(ticket===generation){settingBusy=false;showSetting('Не удалось сохранить. Попробуй ещё раз.')}
    }
  });
  if(db){
    db.auth.onAuthStateChange((_event,session)=>setTimeout(()=>connect(session?.user.id||null),0));
    setInterval(heartbeat,interval);
    setInterval(refresh,refreshEvery);
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden){heartbeat();requestRefresh()}
      else for(const node of document.querySelectorAll('[data-author-presence]'))render(node,null);
    });
  }
  return {badge,label};
})();
