// rescue.js - "تبرع بدل ما ترمي": تحويل صنف قرب يبوظ لتبرع لجار أو جمعية، وتسجيل الكيلو اللي اتنقذ.
// الفكرة: نفس أزرار التلاجة، بس بدل "رميته" فيه خطوة بتحوّل الأكل لحد محتاجه.
// الأكل اللي بيتبرع بيتسجل في state.log بنوع 'rescued'، ولوحة القياس بتعدّه إنقاذ مش هدر.
// إحنا مش بناخد فلوس ولا بنوصل الأكل: الموقع بس بيجهّز الرسالة ويسجّل الإنقاذ.

function openRescue(id) {
  const food = state.foods.find((x) => String(x.id) === String(id));
  if (!food) return;
  state.rescue = { id: String(id), step: 'who', who: '', charity: null, places: [], list: 'EG', busy: false, error: '', toName: '', phone: '', msg: '' };
  state.showForm = true; // بنستخدم نفس منع التمرير بتاع نافذة الإضافة
  document.body.style.overflow = 'hidden';
  renderRescue();
}

function closeRescue() {
  state.rescue = null;
  state.showForm = false;
  document.body.style.overflow = state.mobileMenu ? 'hidden' : '';
  document.getElementById('modal-root').innerHTML = '';
}

const rescueFood = () => (state.rescue ? state.foods.find((x) => String(x.id) === state.rescue.id) : null);

// رسالة التبرع: بتتكتب بالعربي أو الإنجليزي حسب لغة الموقع، وفيها اسم الأكل ووزنه وصلاحيته
function rescueMessage(food, toName) {
  const name = displayName(food);
  const qty = quantityText(food);
  const date = dateText(food.expiry);
  const who = toName ? (state.lang === 'ar' ? ` يا ${toName}` : ` ${toName}`) : '';
  return l(
    `السلام عليكم${who}، عندي ${name} (${qty}) والصلاحية لحد ${date}. مش هينفع أستخدمه كله ومش عايز أرميه. تحب أخليه لك النهاردة؟ — من بركة × تلاجة`,
    `Hello${who}, I have ${name} (${qty}) with an expiry date of ${date}. I cannot use it all and I do not want to throw it away. Would you like me to drop it off today? — from Baraka × Fridge`,
  );
}

// رقم واتساب: بنشيل أي حاجة مش رقم، وبنحوّل الرقم المصري 01xxxxxxxxx إلى 201xxxxxxxxx
function waNumber(phone) {
  let d = String(phone).replace(/[^0-9]/g, '');
  if (!d) return '';
  if (d.startsWith('00')) d = d.slice(2);                 // 0020... -> 20...
  if (d.startsWith('0') && d.length === 11) return '20' + d.slice(1);  // مصر: 01xxxxxxxxx
  if (/^05\d{8}$/.test(d)) return '966' + d.slice(1);     // السعودية: 05xxxxxxxx
  return d;                                                // غير كده: بنسيبه زي ما هو
}

