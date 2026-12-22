// nav.js - the frame around every page: side menu (phones), top bar with tabs, language and theme buttons,
// notifications bell, bottom bar (phones), the small toast message, and navigate() to change page.

// Buttons call these by name. Example: <button data-act="go" data-page="fridge"> runs ACTIONS.go
const ACTIONS = {};  // click
const CHANGES = {};  // checkbox / select changed
const INPUTS = {};   // typing in a text box

// The tabs. id = page, ar / en = label, icon = icon name
const NAV = [
  { id: 'home', ar: 'الرئيسية', en: 'Home', icon: 'home' },
  { id: 'fridge', ar: 'تلاجتي', en: 'My fridge', icon: 'fridge' },
  { id: 'recipes', ar: 'الوصفات', en: 'Recipes', icon: 'utensils' },
  { id: 'donate', ar: 'التبرع', en: 'Donate', icon: 'pin' },
  { id: 'impact', ar: 'تأثيري', en: 'Impact', icon: 'chart' },
  { id: 'challenges', ar: 'التحديات', en: 'Challenges', icon: 'medal' },
  { id: 'about', ar: 'عن المشروع', en: 'About', icon: 'info' },
];

// Foods that spoil tomorrow / today or are expired
const foodsTomorrow = () => state.foods.filter((f) => daysLeft(f.expiry) === 1);
const sortedFoods = () => [...state.foods].sort((a, b) => a.expiry.localeCompare(b.expiry)); // closest expiry first

// ---- small pieces ----
function logoHtml(compact) {
  return `<div class="logo-wrap"><img class="logo-img" src="assets/logo.png" alt="${l('بركة × تلاجة', 'Baraka × Fridge')}">${compact ? '' : `<small>${l('الأكل نعمة.. خلّيها تدوم', 'Food is a blessing. Keep it going.')}</small>`}</div>`;
}

function navButton(item, size, withBadge) {
  const tomorrow = foodsTomorrow().length;
  const badge = withBadge && item.id === 'fridge' && tomorrow > 0 ? `<b>${n(tomorrow)}</b>` : '';
  return `<button class="${state.active === item.id ? 'active' : ''}" data-act="go" data-page="${item.id}">${icon(item.icon, size)}<span>${l(item.ar, item.en)}</span>${badge}</button>`;
}

function alertText(food) {
  const d = daysLeft(food.expiry);
  const name = displayName(food);
  if (d < 0) return l(`${name} انتهت صلاحيته`, `${name} has expired`);
  if (d === 0) return l(`${name} هيبوظ النهارده`, `${name} spoils today`);
  return l(`${name} هيبوظ بكرة`, `${name} spoils tomorrow`);
}

function bellHtml() {
  const alerts = sortedFoods().filter((f) => daysLeft(f.expiry) <= 1);
  let panel = '';
  if (state.bell) {
    const rows = alerts.length
      ? alerts.map((f) => `<button data-act="go" data-page="fridge"><span class="dot"></span>${esc(alertText(f))}</button>`).join('')
      : `<p>${l('مفيش حاجة محتاجة تلحقها دلوقتي.', 'Nothing needs your attention right now.')}</p>`;
    panel = `<div class="bell-panel" role="dialog" aria-label="${l('التنبيهات', 'Notifications')}"><h3>${l('التنبيهات', 'Notifications')}</h3>${rows}</div>`;
  }
  return `<div class="bell-wrap">
    <button class="icon-button notification" data-act="bell" aria-label="${l('التنبيهات', 'Notifications')}" aria-expanded="${state.bell}">${icon('bell')}${alerts.length > 0 ? '<span></span>' : ''}</button>
    ${panel}</div>`;
}

