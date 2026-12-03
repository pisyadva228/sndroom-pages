const trigger = document.getElementById('menuTrigger');
const drawer = document.getElementById('siteDrawer');
const closeButton = document.getElementById('drawerClose');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let closingTimer;

const section = location.pathname.includes('coming-soon') ? location.hash.slice(1) : null;
const currentPath = location.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
for (const link of drawer.querySelectorAll('a[href]')) {
  link.classList.remove('is-current');
  link.removeAttribute('aria-current');
  const linkUrl = new URL(link.href);
  const linkPath = linkUrl.pathname.replace(/\.html$/, '').replace(/\/$/, '') || '/';
  if (linkPath === currentPath && (currentPath !== '/coming-soon' || (section && linkUrl.hash === `#${section}`))) {
    link.classList.add('is-current');
    link.setAttribute('aria-current', 'page');
  }
}

function openMenu() {
  if (drawer.open) return;
  clearTimeout(closingTimer);
  drawer.classList.remove('is-closing');
  drawer.showModal();
  trigger.setAttribute('aria-expanded', 'true');
  trigger.setAttribute('aria-label', 'Закрыть меню');
  document.body.classList.add('drawer-open');
  closeButton.focus();
}

function closeMenu() {
  if (!drawer.open || drawer.classList.contains('is-closing')) return;
  if (reduceMotion.matches) {
    drawer.close();
    return;
  }
  drawer.classList.add('is-closing');
  closingTimer = setTimeout(() => drawer.close(), 300);
}

trigger.addEventListener('click', () => drawer.open ? closeMenu() : openMenu());
document.querySelectorAll('[data-open-menu]').forEach(button => button.addEventListener('click', openMenu));
closeButton.addEventListener('click', closeMenu);
drawer.addEventListener('cancel', (event) => { event.preventDefault(); closeMenu(); });
drawer.addEventListener('click', (event) => {
  if (event.target !== drawer) return;
  const bounds = drawer.getBoundingClientRect();
  if (event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) closeMenu();
});
drawer.addEventListener('close', () => {
  clearTimeout(closingTimer);
  drawer.classList.remove('is-closing');
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-label', 'Открыть меню');
  document.body.classList.remove('drawer-open');
  trigger.focus();
});
