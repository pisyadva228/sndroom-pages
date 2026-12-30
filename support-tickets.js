(()=>{
  'use strict';
  const $=s=>document.querySelector(s),db=window.sndClient,guest=$('#ticketGuest'),view=$('#ticketUser'),form=$('#ticketForm'),topic=$('#ticketTopic'),question=$('#ticketText'),send=$('#ticketSend'),list=$('#ticketList'),note=$('#ticketStatus'),refreshButton=$('#ticketRefresh');
  const statusLabel={pending:'Ожидает ответа',escalated:'Передано владельцу SNDRoom',answered:'Есть ответ'};
  const node=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n};
  const titles=new Map([...topic.options].filter(o=>o.value).map(o=>[o.value,o.textContent]));
  let user=null,epoch=0,busy=false,fetching=false,retry=null,refreshSoon=false;
  const say=s=>{note.textContent=s};
  const date=s=>{const d=new Date(s);return Number.isNaN(d.getTime())?'':d.toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'})};
  function render(rows){
    list.replaceChildren();
    if(!rows.length){list.append(node('p','Пока обращений нет.'));return}
    for(const row of rows){
      const item=node('article');item.className='support-ticket';
      item.append(node('h4',titles.get(row.topic)||'Обращение'),node('small',(statusLabel[row.status]||'В обработке')+' · '+date(row.created_at)),node('p',row.question));
      if(row.status==='answered'&&row.answer){
        const reply=node('div');reply.className='support-reply';
        reply.append(node('strong','Поддержка SNDRoom · '+date(row.answered_at)),node('p',row.answer));item.append(reply);
      }
      list.append(item);
    }
  }
  async function refresh(){
    if(!user)return;
    if(fetching){refreshSoon=true;return}
    const e=epoch,id=user;fetching=true;refreshButton.disabled=true;
    try{
      const {data,error}=await db.from('support_tickets').select('id,topic,question,status,answer,created_at,answered_at').eq('user_id',id).order('created_at',{ascending:false}).limit(20);
      if(e!==epoch)return;
      if(error)throw error;
      render(data||[]);
    }catch{if(e===epoch)say('Не удалось загрузить обращения. Попробуй обновить.')}
    finally{fetching=false;refreshButton.disabled=false;if(refreshSoon){refreshSoon=false;if(user)refresh()}}
  }
  function applyUser(id){
    if(id===user)return;
    epoch++;user=id;retry=null;busy=false;send.disabled=false;form.reset();list.replaceChildren();say('');
    guest.hidden=!!id;view.hidden=!id;
    if(id)refresh();
  }
  if(!db){say('Подключение аккаунтов временно недоступно.');return}
  db.auth.onAuthStateChange((_event,session)=>{setTimeout(()=>applyUser(session?.user?.id||null),0)});
  const startEpoch=epoch;db.auth.getUser().then(({data,error})=>{if(epoch===startEpoch)applyUser(error?null:data?.user?.id||null)}).catch(()=>{});
  refreshButton.onclick=()=>refresh();
  window.addEventListener('focus',()=>refresh());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
  setInterval(()=>{if(!document.hidden)refresh()},60000);
  form.oninput=()=>{retry=null};
  form.onsubmit=async ev=>{
    ev.preventDefault();if(!user||busy)return;
    const t=topic.value,q=question.value.trim();
    if(!titles.has(t)||q.length<5||q.length>1200){say('Выбери тему и напиши от 5 до 1200 символов.');return}
    // Avoid obvious secrets; the user-facing warning remains essential.
    if(/(?:пароль|password|код(?:\s+из\s+письма)?|otp)\s*[:=]\s*\S{4,}|(?:\b\d[ -]?){15,19}\b/i.test(q)){say('Убери из текста пароль, код или номер карты.');return}
    const e=epoch,id=user;
    if(!retry||retry.topic!==t||retry.question!==q)retry={id:crypto.randomUUID(),topic:t,question:q};
    const request=retry;busy=true;send.disabled=true;say('Отправляем обращение…');
    try{
      const auth=await db.auth.getUser();if(e!==epoch)return;
      if(auth.error||auth.data?.user?.id!==id){say('Войди в аккаунт заново.');return}
      let {data,error}=await db.from('support_tickets').insert({id:request.id,user_id:id,topic:t,question:q}).select('id,status').single();
      if(e!==epoch)return;
      if(error){
        // Network failure can be ambiguous. Verify the same id, never create a duplicate.
        const existing=await db.from('support_tickets').select('id,status').eq('id',request.id).eq('user_id',id).maybeSingle();
        if(e!==epoch)return;
        if(!existing.error&&existing.data?.id===request.id){data=existing.data;error=null}
      }
      if(error){
        const msg=String(error.message||'');
        say(msg.includes('Support daily limit')?'Не больше 5 обращений за 24 часа.':msg.includes('Support open limit')?'У тебя уже 3 незакрытых обращения. Дождись ответа.':'Отправка не подтверждена. Попробуй ещё раз.');
        return;
      }
      if(data?.id!==request.id){say('Отправка не подтверждена. Повтори попытку.');return}
      // Preserve text typed after clicking Send rather than wiping new work.
      if(topic.value===t&&question.value.trim()===q){form.reset();retry=null}
      say('Обращение отправлено. Ответ появится в этом разделе.');await refresh();
    }catch{if(e===epoch)say('Отправка не подтверждена. Повтори попытку.')}
    finally{if(e===epoch){busy=false;send.disabled=false}}
  };
})();