// ---- the whole frame (everything except the page content, which pages/*.js produce) ----
function frameHtml(pageHtml, animate) {
  const items = NAV.map((item) => navButton(item, 20, true)).join('');
  const topItems = NAV.map((item) => navButton(item, 18, true)).join('');
  const bottomItems = NAV.slice(0, 5).map((item) => navButton(item, 21, false)).join('');
  return `
  <div class="app-shell">
    <aside class="sidebar ${state.mobileMenu ? 'open' : ''}" aria-hidden="${!state.mobileMenu}">
      <div class="sidebar-top">
        ${logoHtml(false)}
        <button class="mobile-close" data-act="menu-close" aria-label="${l('إغلاق القائمة', 'Close menu')}">${icon('close')}</button>
      </div>
      <nav class="side-nav" aria-label="${l('التنقل الرئيسي', 'Main navigation')}">${items}</nav>
      <div class="sidebar-impact">
        <div class="mini-icon">${icon('leaf')}</div>
        <div><small>${l('وفّرت لحد دلوقتي', 'Saved so far')}</small><strong>${kgFmt(state.metrics.savedKg)} ${l('كجم', 'kg')}</strong></div>
      </div>
      <p class="sidebar-foot">${l('كل لقمة بتفرق', 'Every bite counts')}</p>
    </aside>

    <div class="main-area">
      <header class="topbar">
        <button class="menu-button" data-act="menu-open" aria-label="${l('فتح القائمة', 'Open menu')}">${icon('menu')}</button>
        <div class="top-logo">${logoHtml(true)}</div>
        <nav class="top-nav" aria-label="${l('التنقل الرئيسي', 'Main navigation')}">${topItems}</nav>
        <div class="top-actions">
          <button class="language-pill" data-act="lang" aria-label="${l('Switch to English', 'التبديل إلى العربية')}">${icon('globe', 17)} ${state.lang === 'ar' ? 'English' : 'عربي'}</button>
          <button class="icon-button" data-act="theme" aria-label="${l('تغيير الوضع', 'Toggle dark mode')}">${icon(state.dark ? 'sun' : 'moon')}</button>
          ${bellHtml()}
        </div>
      </header>
      <main class="${animate ? 'page-fade' : ''}">${pageHtml}</main>
      ${footerHtml()}
    </div>

    <nav class="bottom-nav">${bottomItems}</nav>
    ${state.mobileMenu ? `<button class="menu-backdrop" data-act="menu-close" aria-label="${l('إغلاق', 'Close')}"></button>` : ''}
  </div>`;
}

