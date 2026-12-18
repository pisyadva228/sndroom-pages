(() => {
  const drawer = document.querySelector('#siteDrawer');
  const trigger = document.querySelector('#menuTrigger');
  const categories = document.querySelector('#categories');
  const closeMenu = () => drawer.close();
  trigger.onclick = () => {
    drawer.showModal();
    trigger.setAttribute('aria-expanded','true');
    document.querySelector('#drawerClose').focus();
  };
  drawer.onclose = () => trigger.setAttribute('aria-expanded','false');
  document.querySelector('#drawerClose').onclick = closeMenu;
  drawer.onclick = event => {
    if (event.target.closest('a') || (event.target === drawer && event.clientX < drawer.getBoundingClientRect().left)) closeMenu();
  };
  function dismiss(event) {
    if(!categories.contains(event.target)) categories.open=false;
  }
  document.addEventListener('click',dismiss);
  document.addEventListener('focusin',dismiss);
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape' && categories.open){
      categories.open=false;
      categories.querySelector('summary').focus();
    }
  });
  const tiles=document.querySelector('.tiles');
  if(tiles) {
    const [prev,next]=document.querySelectorAll('[data-scroll]');
    const sync=()=>{
      const end=tiles.scrollWidth-tiles.clientWidth;
      prev.parentNode.hidden=end<=1;
      prev.disabled=tiles.scrollLeft<2;
      next.disabled=tiles.scrollLeft>end-2;
    };
    for(const button of [prev,next]) {
      button.onclick=()=>tiles.scrollBy({left:Number(button.dataset.scroll)*tiles.clientWidth*.78});
    }
    new ResizeObserver(sync).observe(tiles);
    tiles.addEventListener('scroll',sync);
    sync();
  }
  const terms=[...document.querySelectorAll('.terms a')];
  if(terms.length){
    const periods=[1,3,6,12];
    const current=Math.max(0,periods.indexOf(Number(new URLSearchParams(location.search).get('months'))));
    terms[current].setAttribute('aria-current','page');
    document.querySelectorAll('.cost').forEach(el=>{
      let prices=el.dataset.prices.split(',').map(Number);
      if(!prices[0])return;
      el.querySelector('strong').textContent=prices[current].toLocaleString('ru-RU')+' ₽';
      const percent=Math.round(100*(1-prices[current]/(prices[0]*periods[current])));
      el.querySelector('span').textContent='за '+terms[current].firstChild.textContent+(percent?' · −'+percent+'%':'');
    });
  }
  for (const toggle of document.querySelectorAll('.plan-toggle')) {
    toggle.addEventListener('click', () => {
      const expanded = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!expanded));
      toggle.firstChild.textContent = expanded ? 'Все возможности ' : 'Свернуть возможности ';
    });
  }
  const brief=document.querySelector('#briefForm');
  if(brief){
    const fields=[...brief.querySelectorAll('label textarea')];
    const status=brief.querySelector('p');
    const copy=brief.querySelector('[readonly]');
    brief.oninput=()=>{status.textContent='';copy.hidden=true};
    brief.onsubmit=async e=>{
      e.preventDefault();
      const lines=fields.filter(t=>t.value.trim()).map(t=>t.parentNode.textContent+' — '+t.value.trim());
      if(!lines.length){
        status.textContent='Заполни хотя бы одно поле.';
        fields[0].focus();
        return;
      }
      copy.value=[document.querySelector('h1').textContent,...lines].join('\n');
      try{
        await navigator.clipboard.writeText(copy.value);
        status.textContent='Задание скопировано.';
      } catch {
        copy.hidden=false;
        copy.select();
        status.textContent='Скопируй выделенный текст вручную.';
      }
    };
  }
  function mark(){
    for(const a of drawer.querySelectorAll('a')){
      if(a.href===location.href) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    }
    const soon=document.querySelector('#soonTitle');
    if(!soon)return;
    const hash=location.hash.slice(1);
    const redirects={beats:'beats.html','sound-kits':'sound-kits.html',services:'./#directions',purchases:'demo.html#purchases',sales:'demo.html#sales',create:'demo.html#create',favorites:'demo.html#favorites'};
    if(Object.hasOwn(redirects,hash)){location.replace(redirects[hash]);return}
    const section=[...drawer.querySelectorAll('a')].find(a=>a.hash===location.hash && a.pathname===location.pathname);
    soon.textContent=section?.textContent||'Новый раздел';
    document.title=soon.textContent+' — SNDRoom';
    const messages={
      jobs:'Здесь можно будет разместить задачу для автора. Уже сейчас в категориях есть шаблоны заданий.',
      artists:'Здесь появятся портфолио исполнителей. Пока можно подготовить задание в нужной категории.',
      profile:'Профили авторов появятся позже. Сейчас ты можешь попробовать роль продавца в каталоге.',
      support:'Служба поддержки ещё не запущена. В тестовом каталоге деньги не списываются, а файлы хранятся в твоём браузере.',
      messages:'Личные сообщения появятся позже. Задание для автора можно скопировать на странице услуги.',
      settings:'Настройки аккаунта появятся вместе с профилями. Пока избранное и покупки доступны в этом браузере.'
    };
    if(Object.hasOwn(messages,hash))document.querySelector('#soonCopy').textContent=messages[hash];
  }
  window.addEventListener('hashchange',mark);
  mark();
})();
