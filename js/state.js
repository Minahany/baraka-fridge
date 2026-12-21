// state.js - everything the site remembers while it runs (one object called "state").
// The data the user entered is also saved in localStorage so it is still there after a refresh.

// Read a saved value from localStorage (or use the fallback if nothing is saved / it is broken)
// The saved value must have the same SHAPE as the fallback (array vs object), otherwise we ignore it.
function load(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const value = JSON.parse(raw);
    if (Array.isArray(fallback)) return Array.isArray(value) ? value : fallback;
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return fallback;
    return { ...fallback, ...value }; // missing fields get their default
  } catch (e) {
    return fallback;
  }
}

// ?lang=en أو ?lang=ar في اللينك بتغيّر اللغة (مفيدة للمحكمين وللينكات الإنجليزية)
const LANG_FROM_URL = new URLSearchParams(location.search).get('lang');

const state = {
  lang: LANG_FROM_URL === 'en' || LANG_FROM_URL === 'ar'
    ? LANG_FROM_URL
    : (localStorage.getItem('baraka-lang') === 'en' ? 'en' : 'ar'), // interface language
  dark: localStorage.getItem('baraka-dark') === 'true',            // dark theme on/off
  active: 'home',                                                  // which page is open
  foods: load('baraka2-foods', []),                                // the fridge (starts EMPTY)
  metrics: load('baraka2-metrics', { savedKg: 0, wastedKg: 0, savedMoney: 0, consumed: 0, wasted: 0, added: 0, rescued: 0, rescuedKg: 0, rescuedMoney: 0 }), // all zero at the start
  log: load('baraka2-log', []),                                    // history of used / wasted items (for the chart)
  challengeDays: Number(localStorage.getItem('baraka2-streak')) || 0, // days in a row without waste
  lastDay: localStorage.getItem('baraka2-lastday') || '',          // last day the user logged a waste-free day
  donated: localStorage.getItem('baraka2-donated') === '1',        // opened a charity link (for the badge)
  // temporary screen state (not saved)
  mobileMenu: false,   // phone side menu open?
  bell: false,         // notifications panel open?
  showForm: false,     // add-food window open?
  toast: '',           // small message at the bottom
  toastUndo: false,    // does the toast show an Undo button?
  undo: null,          // what "Undo" brings back after Used it / Threw it
  fridgeFilter: 'all', // all | urgent | good
  predictOpen: false,  // is the "reduce the amount" plan open on the fridge page?
  measureView: 'dash', // impact page tab: 'dash' = waste measurement dashboard, 'summary' = impact summary
  measureDemo: false,  // sample dataset on the dashboard (memory only, never saved, never touches the user's log)
  rescue: null,        // the donate-instead window
  ai: { status: 'idle', recipe: null, error: '', keyDraft: '', keyOpen: false, useOwnKey: false }, // the AI recipe assistant
  scan: { status: 'idle', items: [], error: '', fileName: '' }, // the photo scan (receipt / fridge shelf) in the add-food window
  recipe: { selected: [], pick: null, query: '', libCat: 'all', country: 'all', shown: 12 },
  donate: { state: 'idle', places: [], radiusKm: 0, country: null, picked: null },
};

// Save everything that must survive a refresh
function saveAll() {
  localStorage.setItem('baraka-lang', state.lang);
  localStorage.setItem('baraka-dark', String(state.dark));
  localStorage.setItem('baraka2-foods', JSON.stringify(state.foods));
  localStorage.setItem('baraka2-metrics', JSON.stringify(state.metrics));
  localStorage.setItem('baraka2-log', JSON.stringify(state.log));
  localStorage.setItem('baraka2-streak', String(state.challengeDays));
  localStorage.setItem('baraka2-lastday', state.lastDay);
}

// A streak survives only if the last waste-free day was today or yesterday.
// A finished 7-day challenge stays finished.
function refreshStreak() {
  const alive = state.challengeDays >= 7 || state.lastDay === todayIso() || state.lastDay === isoAfter(-1);
  if (!alive) state.challengeDays = 0;
  return state.challengeDays;
}