function rescueStepWho(food) {
  const r = state.rescue;
  const list = r.list === 'SA' ? saudiCharities : charities;
  const charityRows = list.map((c, i) => `<button class="rescue-option" data-act="rescue-charity" data-i="${i}">
      <span class="rescue-option-icon">${icon('leaf', 18)}</span>
      <span><strong>${esc(l(c.ar, c.en))}</strong><small>${esc(l(c.descAr, c.descEn))}</small></span>
      ${icon('chevron', 16)}</button>`).join('');
  const placeRows = r.places.map((p, i) => `<button class="rescue-option" data-act="rescue-place" data-i="${i}">
      <span class="rescue-option-icon">${icon('pin', 18)}</span>
      <span><strong>${esc(p.name)}</strong><small>${n(Math.round(p.dist * 10) / 10, 1)} ${l('كم', 'km')}${p.addr ? ' · ' + esc(p.addr) : ''}</small></span>
      ${icon('chevron', 16)}</button>`).join('');

  return `
    <div class="modal-head"><div><span class="eyebrow">${l('إنقاذ بدل رمي', 'Rescue instead of waste')}</span><h2>${l('تبعته لمين؟', 'Who do you send it to?')}</h2></div>
      <button type="button" data-act="rescue-close" aria-label="${l('إغلاق', 'Close')}">${icon('close')}</button></div>
    <div class="rescue-item"><span>${icon('leaf', 18)}</span><div><strong>${esc(displayName(food))}</strong><small>${quantityText(food)} · ${l('الصلاحية', 'Expires')} ${dateText(food.expiry)}</small></div></div>
    <p class="rescue-lead">${l('هنكتب الرسالة ونفتحلك واتساب. إنت اللي بتوصل الأكل، إحنا مش بناخد فلوس ولا بنوصّل حاجة.', 'We write the message and open WhatsApp for you. You hand the food over yourself; we take no money and deliver nothing.')}</p>
    ${r.error ? `<p class="field-msg bad">${esc(r.error)}</p>` : ''}
    <div class="rescue-group">
      <div class="rescue-group-head"><h3>${l('جمعية', 'A charity')}</h3>
        <button class="link-button" data-act="rescue-list">${r.list === 'EG' ? l('قائمة السعودية', 'Saudi list') : l('قائمة مصر', 'Egypt list')}</button></div>
      ${charityRows}
    </div>
    <div class="rescue-group">
      <div class="rescue-group-head"><h3>${l('جمعية قريبة مني', 'A charity near me')}</h3></div>
      ${r.busy ? `<p class="near-msg">${l('بندوّر على جمعيات قريبة... (ممكن تاخد لحد ٤٠ ثانية)', 'Looking for nearby charities... (can take up to 40 seconds)')}</p>`
        : placeRows || `<button class="ghost-button" data-act="rescue-near">${icon('pin', 16)}${l('استخدم موقعي', 'Use my location')}</button>`}
      ${placeRows ? `<p class="rescue-hint">${l('النتايج دي من خريطة OpenStreetMap. وجود الجمعية على الخريطة مش دليل إنها بتقبل أكل — كلّمها الأول.', 'These results come from the OpenStreetMap map. A place appearing on the map is not proof that it accepts food, so contact it first.')}</p>` : ''}
    </div>
    <div class="rescue-group">
      <div class="rescue-group-head"><h3>${l('جار أو حد أعرفه', 'A neighbour or someone I know')}</h3></div>
      <div class="rescue-person">
        <input id="r-name" placeholder="${l('الاسم (اختياري)', 'Name (optional)')}" value="${esc(state.rescue.toName)}">
        <input id="r-phone" inputmode="tel" dir="ltr" placeholder="${l('رقم واتساب (اختياري)', 'WhatsApp number (optional)')}" value="${esc(state.rescue.phone)}">
      </div>
      <p class="rescue-hint">${l('مصر: 01xxxxxxxxx · السعودية: 05xxxxxxxx — بنحوّل الرقم للصيغة الدولية لوحده.', 'Egypt: 01xxxxxxxxx · Saudi Arabia: 05xxxxxxxx — the number is converted to international format for you.')}</p>
      <button class="primary-button full" data-act="rescue-neighbour">${l('كمّل مع الجار', 'Continue with my neighbour')} ${icon('arrow', 16)}</button>
    </div>`;
}

