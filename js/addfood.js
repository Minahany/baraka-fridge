// addfood.js - the "Add new food" window (a form) with LIVE validation.
// While the user types, we check every field and show a plain text message under it:
//   red text = wrong (with the reason)      green text = OK
// The browser's own popup is turned off (novalidate on the <form>), all checking is done here.

// What the user typed so far
let form = null;

function openAddForm() {
  form = { name: '', amount: '', unit: 'kg', unknown: false, price: '', expiry: isoAfter(3), touched: {}, forced: false, packKg: '' };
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
      <label id="lab-amount">${l('عندك كام؟', 'How much do you have?')}
        <div class="weight-row">
          <input id="f-amount" inputmode="decimal" placeholder="${amountPlaceholder()}">
          <select id="f-unit" class="unit-select" aria-label="${l('الوحدة', 'Unit')}">
            ${MANUAL_UNITS.map((u) => `<option value="${u}"${u === form.unit ? ' selected' : ''}>${l(UNIT_NAMES[u][0], UNIT_NAMES[u][1])}</option>`).join('')}
          </select>
        </div>
        <div class="pack-kg-row" id="pack-kg-row" hidden>
          <label for="f-packkg">${l('وزن العلبة الواحدة بالكجم (لو عارفه)', 'Weight of one pack in kg (if you know it)')}
            <input id="f-packkg" type="number" min="0" step="any" inputmode="decimal" placeholder="${l('مثال: ١', 'e.g. 1')}">
          </label>
        </div>
      </label>
      <label class="unknown-check"><input id="f-unknown" type="checkbox"> <span>${l('مش عارف الكمية (احسبها تلقائي)', "I don't know the amount (estimate it for me)")}</span></label>
      <label id="lab-price">${l('السعر بالجنيه (اختياري)', 'Price in EGP (optional)')}<input id="f-price" inputmode="decimal" placeholder="${l('مثال: ٣٥', 'e.g. 35')}"></label>
      <label id="lab-expiry">${l('تاريخ الصلاحية', 'Expiry date')}
        <span class="date-wrap">
          <input id="f-expiry" type="date" value="${form.expiry}">
          <span class="date-ph has" id="f-expiry-ph">${formDateText(form.expiry)}</span>
        </span>
      </label>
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
  else if (!form.forced && keysForName(name).length === 0) e.name = l(`«${name}» مش في قائمة المكونات عندنا. عدّله، أو دوس «ضيفها زي ما هي» وتتحفظ زي ما كتبتها.`, `"${name}" is not in our ingredient list. Fix it, or tap "Add it as it is" to keep it as you typed it.`);
  if (!form.unknown) {
    if (!form.amount.trim()) e.amount = l('اكتب الكمية، أو علّم على "مش عارف".', 'Type the amount, or tick "I don\'t know".');
    else if (parseNum(form.amount) === null) e.amount = l('اكتب رقم أكبر من صفر، زي ٢ أو ٠٫٥.', 'Enter a number above zero, like 2 or 0.5.');
  }
  if (form.price.trim() && parseNum(form.price) === null) e.price = l('السعر لازم يكون رقم أكبر من صفر، أو سيبه فاضي.', 'The price must be a number above zero, or leave it empty.');
  if (form.unit === 'pack' && form.packKg.trim() && parseNum(form.packKg) === null) e.packkg = l('وزن العلبة لازم يكون رقم أكبر من صفر، أو سيبه فاضي ونجاوبها تقدير.', 'The pack weight must be a number above zero, or leave it empty and we estimate it.');
  if (!form.expiry) e.expiry = l('اختار تاريخ الصلاحية.', 'Choose the expiry date.');
  else if (form.expiry < todayIso()) e.expiry = l('التاريخ ده فات. اختار تاريخ من النهارده.', 'That date has passed. Pick today or later.');
  return e;
}

