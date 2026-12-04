// i18n.js - Arabic / English support.
// l('عربي', 'English') returns the text of the current language. n(x) formats numbers (٣ or 3).

const l = (ar, en) => (state.lang === 'ar' ? ar : en);

function n(x, decimals = 0) {
  const locale = state.lang === 'ar' ? 'ar-EG' : 'en-US';
  return new Intl.NumberFormat(locale, { maximumFractionDigits: decimals, minimumFractionDigits: decimals }).format(x);
}

// kg / money with the same rounding rules everywhere
const kgFmt = (x) => n(x, x < 10 ? 2 : 1);
const moneyFmt = (x) => n(x, Number.isInteger(x) ? 0 : 2);

// Arabic grammar for numbers: "يوم واحد", "يومين", "٣ أيام", "١١ يوم"
function dayWord(count) {
  if (state.lang === 'en') return `${n(count)} ${count === 1 ? 'day' : 'days'}`;
  if (count === 1) return 'يوم واحد';
  if (count === 2) return 'يومين';
  return count >= 3 && count <= 10 ? `${n(count)} أيام` : `${n(count)} يوم`;
}
// ar = [one, two, 3-10, more], en = [singular, plural]
function countWord(count, ar, en) {
  if (state.lang === 'en') return `${n(count)} ${count === 1 ? en[0] : en[1]}`;
  if (count === 1) return ar[0];
  if (count === 2) return ar[1];
  return count >= 3 && count <= 10 ? `${n(count)} ${ar[2]}` : `${n(count)} ${ar[3]}`;
}
const itemsWord = (count) => countWord(count, ['صنف واحد', 'صنفين', 'أصناف', 'صنف'], ['item', 'items']);
const thingsWord = (count) => countWord(count, ['حاجة واحدة', 'حاجتين', 'حاجات', 'حاجة'], ['item', 'items']);

// Digits inside recipe text: show Arabic digits when the language is Arabic
function recipeDigits(text) {
  if (state.lang !== 'ar') return text;
  return text.replace(/[0-9]/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]).replace(/(?<=[٠-٩])\.(?=[٠-٩])/g, '٫');
}
