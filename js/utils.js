// utils.js - small helper functions used everywhere (dates, text safety, numbers).

const DAY_MS = 86400000; // milliseconds in one day

// Make text safe before putting it inside HTML (so a typed name can never run as code)
function esc(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Date `days` from today as 'YYYY-MM-DD' (days can be negative)
function isoAfter(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const todayIso = () => isoAfter(0);

// 'YYYY-MM-DD' of a timestamp (in the user's local time)
function isoOf(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// How many days are left until a date (0 = today, -1 = yesterday ...)
function daysLeft(date) {
  const [y, m, d] = date.split('-').map(Number);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((new Date(y, m - 1, d).getTime() - today.getTime()) / DAY_MS);
}

// Short date like "٣ ديسمبر" or "3 Dec"
function dateText(date) {
  return new Intl.DateTimeFormat(state.lang === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short' }).format(new Date(`${date}T12:00:00`));
}

// Turn typed text into a number. Accepts Arabic digits and the Arabic decimal comma.
// Returns null if it is not a number above zero.
function parseNum(text) {
  const clean = text.trim()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[,،٫]/g, '.');
  const v = Number(clean);
  return Number.isFinite(v) && v > 0 ? v : null;
}

const round3 = (x) => Math.round(x * 1000) / 1000;
