/* Un unico menu anche sulle pagine del catalogo, che non caricano app.js. */
(function(){
  'use strict';
  const trigger = document.querySelector('[data-menu-open]');
  if (!trigger) return;
  const headerBar = document.getElementById('topbar');
  const topbar = headerBar || document.createElement('div');
  topbar.id = 'topbar';
  const menu = document.createElement('dialog');
  menu.className = 'site-menu';
  menu.id = 'siteMenu';
  menu.autofocus = true;
  menu.setAttribute('data-lenis-prevent', '');
  menu.innerHTML = `
  <button type="button" class="site-menu-close" aria-label="Chiudi menu" data-menu-aria="nav_close_menu">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><path d="M3 3l18 18M21 3L3 21"/></svg>
    <span data-label="common_close">Chiudi</span>
  </button>
  <div class="site-menu-links" role="navigation" aria-label="Navigazione principale" data-menu-aria="nav_menu">
    <a class="site-menu-home" href="index.html" data-label="nav_home">Home</a>
    <div class="site-menu-primary">
      <a href="collezione.html" data-label="nav_coll">Collezione</a>
      <a href="#sell" data-label="nav_sell">Vendi con noi</a>
      <a href="chi-siamo.html" data-label="nav_about">Chi siamo</a>
    </div>
    <div class="site-menu-secondary">
      <a href="tracking.html" data-label="nav_track_order">Segui l’ordine</a>
      <a href="faq.html" data-label="nav_faq">FAQ</a>
      <a href="contatti.html" data-label="nav_contact">Contatti</a>
      <a href="account.html" data-label="nav_account">Account</a>
    </div>
  </div>
  <div class="site-menu-foot">
    <a href="https://instagram.com/bluelle._" target="_blank" rel="noopener">Instagram</a>
  </div>
`;
  topbar.insertAdjacentHTML("afterbegin", `
  <button class="picker-btn" id="currBtn" type="button" onclick="togglePicker('curr')" aria-controls="pickerPanel" aria-expanded="false" aria-label="Scegli valuta"><span id="currBtnLabel">€ EUR</span><svg class="pick-chev" width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg></button>
  <span class="tb-sep">/</span>
  <button class="picker-btn" id="langBtn" type="button" onclick="togglePicker('lang')" aria-controls="pickerPanel" aria-expanded="false" aria-label="Scegli lingua"><span id="langBtnLabel">IT</span><svg class="pick-chev" width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 9l6 6 6-6"/></svg></button>
  <div class="picker-panel" id="pickerPanel" hidden>
    <label class="pick-search"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="pickerSearch" type="search" autocomplete="off" placeholder="Cerca…" oninput="filterPicker()"></label>
    <div class="pick-list" id="pickerList"></div>
  </div>
  `);
  document.body.append(menu);
  const foot = menu.querySelector('.site-menu-foot');
  const panel = topbar.querySelector('#pickerPanel');
  const language = topbar.querySelector('#langBtn');
  const currency = topbar.querySelector('#currBtn');
  const nav = document.getElementById('nav');
  const preview = trigger.hasAttribute('data-preview');
  const page = location.pathname.split('/').pop() || 'index.html';
  const home = !preview && page === 'index.html';

  if (!headerBar) foot.append(topbar);
  trigger.setAttribute('aria-controls', menu.id);
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-expanded', 'false');
  menu.querySelectorAll('.site-menu-links a').forEach(link => {
    const path = link.getAttribute('href');
    if (path === '#sell') {
      if (!home) link.href = (preview ? '../' : '') + 'index.html#sell';
    } else if (preview) {
      link.href = path === 'collezione.html' ? 'index.html' : '../' + path;
    }
    if (!preview && path === page) link.setAttribute('aria-current', 'page');
  });

  // Lessico del solo menu, disponibile prima dei dizionari completi del sito.
  const keys = ["nav_menu","nav_open_menu","nav_close_menu","common_close","nav_home","nav_coll","nav_sell","nav_about","nav_track_order","nav_faq","nav_contact","nav_account","picker_currency_aria","picker_language_aria","picker_currency_search","picker_language_search","picker_empty"];
  const labels = {
    it: ["Menu","Apri menu","Chiudi menu","Chiudi","Home","Collezione","Vendi con noi","Chi siamo","Segui l’ordine","FAQ","Contatti","Account","Scegli valuta","Scegli lingua","Cerca valuta…","Cerca lingua…","Nessun risultato"],
    en: ["Menu","Open menu","Close menu","Close","Home","Collection","Sell with us","About us","Track your order","FAQ","Contact","Account","Choose currency","Choose language","Search currencies…","Search languages…","No results"],
    fr: ["Menu","Ouvrir le menu","Fermer le menu","Fermer","Accueil","Collection","Vendre avec nous","À propos","Suivre ma commande","FAQ","Contact","Compte","Choisir la devise","Choisir la langue","Rechercher une devise…","Rechercher une langue…","Aucun résultat"],
    es: ["Menú","Abrir menú","Cerrar menú","Cerrar","Inicio","Colección","Vende con nosotros","Quiénes somos","Seguir mi pedido","Preguntas","Contacto","Cuenta","Elegir moneda","Elegir idioma","Buscar monedas…","Buscar idiomas…","Sin resultados"],
    de: ["Menü","Menü öffnen","Menü schließen","Schließen","Startseite","Kollektion","Mit uns verkaufen","Über uns","Bestellung verfolgen","FAQ","Kontakt","Konto","Währung auswählen","Sprache auswählen","Währungen durchsuchen…","Sprachen durchsuchen…","Keine Ergebnisse"],
    pt: ["Menu","Abrir menu","Fechar menu","Fechar","Início","Coleção","Venda connosco","Sobre nós","Acompanhar a encomenda","Perguntas frequentes","Contacto","Conta","Escolher moeda","Escolher idioma","Pesquisar moedas…","Pesquisar idiomas…","Sem resultados"],
    nl: ["Menu","Menu openen","Menu sluiten","Sluiten","Home","Collectie","Verkoop via ons","Over ons","Volg je bestelling","Veelgestelde vragen","Contact","Account","Valuta kiezen","Taal kiezen","Valuta zoeken…","Talen zoeken…","Geen resultaten"],
    pl: ["Menu","Otwórz menu","Zamknij menu","Zamknij","Strona główna","Kolekcja","Sprzedaj z nami","O nas","Śledź zamówienie","Najczęściej zadawane pytania","Kontakt","Konto","Wybierz walutę","Wybierz język","Szukaj walut…","Szukaj języków…","Brak wyników"],
    ro: ["Meniu","Deschide meniul","Închide meniul","Închide","Acasă","Colecție","Vinde cu noi","Despre noi","Urmărește comanda","Întrebări frecvente","Contact","Cont","Alege moneda","Alege limba","Caută monede…","Caută limbi…","Niciun rezultat"],
    sv: ["Meny","Öppna menyn","Stäng menyn","Stäng","Startsida","Kollektion","Sälj med oss","Om oss","Spåra din beställning","Vanliga frågor","Kontakt","Konto","Välj valuta","Välj språk","Sök valutor…","Sök språk…","Inga resultat"],
    no: ["Meny","Åpne menyen","Lukk menyen","Lukk","Forside","Kolleksjon","Selg med oss","Om oss","Spor bestillingen din","Ofte stilte spørsmål","Kontakt","Konto","Velg valuta","Velg språk","Søk etter valuta…","Søk etter språk…","Ingen resultater"],
    da: ["Menu","Åbn menu","Luk menu","Luk","Forside","Kollektion","Sælg med os","Om os","Spor din ordre","Ofte stillede spørgsmål","Kontakt","Konto","Vælg valuta","Vælg sprog","Søg efter valutaer…","Søg efter sprog…","Ingen resultater"],
    el: ["Μενού","Άνοιγμα μενού","Κλείσιμο μενού","Κλείσιμο","Αρχική","Συλλογή","Πουλήστε μαζί μας","Σχετικά με εμάς","Παρακολούθηση παραγγελίας","Συχνές ερωτήσεις","Επικοινωνία","Λογαριασμός","Επιλογή νομίσματος","Επιλογή γλώσσας","Αναζήτηση νομισμάτων…","Αναζήτηση γλωσσών…","Δεν βρέθηκαν αποτελέσματα"],
    tr: ["Menü","Menüyü aç","Menüyü kapat","Kapat","Ana sayfa","Koleksiyon","Bizimle sat","Hakkımızda","Siparişinizi takip edin","SSS","İletişim","Hesap","Para birimi seç","Dil seç","Para birimi ara…","Dil ara…","Sonuç bulunamadı"],
    ar: ["القائمة","فتح القائمة","إغلاق القائمة","إغلاق","الرئيسية","المجموعة","بِع معنا","من نحن","تتبّع طلبك","الأسئلة الشائعة","تواصل معنا","الحساب","اختيار العملة","اختيار اللغة","البحث عن العملات…","البحث عن اللغات…","لا توجد نتائج"],
    zh: ["菜单","打开菜单","关闭菜单","关闭","首页","精选系列","与我们一起出售","关于我们","追踪订单","常见问题","联系我们","账户","选择货币","选择语言","搜索货币…","搜索语言…","未找到结果"],
    ja: ["メニュー","メニューを開く","メニューを閉じる","閉じる","ホーム","コレクション","出品する","私たちについて","注文を追跡する","よくあるご質問","お問い合わせ","アカウント","通貨を選択","言語を選択","通貨を検索…","言語を検索…","該当する結果はありません"],
    ko: ["메뉴","메뉴 열기","메뉴 닫기","닫기","홈","컬렉션","판매하기","브랜드 소개","주문 조회","자주 묻는 질문","문의하기","계정","통화 선택","언어 선택","통화 검색…","언어 검색…","검색 결과가 없습니다"],
    ru: ["Меню","Открыть меню","Закрыть меню","Закрыть","Главная","Коллекция","Продавайте с нами","О нас","Отследить заказ","Частые вопросы","Контакты","Аккаунт","Выбрать валюту","Выбрать язык","Поиск валют…","Поиск языков…","Ничего не найдено"]
  };
  const lang = () => window.BL_PREFS?.language() || 'it';
  function text(key) {
    return (labels[lang()] || labels.it)[keys.indexOf(key)] || key;
  }
  window.BL_MENU_TEXT = text;

  function translate(){
    menu.lang = lang();
    menu.dir = menu.lang === 'ar' ? 'rtl' : 'ltr';
    menu.setAttribute('aria-label', text('nav_menu'));
    trigger.setAttribute('aria-label', text('nav_open_menu'));
    trigger.querySelector('.burger-label, .mn-t').textContent = text('nav_menu');
    language.dataset.lang = menu.lang;
    language.setAttribute('aria-label', text('picker_language_aria'));
    currency.setAttribute('aria-label', text('picker_currency_aria'));
    menu.querySelectorAll('[data-label]').forEach(el => { el.textContent = text(el.dataset.label); });
    menu.querySelectorAll('[data-menu-aria]').forEach(el => { el.setAttribute('aria-label', text(el.dataset.menuAria)); });
  }
  function refresh(){
    window.BL_PREFS?.sync();
    translate();
  }
  function reset(){
    window.closePicker?.();
    if (headerBar && menu.contains(topbar)) nav.before(topbar);
    trigger.setAttribute('aria-expanded', 'false');
  }
  trigger.addEventListener('click', () => {
    if (menu.open) return;
    window.closePicker?.();
    // Il dialog modale rende inerti i controlli esterni: sposta i selettori al suo interno.
    if (headerBar) foot.append(topbar);
    menu.showModal();
    menu.scrollTop = 0;
    trigger.setAttribute('aria-expanded', 'true');
    refresh();
  });
  menu.addEventListener('click', event => {
    if (event.target.closest('.site-menu-close, a[href]')) menu.close();
  });
  menu.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || panel.hidden) return;
    event.preventDefault();
    const active = topbar.querySelector('.picker-btn.on');
    closePicker();
    active?.focus({preventScroll:true});
  });
  menu.addEventListener('close', () => { if (!menu.open) reset(); });
  document.addEventListener('bl:languagechange', translate);
  document.addEventListener('bl:preferencechange', translate);
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    if (menu.open) menu.close();
    reset();
    refresh();
  });
  refresh();
})();
