const cards = [...document.querySelectorAll('.direction-card')];

function setExpanded(card, expanded) {
  card.classList.toggle('is-active', expanded);
  card.setAttribute('aria-expanded', String(expanded));
  const title = card.querySelector('h3').textContent.trim();
  card.setAttribute('aria-label', `${title} — ${expanded ? 'скрыть' : 'показать'} описание`);
}

for (const card of cards) {
  card.addEventListener('click', () => {
    const shouldExpand = !card.classList.contains('is-active');
    cards.forEach(item => setExpanded(item, false));
    setExpanded(card, shouldExpand);
  });
  card.addEventListener('keydown', event => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    card.click();
  });
}
