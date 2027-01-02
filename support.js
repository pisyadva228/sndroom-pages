(() => {
  const box=document.querySelector('#helpSearch');
  const entries=[...document.querySelectorAll('[data-faq]')];
  const count=document.querySelector('#helpCount'), empty=document.querySelector('#noHelp');
  const norm=s=>s.toLocaleLowerCase('ru').replace(/ё/g,'е').trim();
  const update=()=>{
    const tokens=norm(box.value).split(/\s+/).filter(Boolean);
    let shown=0;
    for(const entry of entries){
      const hay=norm(entry.textContent+' '+entry.dataset.keywords);
      const visible=tokens.every(x=>hay.includes(x));
      entry.hidden=!visible;
      if(visible)shown++;
    }
    empty.hidden=shown!==0;
    count.textContent='Найдено: '+shown;
  };
  const openLinkedAnswer=()=>{
    const entry=entries.find(item=>'#'+item.id===location.hash);
    if(!entry)return;
    if(entry.hidden){box.value='';update();}
    entry.open=true;
    requestAnimationFrame(()=>entry.scrollIntoView({block:'start'}));
  };
  box.addEventListener('input',update);update();
  window.addEventListener('hashchange',openLinkedAnswer);
  openLinkedAnswer();
})();
