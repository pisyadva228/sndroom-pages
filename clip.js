// Only a freshly encoded PCM excerpt is eligible for the public bucket.
const clipEditor = (() => {
  const form=document.querySelector('#listingForm');
  const price=form.elements.price, slider=document.querySelector('#priceRange');
  // Reserve nearly half the track for prices up to 10,000 ₽.
  const stops=[1];
  for(let n=100;n<=Number(price.max);n+=n<10000?100:n<30000?500:1000)stops.push(n);
  slider.max=stops.length-1;
  const adjust=form.querySelectorAll('[data-adjust]');
  const clamp=n=>Math.min(Number(price.max),Math.max(Number(price.min),n));
  const syncPrice=()=>{
    const amount=clamp(price.valueAsNumber||1);
    const i=stops.findIndex(n=>n>=amount);
    slider.value=i>0 && amount-stops[i-1]<stops[i]-amount?i-1:i;
    slider.setAttribute('aria-valuetext',amount.toLocaleString('ru-RU')+' ₽');
    for(const button of adjust)button.disabled=Number(button.dataset.adjust)<0?amount===1:amount===Number(price.max);
  };
  function setPrice(amount){
    price.value=clamp(amount);
    price.dispatchEvent(new Event('input',{bubbles:true}));
  }
  slider.oninput=()=>setPrice(stops[slider.valueAsNumber]);
  for(const button of adjust)button.onclick=()=>setPrice((price.valueAsNumber||0)+Number(button.dataset.adjust));
  price.oninput=syncPrice;
  syncPrice();

  const el=id=>document.getElementById(id);
  const dialog=el('clipDialog'), wave=el('clipWave'), bar=el('clipStart');
  const original=form.elements.delivery, alternate=el('zipAudio'), edit=el('editClip');
  const play=el('clipPlay'), confirm=el('clipConfirm'), message=el('clipMessage');
  const rate=44100;
  let revision=0, audio, confirmed, context, source, drag, animation, savedStart=0;
  const length=()=>Math.min(audio.length,30*rate);
  const start=()=>Number(bar.value);
  const clock=frames=>{
    const t=Math.round(frames*10/rate);
    return Math.floor(t/600)+':'+String(Math.floor(t/10)%60).padStart(2,'0')+'.'+t%10;
  };
  function stop(){
    cancelAnimationFrame(animation);
    if(source){source.onended=null;source.stop();source.disconnect();source=null}
    play.textContent='Прослушать';
    el('clipCursor').hidden=true;
  }
  function position(){
    const left=start()/audio.length*100;
    el('clipWindow').style.left=left+'%';
    el('clipWindow').style.width=length()/audio.length*100+'%';
    el('clipTime').textContent=clock(start())+' – '+clock(start()+length());
    bar.setAttribute('aria-valuetext',el('clipTime').textContent);
  }
  function draw(){
    const canvas=el('clipPeaks'), ctx=canvas.getContext('2d');
    const data=Array.from({length:Math.min(audio.numberOfChannels,2)},(_,i)=>audio.getChannelData(i));
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='#dedee7';
    const scale=audio.length/canvas.width;
    for(let x=0;x<canvas.width;x+=4){
      let peak=0;
      const end=Math.min(audio.length,Math.floor((x+4)*scale));
      for(let j=Math.floor(x*scale);j<end;j++){
        peak=Math.max(peak,Math.abs(data[0][j]),data[1]?Math.abs(data[1][j]):0);
      }
      const h=Math.max(2,peak*canvas.height);
      ctx.fillRect(x,(canvas.height-h)/2,2,h);
    }
    bar.max=audio.length-length();
    bar.step=1;
    bar.value=savedStart;
    bar.disabled=audio.length===length();
    el('clipHint').textContent=bar.disabled?'В превью войдёт вся запись.':'Перетащи выделение или выбери начало ползунком.';
    el('clipTotal').textContent=clock(audio.length);
    position();
  }
  const pointer=e=>{
    const rect=wave.getBoundingClientRect();
    return (e.clientX-rect.left)/rect.width*audio.length;
  };
  function move(e){
    if(drag?.id!==e.pointerId)return;
    stop();
    bar.value=Math.round(pointer(e)-drag.offset);
    position();
  }
  wave.onpointerdown=e=>{
    if(!audio||bar.disabled||!e.isPrimary)return;
    wave.setPointerCapture(e.pointerId);
    const offset=pointer(e)-start();
    drag={id:e.pointerId,offset:offset>=0&&offset<=length()?offset:length()/2};
    move(e);
  };
  wave.onpointermove=move;
  wave.onlostpointercapture=()=>{drag=null};
  bar.oninput=()=>{stop();position()};
  bar.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();
    bar.value=start()+(e.key==='ArrowRight'||e.key==='ArrowUp'?1:-1)*rate*(e.shiftKey?1:0.1);
    bar.oninput();
  };
  play.onclick=async()=>{
    if(source)return stop();
    try{
      context??=new AudioContext();
      const ticket=revision;
      await context.resume();
      if(ticket!==revision||!dialog.open||!audio||source)return;
      source=context.createBufferSource();
      source.buffer=audio;
      source.connect(context.destination);
      source.onended=stop;
      const time=context.currentTime;
      source.start(time,start()/rate,length()/rate);
      play.textContent='Пауза';
      const cursor=el('clipCursor');
      cursor.hidden=false;
      function tick(){
        cursor.style.left=(start()+Math.min(length(),(context.currentTime-time)*rate))/audio.length*100+'%';
        animation=requestAnimationFrame(tick);
      }
      tick();
    }catch{stop();el('clipHint').textContent='Не удалось включить звук. Повтори попытку.'}
  };
  function encode(){
    const n=length(), channels=Math.min(2,audio.numberOfChannels);
    const data=Array.from({length:channels},(_,i)=>audio.getChannelData(i));
    const bytes=n*channels*2;
    const out=new DataView(new ArrayBuffer(44+bytes));
    const write=(offset,s)=>[...s].forEach((ch,i)=>out.setUint8(offset+i,ch.charCodeAt(0)));
    const u32=(i,v)=>out.setUint32(i,v,true),u16=(i,v)=>out.setUint16(i,v,true);
    write(0,'RIFF');u32(4,bytes+36);write(8,'WAVEfmt ');u32(16,16);
    u16(20,1);u16(22,channels);u32(24,rate);u32(28,rate*channels*2);
    u16(32,channels*2);u16(34,16);write(36,'data');u32(40,bytes);
    let at=44;
    for(let i=start(),end=i+n;i<end;i++){
      for(let c=0;c<channels;c++){
        const v=Math.max(-1,Math.min(1,data[c][i]));
        out.setInt16(at,Math.round(v*(v<0?32768:32767)),true);
        at+=2;
      }
    }
    return new File([out.buffer],'preview.wav',{type:'audio/wav'});
  }
  confirm.onclick=()=>{
    stop();
    confirmed=encode();
    savedStart=start();
    message.textContent='Превью готово · '+el('clipTime').textContent;
    dialog.close();
  };
  el('clipCancel').onclick=()=>dialog.close();
  dialog.onclose=()=>{
    stop();revision++;audio=null;
    if(!confirmed)message.textContent='Для сохранения выбери фрагмент.';
    if(context){context.close().catch(()=>{});context=null}
  };
  async function open(){
    const input=alternate.required?alternate:original;
    const file=input.files[0];
    if(!file)return;
    const ticket=++revision;
    music.stop();
    dialog.showModal();
    el('clipBody').hidden=true;
    el('clipHint').textContent='Строим звуковую дорожку…';
    play.disabled=confirm.disabled=true;
    try{
      if(file.size>80*1024*1024||!/\.(mp3|wav|m4a|ogg|flac)$/i.test(file.name))throw Error();
      const decoder=new OfflineAudioContext(2,1,rate);
      const decoded=await decoder.decodeAudioData(await file.arrayBuffer());
      if(ticket!==revision||!dialog.open)return;
      audio=decoded;
      el('clipBody').hidden=false;
      draw();
      play.disabled=confirm.disabled=false;
    } catch {
      if(ticket===revision)el('clipHint').textContent='Не удалось прочитать аудио. Выбери поддерживаемый файл до 80 МБ, например MP3 или WAV.';
    }
  }
  function clear(){
    revision++;confirmed=null;savedStart=0;audio=null;stop();
    message.textContent='';edit.hidden=true;
  }
  original.onchange=()=>{
    clear();
    alternate.value='';
    alternate.required=/\.zip$/i.test(original.files[0]?.name||'');
    el('zipSource').hidden=!alternate.required;
    if(!alternate.required&&original.files.length){edit.hidden=false;open()}
  };
  alternate.onchange=()=>{clear();edit.hidden=!alternate.files.length;if(!edit.hidden)open()};
  edit.onclick=open;
  form.addEventListener('reset',()=>{
    clear();alternate.required=false;el('zipSource').hidden=true;queueMicrotask(syncPrice);
  });
  return {file:()=>confirmed};
})();