// The green text of each field
const OK_TEXT = {
  name: ['✓ مكوّن معروف', '✓ Recognized ingredient'],
  amount: ['✓ الكمية تمام', '✓ Amount looks good'],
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
    // اسم مش في القائمة: زرار "ضيفها زي ما هي" جنب الرسالة، دوسة واحدة ويدخل زي ما هو
    if (bad && k === 'name' && !form.forced && form.name.trim() && keysForName(form.name.trim()).length === 0) {
      const forceBtn = document.createElement('button');
      forceBtn.type = 'button';
      forceBtn.className = 'scan-force';
      forceBtn.setAttribute('data-act', 'add-force');
      forceBtn.textContent = l('ضيفها زي ما هي', 'Add it as it is');
      p.appendChild(document.createTextNode(' '));
      p.appendChild(forceBtn);
    }
    document.getElementById('lab-' + k).after(p);
    input.classList.add(bad ? 'invalid' : 'valid');
    if (bad) input.setAttribute('aria-invalid', 'true');
    input.setAttribute('aria-describedby', 'err-' + k);
  }
  // amount field + the unit list
  const amount = document.getElementById('f-amount');
  const unitSelect = document.getElementById('f-unit');
  amount.disabled = form.unknown;
  if (form.unknown) amount.value = '';
  amount.placeholder = amountPlaceholder();
  unitSelect.value = form.unit;
  unitSelect.disabled = form.unknown;
  const packRow = document.getElementById('pack-kg-row');
  if (packRow) {
    const isPack = form.unit === 'pack';
    packRow.hidden = !isPack;
    const packInput = document.getElementById('f-packkg');
    if (packInput) { packInput.disabled = form.unknown; if (!isPack) packInput.value = form.packKg; }
    const oldPackMsg = document.getElementById('err-packkg');
    if (oldPackMsg) oldPackMsg.remove();
    if (isPack && form.touched.packkg) {
      const bad = !!errors.packkg;
      const msg = document.createElement('p');
      msg.id = 'err-packkg';
      msg.className = 'field-msg ' + (bad ? 'bad' : 'good');
      msg.textContent = bad ? errors.packkg : l('✓ هنستخدم الوزن ده للعلبة', "✓ We'll use this weight for one pack");
      packRow.after(msg);
    }
  }
  // what the typed number weighs in kg (the unit the impact numbers use)
  const oldPreview = document.querySelector('.weight-preview');
  if (oldPreview) oldPreview.remove();
  const a = form.unknown ? 1 : parseNum(form.amount);
  if (a !== null && form.name.trim()) {
    const kg = foodKg({ name: form.name, qty: [a, form.unknown ? 'auto' : form.unit], packKg: parseNum(form.packKg) });
    const p = document.createElement('p');
    p.className = 'weight-preview';
    p.textContent = previewLine(a, kg);
    document.querySelector('.unknown-check').after(p);
  }
}

// The date as day/month/year, with our own digit substitution (n() would put a thousands
// separator in the year). Same wording as the scan rows, so every date field agrees.
function formDateText(date) {
  if (!date) return 'dd/mm/yyyy';
  const [y, m, d] = date.split('-');
  const digits = (v) => (state.lang === 'ar' ? String(v).replace(/[0-9]/g, (x) => '٠١٢٣٤٥٦٧٨٩'[Number(x)]) : String(v));
  return `${digits(Number(d))}/${digits(Number(m))}/${digits(y)}`;
}

// An example that fits the chosen unit (a half kilo is 1.5 kg, but 500 g and 5 pieces)
function amountPlaceholder() {
  const ex = { kg: ['١٫٥', '1.5'], g: ['٥٠٠', '500'], liter: ['١', '1'], ml: ['٥٠٠', '500'], pcs: ['٥', '5'], pack: ['٢', '2'] }[form.unit] || ['١٫٥', '1.5'];
  return l(`مثال: ${ex[0]}`, `e.g. ${ex[1]}`);
}

