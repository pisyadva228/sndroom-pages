function bindPrice(form){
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

  return syncPrice;
}
