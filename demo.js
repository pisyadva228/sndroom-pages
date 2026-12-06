const DB_NAME = 'sndroom-demo-v1';
const SELLER = 'demo-seller';
const BUYER = 'demo-buyer';
const tabs = ['catalog', 'create', 'purchases', 'sales'];
const money = new Intl.NumberFormat('ru-RU');
let db;
let role = sessionStorage.getItem('sndroom-demo-role') === 'seller' ? 'seller' : 'buyer';
let audioUrls = [];

const notice = document.getElementById('demoNotice');
const listingForm = document.getElementById('listingForm');

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const store = request.result;
      store.createObjectStore('listings', { keyPath: 'id' });
      store.createObjectStore('orders', { keyPath: 'id' });
      store.createObjectStore('files', { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
}

async function all(storeName) {
  return requestResult(db.transaction(storeName, 'readonly').objectStore(storeName).getAll());
}

async function one(storeName, id) {
  return requestResult(db.transaction(storeName, 'readonly').objectStore(storeName).get(id));
}

async function save(storeName, value) {
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).put(value);
  await transactionDone(tx);
}

function makeSampleWav() {
  const sampleRate = 11025;
  const length = sampleRate * 6;
  const buffer = new ArrayBuffer(44 + length * 2);
  const view = new DataView(buffer);
  const write = (offset, text) => [...text].forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)));
  write(0, 'RIFF'); view.setUint32(4, 36 + length * 2, true); write(8, 'WAVE'); write(12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true); view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); write(36, 'data'); view.setUint32(40, length * 2, true);
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const beat = t % .5;
    const kick = Math.sin(2 * Math.PI * (67 - beat * 42) * beat) * Math.exp(-beat * 18) * .55;
    const snareBeat = (t + .25) % .5;
    const snare = (Math.sin(i * 83.3) * Math.sin(i * 22.7)) * Math.exp(-snareBeat * 28) * .16;
    const bass = Math.sin(2 * Math.PI * 110 * t) * .16;
    const sample = Math.max(-1, Math.min(1, kick + snare + bass));
    view.setInt16(44 + i * 2, sample * 32767, true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

async function seedSample() {
  if (await one('listings', 'sample-beat')) return;
  const tx = db.transaction(['listings', 'files'], 'readwrite');
  const wav = makeSampleWav();
  tx.objectStore('files').put({ id: 'sample-preview', name: 'night-pulse-demo.wav', blob: wav });
  tx.objectStore('files').put({ id: 'sample-delivery', name: 'night-pulse-demo.wav', blob: wav });
  tx.objectStore('listings').put({ id: 'sample-beat', sellerId: SELLER, title: 'Night Pulse', price: 1500, genre: 'Хип-хоп', description: 'Пробный бит для проверки покупки. Синтезирован прямо в браузере.', previewId: 'sample-preview', deliveryId: 'sample-delivery', createdAt: new Date().toISOString() });
  await transactionDone(tx);
}

function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}

function currentTab() {
  const hash = location.hash.slice(1);
  return tabs.includes(hash) ? hash : 'catalog';
}

function showNotice(message) {
  notice.textContent = message;
}

function clearAudioUrls() {
  audioUrls.forEach(URL.revokeObjectURL);
  audioUrls = [];
}

function emptyMessage(parent, message) {
  parent.replaceChildren(element('p', 'demo-empty', message));
}

async function renderCatalog() {
  const target = document.getElementById('demoListings');
  const listings = (await all('listings')).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const orders = await all('orders');
  target.replaceChildren();
  clearAudioUrls();
  if (!listings.length) return emptyMessage(target, 'Объявлений пока нет. Переключись на продавца и добавь первый бит.');
  for (const listing of listings) {
    const card = element('article', 'demo-card');
    card.append(element('span', 'demo-meta', listing.genre), element('h3', '', listing.title), element('p', '', listing.description || 'Авторский бит на SNDRoom.'));
    const file = await one('files', listing.previewId);
    if (file?.blob) {
      const audio = element('audio');
      audio.controls = true;
      audio.preload = 'none';
      audio.src = URL.createObjectURL(file.blob);
      audioUrls.push(audio.src);
      card.append(audio);
    }
    card.append(element('span', 'demo-price', `${money.format(listing.price)} ₽`));
    if (role === 'buyer') {
      const purchased = orders.some(order => order.buyerId === BUYER && order.listingId === listing.id);
      const button = element('button', 'button button-primary', purchased ? 'Уже куплено' : 'Купить — тест');
      button.type = 'button';
      button.disabled = purchased;
      if (!purchased) button.addEventListener('click', () => buy(listing));
      card.append(button);
    } else card.append(element('p', 'demo-meta', 'Виден покупателям'));
    target.append(card);
  }
}