function rescueStepMsg(food) {
  const r = state.rescue;
  const to = r.charity ? l(r.charity.ar, r.charity.en) : r.toName || l('جار', 'a neighbour');
  const phone = waNumber(r.phone || '');
  const wa = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(r.msg)}` : '';
  return `
    <div class="modal-head"><div><span class="eyebrow">${l('خطوة أخيرة', 'One last step')}</span><h2>${l('الرسالة جاهزة', 'Your message is ready')}</h2></div>
      <button type="button" data-act="rescue-close" aria-label="${l('إغلاق', 'Close')}">${icon('close')}</button></div>
    <p class="rescue-lead">${l(`هتوصّل ${esc(displayName(food))} لـ `, `You are sending ${esc(displayName(food))} to `)}<strong>${esc(to)}</strong>.</p>
    <label class="rescue-msg-label">${l('الرسالة (تقدر تعدّلها)', 'The message (you can edit it)')}
      <textarea id="r-msg" rows="6">${esc(r.msg)}</textarea></label>
    <div class="rescue-actions">
      ${wa ? `<a class="primary-button" href="${wa}" target="_blank" rel="noopener noreferrer" data-act="rescue-opened">${icon('send', 17)}${l('افتح واتساب', 'Open WhatsApp')}</a>` : ''}
      ${r.charity ? `<a class="ghost-button" href="${esc(r.charity.url)}" target="_blank" rel="noopener noreferrer" data-act="rescue-opened">${l('صفحة الجمعية', 'Charity page')} ${icon('arrow', 16)}</a>` : ''}
      <button class="ghost-button" data-act="rescue-copy">${l('انسخ الرسالة', 'Copy the message')}</button>
      <button class="ghost-button" data-act="rescue-back">${l('رجوع', 'Back')}</button>
    </div>
    ${r.charity ? `<p class="rescue-hint">${l('زرار صفحة الجمعية بيفتح موقع خارجي في تاب جديد.', 'The charity-page button opens an external site in a new tab.')}</p>` : ''}
    <div class="rescue-delivered">
      <p>${l('وصّلت الأكل فعلًا؟ سجّله عشان لوحة القياس تحسبه إنقاذ مش هدر.', 'Actually handed it over? Log it so the dashboard counts it as rescued, not wasted.')}</p>
      <button class="primary-button full" data-act="rescue-log">${icon('check')}${l('تم التسليم — سجّل الإنقاذ', 'Delivered — log the rescue')}</button>
    </div>`;
}

function renderRescue() {
  if (!state.rescue) return;
  const food = rescueFood();
  if (!food) { closeRescue(); return; }
  const step = state.rescue.step === 'msg' ? rescueStepMsg(food) : rescueStepWho(food);
  document.getElementById('modal-root').innerHTML = `<div class="modal-backdrop" role="presentation"><div class="modal rescue-modal">${step}</div></div>`;
}

// ---- buttons ----
ACTIONS['rescue-open'] = (el) => openRescue(el.dataset.id);
ACTIONS['rescue-close'] = () => closeRescue();
ACTIONS['rescue-back'] = () => { state.rescue.step = 'who'; renderRescue(); };
ACTIONS['rescue-list'] = () => { state.rescue.list = state.rescue.list === 'EG' ? 'SA' : 'EG'; renderRescue(); };

ACTIONS['rescue-charity'] = (el) => {
  const list = state.rescue.list === 'SA' ? saudiCharities : charities;
  const c = list[Number(el.dataset.i)];
  if (!c) return;
  state.rescue.charity = c;
  state.rescue.who = 'charity';
  state.rescue.msg = rescueMessage(rescueFood(), '');
  state.rescue.step = 'msg';
  renderRescue();
};

ACTIONS['rescue-place'] = (el) => {
  const p = state.rescue.places[Number(el.dataset.i)];
  if (!p) return;
  state.rescue.charity = { ar: p.name, en: p.name, url: p.url, descAr: '', descEn: '' };
  state.rescue.who = 'nearby';
  state.rescue.msg = rescueMessage(rescueFood(), '');
  state.rescue.step = 'msg';
  renderRescue();
};

ACTIONS['rescue-neighbour'] = () => {
  const name = (document.getElementById('r-name') || {}).value || '';
  const phone = (document.getElementById('r-phone') || {}).value || '';
  state.rescue.toName = name.trim();
  state.rescue.phone = phone.trim();
  state.rescue.charity = null;
  state.rescue.who = 'neighbour';
  state.rescue.msg = rescueMessage(rescueFood(), state.rescue.toName);
  state.rescue.step = 'msg';
  renderRescue();
};

// "استخدم موقعي": نفس خدمة OpenStreetMap اللي في صفحة التبرع، ومفيش أي تخزين للموقع
ACTIONS['rescue-near'] = () => {
  const r = state.rescue;
  if (!navigator.geolocation) { r.error = l('المتصفح ده مش بيدعم تحديد الموقع.', 'This browser does not support location.'); renderRescue(); return; }
  r.busy = true; r.error = '';
  renderRescue();
  navigator.geolocation.getCurrentPosition(async (pos) => {
    try {
      const found = await fetchCharities(pos.coords.latitude, pos.coords.longitude, 10000);
      r.places = found.slice(0, 3);
      if (!found.length) r.error = l('مفيش جمعيات متسجلة على الخريطة في نطاق ١٠ كم. جرّب جمعية من القائمة فوق أو ابعت لجار.', 'No charities are mapped within 10 km. Pick one from the list above, or send it to a neighbour.');
    } catch (err) {
      r.error = l('خدمة الخريطة مشغولة دلوقتي. القايمة فوق شغالة عادي.', 'The map service is busy right now. The list above still works.');
    }
    r.busy = false;
    renderRescue();
  }, () => {
    r.busy = false;
    r.error = l('الإذن اترفض، فمقدرناش نجيب الجمعيات القريبة.', 'Location permission was denied, so nearby charities could not load.');
    renderRescue();
  }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
};

ACTIONS['rescue-copy'] = async () => {
  const r = state.rescue;
  try {
    await navigator.clipboard.writeText(r.msg);
    notify(l('اتنسخت الرسالة', 'Message copied'));
  } catch (e) {
    notify(l('مقدرناش ننسخ. علّم على النص وانسخه بيدك.', 'Could not copy. Select the text and copy it yourself.'));
  }
};

ACTIONS['rescue-opened'] = () => { state.donated = true; localStorage.setItem('baraka2-donated', '1'); };

// "تم التسليم": بنسجل الإنقاذ ونشيل الصنف، والكيلو بيدخل لوحة القياس كإنقاذ
ACTIONS['rescue-log'] = () => {
  const food = rescueFood();
  if (!food) return;
  const r = state.rescue;
  const kg = foodKg(food);
  const cat = foodCat(food);
  const m = state.metrics;
  // نفس تراجع التلاجة: نحفظ الحالة قبل التغيير
  state.undo = { food, metrics: { ...m }, challengeDays: state.challengeDays, lastDay: state.lastDay, logLength: state.log.length };
  state.foods = state.foods.filter((x) => String(x.id) !== r.id);
  state.log.push({ ts: Date.now(), kind: 'rescued', kg, cat, name: displayName(food), price: food.price ?? null, to: r.who, toName: r.charity ? l(r.charity.ar, r.charity.en) : r.toName || '' });
  m.rescued = (m.rescued || 0) + 1;
  m.rescuedKg = round3((m.rescuedKg || 0) + kg);
  m.rescuedMoney = round3((m.rescuedMoney || 0) + (food.price || 0));
  saveAll();
  closeRescue();
  renderApp();
  notify(l(`أنقذت ${kgFmt(kg)} كجم. اتسجلت في لوحة القياس`, `You rescued ${kgFmt(kg)} kg. Logged on the measurement dashboard`), true);
};

// الكتابة في حقول النافذة بتتحدّث في الحالة (عشان إعادة الرسم متضيّعش اللي اتكتب)
document.getElementById('modal-root').addEventListener('input', (ev) => {
  if (!state.rescue) return;
  if (ev.target.id === 'r-msg') state.rescue.msg = ev.target.value;
  if (ev.target.id === 'r-name') state.rescue.toName = ev.target.value;
  if (ev.target.id === 'r-phone') state.rescue.phone = ev.target.value;
});
document.getElementById('modal-root').addEventListener('mousedown', (ev) => {
  if (state.rescue && ev.target.classList.contains('modal-backdrop')) closeRescue();
});