// ---- footer: shown under every page (brand, links, resources, privacy note, copyright) ----
function footerHtml() {
  const go = (id, ar, en) => `<button data-act="go" data-page="${id}">${l(ar, en)}</button>`;
  const ext = (url, ar, en) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${l(ar, en)}</a>`;
  return `
  <footer class="site-footer">
    <div class="footer-top">
      <div class="footer-brand">${logoHtml(false)}<p>${l('رتّب أكلك، قلّل الهدر، وحافظ على النعمة.', 'Organize your food, cut waste, and protect the blessing.')}</p>
        <div class="footer-tools">
          <button data-act="lang" aria-label="${l('Switch to English', 'التبديل إلى العربية')}">${icon('globe', 15)} ${state.lang === 'ar' ? 'English' : 'عربي'}</button>
          <button data-act="theme" aria-label="${l('تغيير الوضع', 'Toggle dark mode')}">${icon(state.dark ? 'sun' : 'moon', 15)} ${state.dark ? l('الوضع الفاتح', 'Light mode') : l('الوضع الداكن', 'Dark mode')}</button>
        </div></div>
      <nav class="footer-links" aria-label="${l('روابط سريعة', 'Quick links')}"><h4>${l('روابط سريعة', 'Quick links')}</h4><div>${NAV.map((x) => go(x.id, x.ar, x.en)).join('')}</div></nav>
      <div class="footer-links"><h4>${l('المميزات', 'Features')}</h4><div>
        ${go('fridge', 'تتبّع صلاحية الأكل', 'Track expiry dates')}${go('recipes', 'وصفات من الموجود', 'Recipes from what you have')}${go('donate', 'جمعيات قريبة للتبرع', 'Nearby charities to donate to')}${go('impact', 'قياس أثرك', 'Measure your impact')}</div></div>
      <div class="footer-links"><h4>${l('مصادر', 'Resources')}</h4><div>
        ${ext('https://www.unep.org/resources/publication/food-waste-index-report-2024', 'تقرير الأمم المتحدة عن هدر الأغذية', 'UN food waste report')}${ext('https://www.openstreetmap.org/copyright', 'بيانات الخرائط © OpenStreetMap', 'Map data © OpenStreetMap')}</div></div>
      <div class="footer-info"><h4>${l('عن المشروع', 'About the project')}</h4>
        <p>${l('موقع بيربط محتويات تلاجتك بوصفات، ويوصّلك بجهات تبرع قريبة. الوصفات محفوظة جوه الموقع نفسه، فمش محتاجة سيرفر.', 'A site that matches your fridge to recipes and points you to nearby charities. Recipes are stored inside the site itself, so no recipe server is needed.')}</p>
        <p>${l('فريق العمل: مينا هاني', 'Team: Mina Hany')}</p></div>
    </div>
    <div class="footer-notes">
      <p>${icon('info', 14)} ${l('خصوصيتك: تلاجتك وقراراتك بتتحفظ في متصفحك بس، من غير حساب. تلات حاجات ممكن يطلعوا من جهازك، وكل واحدة بتحصل لما إنت تطلبها: (١) مساعد الوصفات — اسم الأكل اللي في تلاجتك، مع الكمية وعدد الأيام اللي باقية قبل انتهاء الصلاحية، بيتبعت لسيرفر المشروع (Cloudflare Worker) وبعدها لـ Gemini عشان يكتب الوصفة؛ ولو حطيت مفتاح Gemini بتاعك إنت، الطلب بيروح من متصفحك لجوجل على طول بدل سيرفر المشروع؛ لو مش عايز، استخدم مكتبة الوصفات الجاهزة. (٢) صفحة التبرع ونافذة «تبرع بدل ما ترمي» — لو دوست «استخدم موقعي» ووافقت على إذن المتصفح، إحداثياتك بتتبعت لخدمة خرائط Overpass، ولو السيرفر الأساسي بطيء أو واقع الطلب بيروح لواحد من سيرفرين عامين بديلين شغالين ناس تانية، عشان نلاقي جمعيات قريبة، ومبنخزّنهاش عندنا. (٣) قراءة الصور: الصورة بتبعت لسيرفر المشروع وبعدها لـ Gemini، والخدمة مجانية، فممكن تستخدم في تحسين خدمات جوجل وممكن مراجعين بشريين يشفوها. دول التلاتة اللي بيطلعوا من جهازك، وكل واحدة بتحصل بس لما إنت تطلبها؛ ولو ضفنا حاجة تانية، هنقولها هنا.', 'Your privacy: your fridge and your decisions stay in your browser, with no account. Three things can leave your device, and each one happens when you ask for it: (1) the recipe assistant — the names of the food in your fridge, with the quantity and the days left before expiry, are sent to the project server (a Cloudflare Worker) and on to Gemini so it can write the recipe; if you put in your own Gemini key, the request goes from your browser straight to Google instead of through the project server; if you prefer not to, use the built-in recipe library. (2) the donate page and the donate-instead window — if you press "Use my location" and allow the browser permission, your coordinates are sent to the Overpass map service, and if the main server is slow or down the request goes to one of two public mirrors run by other people, so we can find nearby charities, and we do not store them. (3) reading photos: the photo is sent to the project server and on to Gemini, and the service is free, so it may be used to improve Google products and human reviewers may see it. Those are the three things that leave your device, and each one happens only when you ask for it; if we ever add another, we will say so here.')}</p>
      <p>${icon('info', 14)} ${l('تنبيه: كميات ووقت الوصفات تقديرية، وتاريخ الصلاحية الفعلي على العبوة هو المرجع.', 'Note: recipe amounts and times are estimates, and the expiry date printed on the package is the reference.')}</p>
    </div>
    <div class="footer-bottom"><span>© ${recipeDigits(String(new Date().getFullYear()))} ${l('بركة × تلاجة. جميع الحقوق محفوظة.', 'Baraka × Fridge. All rights reserved.')}</span><button data-act="to-top">${l('للأعلى ↑', 'Back to top ↑')}</button></div>
  </footer>`;
}
ACTIONS['to-top'] = () => window.scrollTo({ top: 0, behavior: 'smooth' });

// ---- toast: a small message at the bottom for 2.6 seconds ----
let toastTimer = null;
// withUndo = true: the toast also shows an "Undo" button and stays longer (6 seconds)
function notify(message, withUndo) {
  state.toast = message;
  state.toastUndo = !!withUndo;
  renderToast();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { state.toast = ''; state.toastUndo = false; state.undo = null; renderToast(); }, withUndo ? 6000 : 2600);
}
function renderToast() {
  const undoBtn = state.toastUndo ? `<button class="toast-undo" data-act="undo">${l('تراجع', 'Undo')}</button>` : '';
  document.getElementById('toast-root').innerHTML = state.toast ? `<div class="toast" role="status">${icon('check', 18)}${esc(state.toast)}${undoBtn}</div>` : '';
}

// ---- change page ----
let animateNext = false; // fade-in only when the page really changes
function navigate(section) {
  if (section !== state.active) {
    state.active = section;
    animateNext = true;
    // each page starts fresh when you open it
    state.fridgeFilter = 'all';
    state.recipe = { selected: state.foods.map((f) => f.id), pick: null, query: '', libCat: 'all', country: 'all', shown: 12 };
    state.donate = { state: 'idle', places: [], radiusKm: 0, country: null, picked: null };
  }
  state.mobileMenu = false;
  state.bell = false;
  renderApp();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ---- buttons of the frame ----
ACTIONS.go = (el) => navigate(el.dataset.page);
ACTIONS['menu-open'] = () => { state.mobileMenu = true; renderApp(); };
ACTIONS['menu-close'] = () => { state.mobileMenu = false; renderApp(); };
ACTIONS.bell = () => { state.bell = !state.bell; renderApp(); };
ACTIONS.theme = () => { state.dark = !state.dark; saveAll(); renderApp(); };
ACTIONS.lang = () => { state.lang = state.lang === 'ar' ? 'en' : 'ar'; saveAll(); renderApp(true); };