// One line under the amount: what this becomes in kg, and how sure we are of it.
// kg and g are exact. A litre is counted as a kilo (an approximation, said so).
// Pieces and packs use a typical weight for that food, which is an estimate, said so.
function previewLine(a, kg) {
  const kgTxt = `${n(kg, kg < 10 ? 2 : 1)} ${l('كجم', 'kg')}`;
  if (form.unknown) return l(`الوزن المحسوب: ${kgTxt} (تقدير تلقائي)`, `Calculated weight: ${kgTxt} (automatic estimate)`);
  if (form.unit === 'kg' || form.unit === 'g') {
    return l(`الوزن: ${kgTxt} (من اللي كتبته)`, `Weight: ${kgTxt} (from what you typed)`);
  }
  const amtTxt = n(a, Number.isInteger(a) ? 0 : 2);
  const unitTxt = UNIT_NAMES[form.unit][state.lang === 'ar' ? 0 : 1];
  if (form.unit === 'pack') {
    const per = parseNum(form.packKg);
    return per
      ? `${amtTxt} ${unitTxt} × ${n(per, 2)} ${l('كجم', 'kg')} = ${kgTxt} (${l('من اللي كتبته', 'from what you typed')})`
      : `${amtTxt} ${unitTxt} ≈ ${kgTxt} (${l('تقدير: ٠٫٢٥ كجم للعلبة — اكتب وزن العلبة لو عارفه', 'estimate: 0.25 kg a pack - type the pack weight if you know it')})`;
  }
  const why = form.unit === 'liter' || form.unit === 'ml'
    ? l('اللتر بنحسبه كيلو تقريبًا', 'a litre is counted as about a kilo')
    : l('تقدير وزن الوحدة الواحدة', 'estimated weight of one unit');
  return `${amtTxt} ${unitTxt} ≈ ${kgTxt} (${why})`;
}

// ---- events inside the window ----
// typing in a field
document.getElementById('modal-root').addEventListener('input', (ev) => {
  if (!form) return;
  const id = ev.target.id;
  if (id === 'f-name') { form.name = ev.target.value; form.touched.name = true; }
  if (id === 'f-amount') { form.amount = ev.target.value; form.touched.amount = true; }
  if (id === 'f-price') { form.price = ev.target.value; form.touched.price = true; }
  if (id === 'f-expiry') {
    form.expiry = ev.target.value;
    form.touched.expiry = true;
    // the browser draws mm/dd/yyyy in its own language, so the field shows its own dd/mm/yyyy instead
    const ph = document.getElementById('f-expiry-ph');
    if (ph) { ph.textContent = formDateText(form.expiry); ph.classList.toggle('has', !!form.expiry); }
  }
  if (id === 'f-unknown') { form.unknown = ev.target.checked; form.touched.amount = true; }
  if (id === 'f-packkg') { form.packKg = ev.target.value; form.touched.packkg = true; }
  if (id === 'f-unit') form.unit = ev.target.value;
  updateForm();
});
// click on the dark area around the window closes it
document.getElementById('modal-root').addEventListener('mousedown', (ev) => {
  if (ev.target.classList.contains('modal-backdrop')) closeAddForm();
});
// pressing "Add to my fridge"
// بنحفظ اللي في النموذج. forced = المستخدم دوس "ضيفها زي ما هي" على اسم مش في القائمة،
// فبيدخل زي ما هو ومتعلّم إنه مش متطابق — بنحفظه بدل ما نرفضه.
function saveFormItem(forced) {
  if (!form) return;
  if (forced) form.forced = true;
  const errors = validateForm();
  form.touched = { name: true, amount: true, price: true, expiry: true };
  updateForm();
  const first = ['name', 'amount', 'price', 'expiry'].find((k) => errors[k]);
  if (first) { document.getElementById('f-' + first).focus(); return; } // stay open, go to the first wrong field
  const unknown = form.unknown;
  state.foods.push({
    id: Date.now(),
    name: form.name.trim(),
    unmatched: !!forced,                                                     // مش في قائمة المكونات: بنعلّمها
    packKg: form.unit === 'pack' ? (parseNum(form.packKg) || undefined) : undefined, // وزن العلبة لو كتبه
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
  notify(forced
    ? l(`«${state.foods[state.foods.length - 1].name}» اتضافت زي ما هي، ومعلّمة إنها مش في القائمة`, `"${state.foods[state.foods.length - 1].name}" added as written and marked as not in the list`)
    : l('اتضافت لتلاجتك بنجاح', 'Added to your fridge'));
}

document.getElementById('modal-root').addEventListener('submit', (ev) => {
  ev.preventDefault();
  saveFormItem(false);
});

// "ضيفها زي ما هي" في الطريق اليدوي: دوسة واحدة، والصنف بيتحفظ بتاريخه وسعره
ACTIONS['add-force'] = () => saveFormItem(true);

ACTIONS['add-open'] = () => openAddForm();
ACTIONS['add-close'] = () => closeAddForm();
// the unit list also fires 'change' in every browser, so listen for it too
// (an <option> picked with the keyboard or the mouse always lands here)
document.getElementById('modal-root').addEventListener('change', (ev) => {
  if (form && ev.target.id === 'f-unit') { form.unit = ev.target.value; updateForm(); }
});
