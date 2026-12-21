// addfood.js - the "Add new food" window (a form) with LIVE validation.
// While the user types, we check every field and show a plain text message under it:
//   red text = wrong (with the reason)      green text = OK
// The browser's own popup is turned off (novalidate on the <form>), all checking is done here.

// What the user typed so far
let form = null;

function openAddForm() {
  form = { name: '', amount: '', unit: 'kg', unknown: false, price: '', expiry: isoAfter(3), touched: {} };
  scanReset(); // the photo block starts clean every time the window opens
  state.showForm = true;
  document.body.style.overflow = 'hidden'; // page behind does not scroll
  document.getElementById('modal-root').innerHTML = addFormHtml();
  document.getElementById('f-name').focus();
  updateForm();
}

function closeAddForm() {
  state.showForm = false;
  form = null;
  scanReset();
  document.body.style.overflow = state.mobileMenu ? 'hidden' : '';
  document.getElementById('modal-root').innerHTML = '';
}

// The HTML of the window. It is built once; after that we only change classes and messages.
function addFormHtml() {
  return `
  <div class="modal-backdrop" role="presentation">
    <form class="modal" novalidate>
      <div class="modal-head">
        <div><span class="eyebrow">${l('رتّب نعمتك', 'Organize your blessing')}</span><h2>${l('إضافة أكل جديد', 'Add new food')}</h2></div>
        <button type="button" data-act="add-close" aria-label="${l('إغلاق', 'Close')}">${icon('close')}</button>
      </div>
      ${scanBlockHtml()}
      <label id="lab-name">${l('اسم الأكل', 'Food name')}<input id="f-name" value="" placeholder="${l('مثال: زبادي', 'e.g. Yogurt')}"></label>
      <label id="lab-amount">${l('عندك كام كيلو؟', 'How much do you have?')}
        <div class="weight-row">
          <input id="f-amount" inputmode="decimal" placeholder="${l('مثال: ١٫٥', 'e.g. 1.5')}">
          <div class="unit-toggle" role="group" aria-label="${l('الوحدة', 'Unit')}">
            <button type="button" data-act="unit" data-u="kg">${l('كجم', 'kg')}</button>
            <button type="button" data-act="unit" data-u="g">${l('جم', 'g')}</button>
          </div>
        </div>
      </label>
      <label class="unknown-check"><input id="f-unknown" type="checkbox"> <span>${l('مش عارف عندي كام كيلو (احسبها تلقائي)', "I don't know how many kg (estimate it for me)")}</span></label>
      <label id="lab-price">${l('السعر بالجنيه (اختياري)', 'Price in EGP (optional)')}<input id="f-price" inputmode="decimal" placeholder="${l('مثال: ٣٥', 'e.g. 35')}"></label>
      <label id="lab-expiry">${l('تاريخ الصلاحية', 'Expiry date')}<input id="f-expiry" type="date" value="${form.expiry}"></label>
      <p class="form-hint">${icon('info', 16)} ${l('هنفكّرك قبل ما الصلاحية تخلص.', "We'll remind you before it expires.")}</p>
      <button class="primary-button full" type="submit">${l('إضافة لتلاجتي', 'Add to my fridge')} ${icon('plus')}</button>
    </form>
  </div>`;
}

// ---- checking the fields. Returns { name: 'message', amount: 'message', ... } for wrong fields only ----
function validateForm() {
  const e = {};
  const name = form.name.trim();
  if (!name) e.name = l('اكتب اسم الأكل الأول.', 'Please type the food name.');
  else if (keysForName(name).length === 0) e.name = l(`«${name}» مش مكوّن أكل معروف عندنا. جرّب اسم زي طماطم أو لبن أو بيض.`, `"${name}" is not a recognized food ingredient. Try a name like tomato, milk or eggs.`);
  if (!form.unknown) {
    if (!form.amount.trim()) e.amount = l('اكتب الوزن، أو علّم على "مش عارف".', 'Type the weight, or tick "I don\'t know".');
    else if (parseNum(form.amount) === null) e.amount = l('اكتب رقم أكبر من صفر، زي ٢ أو ٠٫٥.', 'Enter a number above zero, like 2 or 0.5.');
  }
  if (form.price.trim() && parseNum(form.price) === null) e.price = l('السعر لازم يكون رقم أكبر من صفر، أو سيبه فاضي.', 'The price must be a number above zero, or leave it empty.');
  if (!form.expiry) e.expiry = l('اختار تاريخ الصلاحية.', 'Choose the expiry date.');
  else if (form.expiry < todayIso()) e.expiry = l('التاريخ ده فات. اختار تاريخ من النهارده.', 'That date has passed. Pick today or later.');
  return e;
}

// The green text of each field
const OK_TEXT = {
  name: ['✓ مكوّن معروف', '✓ Recognized ingredient'],
  amount: ['✓ الوزن تمام', '✓ Weight looks good'],
  price: ['✓ السعر تمام', '✓ Price looks good'],
  expiry: ['✓ التاريخ تمام', '✓ Date looks good'],
};
// Should an empty optional field show green? (amount: only if typed or "I don't know"; price: only if typed)
function showOk(k) {
  if (k === 'amount') return form.unknown || form.amount.trim() !== '';
  if (k === 'price') return form.price.trim() !== '';
  return true;
}

