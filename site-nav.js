const navMount = document.getElementById('siteNavMount');

if (navMount) {
  navMount.outerHTML = `
    <header class="site-header">
      <div class="container header-inner">
        <button class="menu-trigger" id="menuTrigger" type="button" aria-haspopup="dialog" aria-controls="siteDrawer" aria-expanded="false" aria-label="Открыть меню">
          <span class="menu-glyph" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
          <span class="menu-trigger-text">Меню</span>
        </button>
        <a class="brand" href="./" aria-label="SNDRoom — на главную"><img src="./assets/sndroom-logo-dark.svg" alt="SNDRoom" width="172" height="42" /></a>
        <span class="header-context">Музыкальный маркетплейс</span>
      </div>
    </header>
    <dialog class="site-drawer" id="siteDrawer" aria-labelledby="drawerTitle">
      <div class="drawer-shell">
        <div class="drawer-top">
          <div><p class="drawer-overline">Твоё пространство для музыки</p><h2 id="drawerTitle">Куда<br /><span>дальше?</span></h2></div>
          <button class="drawer-close" id="drawerClose" type="button" aria-label="Закрыть меню"><span aria-hidden="true">×</span></button>
        </div>
        <div class="drawer-scroll">
          <nav aria-label="Меню SNDRoom">
            <div class="drawer-group">
              <p class="drawer-group-title">Навигация</p>
              <a class="drawer-link" href="./">Главная</a>
              <a class="drawer-link" href="./demo.html#catalog">Тестовый маркетплейс</a>
              <a class="drawer-link" href="./coming-soon.html#jobs">Биржа заказов</a>
              <a class="drawer-link" href="./coming-soon.html#artists">Исполнители</a>
            </div>
            <div class="drawer-group">
              <p class="drawer-group-title">Категории</p>
              <a class="drawer-link drawer-category" href="./beats.html"><span>Биты</span><small>Найди основу для своего трека</small></a>
              <a class="drawer-link drawer-category" href="./sound-kits.html"><span>Саунд-киты</span><small>Сэмплы и звуки для продюсера</small></a>
              <a class="drawer-link drawer-category" href="./mix-master.html"><span>Сведение и мастеринг</span><small>Доведи материал до релизного звучания</small></a>
              <a class="drawer-link drawer-category" href="./custom-beats.html"><span>Биты на заказ</span><small>Инструментал под твою идею</small></a>
              <a class="drawer-link drawer-category" href="./covers.html"><span>Обложки</span><small>Визуальный образ релиза</small></a>
              <a class="drawer-link drawer-category" href="./visualizers.html"><span>Визуалайзеры и сниппеты</span><small>Музыка в движении</small></a>
              <a class="drawer-link drawer-category" href="./vocals-features.html"><span>Вокал и фиты</span><small>Найди голос и партнёра для трека</small></a>
            </div>
            <div class="drawer-group">
              <p class="drawer-group-title">Личное</p>
              <a class="drawer-link" href="./coming-soon.html#profile">Мой профиль</a>
              <a class="drawer-link" href="./coming-soon.html#favorites">Избранное</a>
              <a class="drawer-link" href="./coming-soon.html#messages">Сообщения</a>
              <a class="drawer-link" href="./demo.html#purchases">Мои покупки</a>
              <a class="drawer-link" href="./demo.html#sales">Мои продажи</a>
              <a class="drawer-link drawer-subscription" href="./subscription.html"><span class="drawer-subscription-mark" aria-hidden="true">✦</span><span>Подписка</span><span class="drawer-subscription-arrow" aria-hidden="true">↗</span></a>
            </div>
          </nav>
          <a class="drawer-create" href="./demo.html#create">Создать объявление <span aria-hidden="true">+</span></a>
          <p class="drawer-hint">Каталог и объявления доступны в тесте. Данные сохраняются только в твоём браузере.</p>
        </div>
        <div class="drawer-bottom"><a href="./coming-soon.html#settings">Настройки</a><a href="./coming-soon.html#support">Поддержка</a></div>
      </div>
    </dialog>`;
}
