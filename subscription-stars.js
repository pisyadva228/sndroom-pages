const starPlans = [
  { selector: '.subscription-free', count: 18, seed: 11, min: 1.5, range: 1.5, minShine: 0.68 },
  { selector: '.subscription-pro', count: 42, seed: 29, min: 1.6, range: 2.1, minShine: 0.72 },
  { selector: '.subscription-max', count: 72, seed: 47, min: 1.3, range: 2.8, minShine: 0.45 }
];

function randomFrom(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

for (const plan of starPlans) {
  const card = document.querySelector(plan.selector);
  if (!card) continue;
  const random = randomFrom(plan.seed);
  const sky = document.createElement('span');
  sky.className = 'subscription-stars';
  sky.setAttribute('aria-hidden', 'true');
  const stars = document.createDocumentFragment();
  for (let index = 0; index < plan.count; index++) {
    const star = document.createElement('i');
    star.className = 'subscription-star';
    star.style.setProperty('--x', `${4 + random() * 92}%`);
    star.style.setProperty('--y', `${5 + random() * 90}%`);
    star.style.setProperty('--size', `${(plan.min + random() * plan.range).toFixed(1)}px`);
    star.style.setProperty('--shine', (plan.minShine + random() * (1 - plan.minShine)).toFixed(2));
    star.style.setProperty('--delay', `${(-random() * 4).toFixed(2)}s`);
    stars.append(star);
  }
  sky.append(stars);
  card.prepend(sky);
}