// Redraw the messages, colours and buttons from what the user typed. Runs on every keystroke.
function updateForm() {
  const errors = validateForm();
  for (const k of ['name', 'amount', 'price', 'expiry']) {
    const input = document.getElementById('f-' + k);
    const old = document.getElementById('err-' + k);
    if (old) old.remove();
    input.classList.remove('invalid', 'valid');
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-describedby');
    if (!form.touched[k]) continue; // show nothing until the user touched the field
    const bad = !!errors[k];
    if (!bad && !showOk(k)) continue;
    const text = bad ? errors[k] : (form.unknown && k === 'amount' ? l('✓ هنحسبه تلقائي', "✓ We'll estimate it") : l(OK_TEXT[k][0], OK_TEXT[k][1]));
    const p = document.createElement('p');
    p.id = 'err-' + k;
    p.className = 'field-msg ' + (bad ? 'bad' : 'good');
    p.setAttribute('aria-live', 'polite');
    p.textContent = text; // textContent: typed text can never become HTML
    document.getElementById('lab-' + k).after(p);
    input.classList.add(bad ? 'invalid' : 'valid');
    if (bad) input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', 'err-' + k);
  }
  // weight field + unit buttons
  const amount = document.getElementById('f-amount');
  amount.disabled = form.unknown;
  if (form.unknown) amount.value = '';
  amount.placeholder = form.unit === 'g' ? l('مثال: ٥٠٠', 'e.g. 500') : l('مثال: ١٫٥', 'e.g. 1.5');
  document.querySelectorAll('.unit-toggle button').forEach((b) => {
    b.classList.toggle('on', b.dataset.u === form.unit);
    b.setAttribute('aria-pressed', String(b.dataset.u === form.unit));
    b.disabled = form.unknown;
  });
  // "Calculated weight" line
  const oldPreview = document.querySelector('.weight-preview');
  if (oldPreview) oldPreview.remove();
  const a = form.unknown ? 1 : parseNum(form.amount);
  if (a !== null && form.name.trim()) {
    const kg = foodKg({ name: form.name, qty: [a, form.unknown ? 'auto' : form.unit] });
    const p = document.createElement('p');
    p.className = 'weight-preview';
    p.textContent = `${l(`الوزن المحسوب: ${kg.toLocaleString('ar-EG', { maximumFractionDigits: 3 })} كجم`, `Calculated weight: ${kg} kg`)} ${form.unknown ? l('(تقدير تلقائي)', '(automatic estimate)') : l('(من اللي كتبته)', '(from what you typed)')}`;
    document.querySelector('.unknown-check').after(p);
  }
}

// ---- events inside the window ----
// typing in a field
document.getElementById('modal-root').addEventListener('input', (ev) => {
  if (!form) return;
  const id = ev.target.id;
  if (id === 'f-name') { form.name = ev.target.value; form.touched.name = true; }
  if (id === 'f-amount') { form.amount = ev.target.value; form.touched.amount = true; }
  if (id === 'f-price') { form.price = ev.target.value; form.touched.price = true; }
  if (id === 'f-expiry') { form.expiry = ev.target.value; form.touched.expiry = true; }
  if (id === 'f-unknown') { form.unknown = ev.target.checked; form.touched.amount = true; }
  updateForm();
});
// click on the dark area around the window closes it
document.getElementById('modal-root').addEventListener('mousedown', (ev) => {
  if (ev.target.classList.contains('modal-backdrop')) closeAddForm();
});
// pressing "Add to my fridge"
document.getElementById('modal-root').addEventListener('submit', (ev) => {
  ev.preventDefault();
  if (!form) return;
  const errors = validateForm();
  form.touched = { name: true, amount: true, price: true, expiry: true };
  updateForm();
  const first = ['name', 'amount', 'price', 'expiry'].find((k) => errors[k]);
  if (first) { document.getElementById('f-' + first).focus(); return; } // stay open, go to the first wrong field
  const unknown = form.unknown;
  state.foods.push({
    id: Date.now(),
    name: form.name.trim(),
    quantity: '',
    qty: [unknown ? 1 : parseNum(form.amount), unknown ? 'auto' : form.unit], // [amount, unit]
    est: unknown,                                                            // true = weight is an estimate
    price: form.price.trim() ? parseNum(form.price) : undefined,
    expiry: form.expiry,
    addedAt: isoAfter(0),
  });
  state.metrics.added += 1;
  saveAll();
  closeAddForm();
  renderApp();
  notify(l('اتضافت لتلاجتك بنجاح', 'Added to your fridge'));
});

ACTIONS['add-open'] = () => openAddForm();
ACTIONS['add-close'] = () => closeAddForm();
ACTIONS.unit = (el) => { if (form && !form.unknown) { form.unit = el.dataset.u; updateForm(); } };
