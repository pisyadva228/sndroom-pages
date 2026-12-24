const soundLevel=(()=>{
  const key='sndroom-volume', listeners=new Set();
  let level=1;
  try{const saved=localStorage.getItem(key);if(saved!==null)level=+saved}catch{}
  const dialog=document.createElement('dialog');
  dialog.className='level-dialog';
  dialog.setAttribute('aria-label','Громкость');
  dialog.innerHTML='<label>Громкость <output></output><input type="range" min="0" max="100" step="1" aria-label="Громкость"></label><button type="button" class="btn light">Готово</button>';
  document.body.append(dialog);
  const bar=dialog.querySelector('input');
  dialog.querySelector('button').onclick=()=>dialog.close();
  function set(n){
    level=Number.isFinite(n)?Math.min(1,Math.max(0,n)):1;
    bar.value=Math.round(level*100);
    dialog.querySelector('output').value=bar.value+'%';
    for(const fn of listeners)fn(level);
    document.querySelectorAll('.level-button').forEach(mark);
  }
  function mark(b){
    b.title='Громкость '+Math.round(level*100)+'%';
    b.setAttribute('aria-label',b.title);
    b.classList.toggle('muted-level',!level);
  }
  function button(){
    const b=document.createElement('button');
    b.type='button';b.className='level-button';
    b.innerHTML='<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3z"/><path d="M16 9q3 3 0 6m3-9q6 6 0 12"/><path d="m16 9 6 6m0-6-6 6"/></svg>';
    mark(b);b.onclick=()=>{dialog.showModal();bar.focus()};
    return b;
  }
  bar.oninput=()=>{set(+bar.value/100);try{localStorage.setItem(key,String(level))}catch{}};
  window.addEventListener('storage',e=>{if(e.key===key)set(e.newValue===null?1:+e.newValue)});
  set(level);
  function listen(fn){listeners.add(fn);fn(level);return ()=>listeners.delete(fn)}
  function media(audio){
    let factor=1,ctx,gain;
    // iOS can ignore HTMLMediaElement.volume. Route through a gain node there.
    audio.volume=.5;
    const needsGain=audio.volume!==.5;
    if(needsGain)audio.crossOrigin='anonymous';
    function apply(){
      if(gain)gain.gain.value=level*factor;
      else audio.volume=level*factor;
    }
    listen(apply);
    return {
      start(){
        if(needsGain&&!ctx){
          ctx=new AudioContext();gain=ctx.createGain();
          ctx.createMediaElementSource(audio).connect(gain).connect(ctx.destination);apply();
        }
        if(ctx?.state==='suspended')ctx.resume();
      },
      fade(n){factor=n;apply()}
    };
  }
  return {button,listen,media};
})();