async function buy(listing) {
  const existing = (await all('orders')).some(order => order.buyerId === BUYER && order.listingId === listing.id);
  if (existing) return showNotice('Этот бит уже есть в твоих тестовых покупках.');
  const order = { id: crypto.randomUUID(), listingId: listing.id, sellerId: listing.sellerId, buyerId: BUYER, title: listing.title, price: listing.price, deliveryId: listing.deliveryId, status: 'test-paid', createdAt: new Date().toISOString() };
  await save('orders', order);
  location.hash = 'purchases';
  await render();
  showNotice(`Тестовая покупка «${listing.title}» готова. Деньги не списывались.`);
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function licenseText(order) {
  return `SNDRoom — ДЕМО-ДОКУМЕНТ\nЭто пример экрана выдачи лицензии, не юридический договор.\n\nБит: ${order.title}\nЦена в тесте: ${money.format(order.price)} ₽\nТестовый заказ: ${order.id}\nДата: ${new Date(order.createdAt).toLocaleString('ru-RU')}\n\nУсловия реальной лицензии будут утверждены перед запуском продаж.`;
}

async function renderOrders(sellerView) {
  const target = document.getElementById(sellerView ? 'demoSellerOrders' : 'demoOrders');
  const orders = (await all('orders')).filter(order => sellerView ? order.sellerId === SELLER : order.buyerId === BUYER).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  target.replaceChildren();
  if (!orders.length) return emptyMessage(target, sellerView ? 'Продаж пока нет. Переключись на покупателя и проверь покупку.' : 'Покупок пока нет. Открой каталог и купи бит в тестовом режиме.');
  for (const order of orders) {
    const card = element('article', 'demo-card');
    card.append(element('span', 'demo-meta', sellerView ? 'Тестовая продажа' : 'Тестовая покупка'), element('h3', '', order.title), element('p', '', new Date(order.createdAt).toLocaleString('ru-RU')), element('span', 'demo-price', `${money.format(order.price)} ₽`));
    if (!sellerView) {
      const actions = element('div', 'demo-file-actions');
      const fileButton = element('button', '', 'Скачать бит');
      fileButton.type = 'button';
      fileButton.addEventListener('click', async () => {
        const file = await one('files', order.deliveryId);
        if (file?.blob) download(file.blob, file.name);
        else showNotice('Файл не найден в браузере. Попробуй создать новое объявление.');
      });
      const licenseButton = element('button', '', 'Пример лицензии');
      licenseButton.type = 'button';
      licenseButton.addEventListener('click', () => download(new Blob([licenseText(order)], { type: 'text/plain;charset=utf-8' }), `sndroom-demo-license-${order.id.slice(0,8)}.txt`));
      actions.append(fileButton, licenseButton);
      card.append(actions);
    }
    target.append(card);
  }
}

async function render() {
  const tab = currentTab();
  if (tab === 'create' || tab === 'sales') role = 'seller';
  if (tab === 'purchases') role = 'buyer';
  sessionStorage.setItem('sndroom-demo-role', role);
  document.querySelectorAll('[data-role]').forEach(button => { button.classList.toggle('is-active', button.dataset.role === role); button.setAttribute('aria-pressed', String(button.dataset.role === role)); });
  document.querySelectorAll('[data-tab]').forEach(link => { link.classList.toggle('is-current', link.dataset.tab === tab); if (link.dataset.tab === tab) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current'); });
  for (const name of tabs) document.getElementById(`demo${name[0].toUpperCase()}${name.slice(1)}`).hidden = name !== tab;
  if (tab === 'catalog') await renderCatalog();
  if (tab === 'purchases') await renderOrders(false);
  if (tab === 'sales') await renderOrders(true);
}

document.querySelectorAll('[data-role]').forEach(button => button.addEventListener('click', () => {
  role = button.dataset.role;
  sessionStorage.setItem('sndroom-demo-role', role);
  if ((role === 'buyer' && ['create', 'sales'].includes(currentTab())) || (role === 'seller' && currentTab() === 'purchases')) location.hash = 'catalog';
  else render();
}));

listingForm.addEventListener('submit', async event => {
  event.preventDefault();
  const data = new FormData(listingForm);
  const preview = data.get('preview');
  const delivery = data.get('delivery');
  const title = String(data.get('title') || '').trim();
  const price = Number(data.get('price'));
  if (!title || !Number.isInteger(price) || price < 1 || price > 1000000) return showNotice('Проверь название и цену.');
  if (!(preview instanceof File) || !(delivery instanceof File) || !preview.size || !delivery.size) return showNotice('Добавь превью и файл для покупателя.');
  if (!preview.type.startsWith('audio/')) return showNotice('Превью должно быть аудиофайлом.');
  if (preview.size > 20 * 1024 * 1024 || delivery.size > 80 * 1024 * 1024) return showNotice('Файлы слишком большие для теста: превью до 20 МБ, файл до 80 МБ.');
  const id = crypto.randomUUID();
  try {
    const tx = db.transaction(['listings', 'files'], 'readwrite');
    tx.objectStore('files').put({ id: `${id}-preview`, name: preview.name, blob: preview });
    tx.objectStore('files').put({ id: `${id}-delivery`, name: delivery.name, blob: delivery });
    tx.objectStore('listings').put({ id, sellerId: SELLER, title, price, genre: String(data.get('genre')), description: String(data.get('description') || '').trim(), previewId: `${id}-preview`, deliveryId: `${id}-delivery`, createdAt: new Date().toISOString() });
    await transactionDone(tx);
    listingForm.reset();
    location.hash = 'catalog';
    await render();
    showNotice(`Объявление «${title}» опубликовано в тестовом каталоге.`);
  } catch (error) { showNotice('Браузер не смог сохранить файлы. Попробуй файлы меньшего размера.'); }
});

window.addEventListener('hashchange', () => { showNotice(''); render(); });

(async () => {
  try { db = await openDb(); await seedSample(); await render(); }
  catch (error) { showNotice('Не удалось открыть хранилище браузера. Разреши хранение данных для этого сайта и обнови страницу.'); }
})();
