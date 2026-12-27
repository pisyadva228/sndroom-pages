(async () => {
  const find=s=>document.querySelector(s);
  const status=find('#demoNotice');
  const handle=(new URLSearchParams(location.search).get('u')||'').replace(/^@/,'');
  if(!/^[a-zA-Z0-9_]{3,24}$/.test(handle)){
    status.textContent='Проверь адрес профиля.';
    return;
  }
  try {
    const client=window.sndClient;
    const {data:card,error}=await client.from('author_cards')
      .select(community.cardFields+',bio,links,avatar').ilike('username',handle.replaceAll('_','\\_')).maybeSingle();
    if(error)throw error;
    if(!card || card.username.toLowerCase()!==handle.toLowerCase()){
      status.textContent='Профиль не найден или скрыт.';
      return;
    }
    document.title=card.nickname+' · SNDRoom';
    find('.author-info h1').textContent=card.nickname;
    find('.author-info .kicker').textContent='@'+card.username;
    find('.author-info .kicker').after(window.sndPresence.badge(card.id));
    find('.author-meta').textContent=card.roles.map(r=>community.roleNames[r]).filter(Boolean).join(' · ');
    find('.author-bio').textContent=card.bio;
    const avatar=find('.author-image');
    avatar.textContent=card.nickname.slice(0,1).toUpperCase();
    if(card.avatar?.startsWith('data:image/jpeg;base64,')){
      const img=new Image();
      img.alt='';
      img.onload=()=>avatar.replaceChildren(img);
      img.src=card.avatar;
    }
    for(const value of card.links){
      const site=community.social(value);
      if(!site)continue;
      const link=document.createElement('a');
      link.append(community.icon(site.key));
      link.title=site.text;
      link.setAttribute('aria-label',site.text);
      link.href=site.href;
      link.target='_blank';
      link.rel='noopener noreferrer nofollow ugc';
      find('.author-links').append(link);
    }
    status.textContent='';
    find('.author-info').append(inbox.write(card));
    find('#author').hidden=false;
    const works=find('#worksStatus');
    works.textContent='Загружаем работы…';
    try {
      const tracks=await community.beats(client,[card],card.id);
      music.list(tracks);
      community.covers(client,tracks);
      works.textContent=tracks.length?'':'Пока нет опубликованных работ.';
    } catch { works.textContent='Не удалось загрузить работы.'; }
  } catch { status.textContent='Не удалось загрузить профиль. Попробуй позже.'; }
})();
