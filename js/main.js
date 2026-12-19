// main.js - starts the site. renderApp() draws everything from "state"; events are connected once.
// Idea: when something changes -> change state -> call renderApp() -> the screen is redrawn.

// Which function draws which page
const PAGES = {
  home: pageHome, fridge: pageFridge, recipes: pageRecipes, donate: pageDonate,
  impact: pageImpact, challenges: pageChallenges, about: pageAbout,
};

// اللغة في اللينك: الـcanonical و og:url بيتبعوا اللغة الحالية (ar = الصفحة نفسها، en = ?lang=en)
function updateLangMeta() {
  const url = state.lang === 'en' ? 'https://minahany.github.io/baraka-fridge/?lang=en' : 'https://minahany.github.io/baraka-fridge/';
  const canonical = document.getElementById('canonical-link');
  if (canonical) canonical.setAttribute('href', url);
  const og = document.getElementById('og-url');
  if (og) og.setAttribute('content', url);
}

function renderApp(langChanged) {
  const scrollY = window.scrollY;
  refreshStreak();
  updateLangMeta();
  // language and theme live on the <html> tag (CSS reads them: .dark, dir="rtl")
  document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
  document.documentElement.lang = state.lang;
  document.documentElement.classList.toggle('dark', state.dark);
  document.title = l('بركة × تلاجة', 'Baraka × Fridge');
  const app = document.getElementById('app');
  app.innerHTML = frameHtml(PAGES[state.active](), animateNext);
  animateNext = false;
  document.body.style.overflow = state.mobileMenu || state.showForm ? 'hidden' : '';
  window.scrollTo(0, scrollY); // stay at the same place after redrawing
  saveAll();
  if (langChanged && app.animate) app.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 350, easing: 'ease-out' });
}

// ---- events: one listener for the whole page (event delegation) ----
// Any element with data-act="name" runs ACTIONS[name] when clicked.
document.addEventListener('click', (ev) => {
  const el = ev.target.closest('[data-act]');
  if (el && ACTIONS[el.dataset.act]) ACTIONS[el.dataset.act](el);
});
// checkboxes: data-change="name" runs CHANGES[name]
document.addEventListener('change', (ev) => {
  const el = ev.target.closest('[data-change]');
  if (el && CHANGES[el.dataset.change]) CHANGES[el.dataset.change](el);
});
// typing: data-input="name" runs INPUTS[name]
document.addEventListener('input', (ev) => {
  const el = ev.target.closest('[data-input]');
  if (el && INPUTS[el.dataset.input]) INPUTS[el.dataset.input](el);
});
// clicking outside the notifications panel closes it
document.addEventListener('mousedown', (ev) => {
  if (state.bell && !ev.target.closest('.bell-wrap')) { state.bell = false; renderApp(); }
});

renderApp();
