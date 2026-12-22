// scan.js - صورة فاتورة أو صورة رف التلاجة -> أصناف، بمراجعة المستخدم قبل الإضافة.
//
// الفكرة:
//   1) المستخدم يختار صورة (كاميرا أو من الجهاز) جوه نافذة "إضافة أكل".
//   2) بنصغّرها في المتصفح (أسرع وأرخص) ونبعتها لسيرفر المشروع على /scan.
//   3) السيرفر بيسأل الموديل ويرجع أصناف: اسم، كمية (لو ظاهرة)، تاريخ، ومصدر التاريخ.
//   4) بنعرضهم في قائمة، والمستخدم يعدّل الاسم/الكمية/التاريخ أو يمسح اللي غلط.
//   5) مفيش حاجة بتتضاف لتلاجته غير لما هو يدوس "ضيف".
//
// اللي الموديل مش متأكد منه بييجي من غير تاريخ، ومكتوب جنبه إنه مش متأكد،
// عشان هو اللي يحدد التاريخ، مش إحنا نخترع تاريخ ونقدمه كأنه صح.

const SCAN_MAX_FILE = 15 * 1024 * 1024; // أكبر حجم للصورة الأصلية
const SCAN_MAX_SIDE = 1280;             // بنصغّرها قبل الإرسال (أسرع وأقل تكلفة)
const SCAN_TIMEOUT_MS = 70000;          // لو السيرفر ما ردّش في الوقت ده، بنقولها بصراحة

function scanReset() {
  clearTimeout(scanSlowTimer);
  state.scan = { status: 'idle', items: [], error: '', fileName: '', slow: false };
}

// القراءة بقت ممكن تاخد وقت أطول (الموديل الاحتياطي بطيء)، فبعد ٦ ثواني بنغيّر الكلام
// لكلام أهدى وأصدق بدل ما نفس السطر يفضل ثابت على الشاشة.
const SCAN_SLOW_AFTER = 6000;
let scanSlowTimer = null;
function scanMarkSlow() {
  clearTimeout(scanSlowTimer);
  scanSlowTimer = setTimeout(() => {
    if (state.scan && state.scan.status === 'reading' && !state.scan.slow) {
      state.scan = { ...state.scan, slow: true };
      renderScan();
    }
  }, SCAN_SLOW_AFTER);
}

// هل نقدر نستخدم سيرفر المشروع؟ (نفس شرط مساعد الوصفات: مفيش سيرفر لما الموقع مفتوح كملف)
const scanAvailable = () => !!(BARAKA_CONFIG.proxyUrl || '').trim() && location.protocol !== 'file:';
const scanEndpoint = () => (BARAKA_CONFIG.proxyUrl || '').trim().replace(/\/+$/, '') + '/scan';

// ---- الجزء اللي بيتحط جوه نافذة "إضافة أكل" ----
function scanBlockHtml() {
  return `<section class="scan-block" id="scan-block" aria-live="polite">${scanBodyHtml()}</section>`;
}

function scanBodyHtml() {
  const s = state.scan;
  const head = `
    <div class="scan-head">
      <span class="scan-badge">${icon('sparkles', 16)}</span>
      <div>
        <strong>${l('ضيف من صورة', 'Add from a photo')}</strong>
        <p>${l('صوّر فاتورة السوبر ماركت أو رف التلاجة، وهنقرا الأصناف والتواريخ، وتراجعها قبل ما تتضاف.', 'Photograph a supermarket receipt or your fridge shelf, and we read the items and dates for you to review before anything is added.')}</p>
      </div>
    </div>`;

  if (!scanAvailable()) {
    return `${head}<p class="scan-note">${icon('info', 16)} ${l('قراءة الصور محتاجة اللينك الأونلاين للموقع. افتح ', 'Photo reading needs the online link. Open ')}<a href="${esc(BARAKA_CONFIG.demoUrl || '')}" target="_blank" rel="noopener noreferrer">${esc(BARAKA_CONFIG.demoUrl || '')}</a>${l('، أو ضيف الأصناف بإيدك تحت.', ', or add the items by hand below.')}</p>`;
  }

  if (s.status === 'idle') {
    return `${head}
      <div class="scan-actions">
        <button type="button" class="scan-pick" data-act="scan-pick">${icon('plus', 16)} ${l('اختار صورة', 'Choose a photo')}</button>
        <small>${l('فاتورة أو رف تلاجة — صورة واضحة بس.', 'A receipt or a fridge shelf, as clear as you can.')}</small>
      </div>
      <p class="scan-privacy">${icon('info', 13)} ${l('الصورة بتروح لجوجل (Gemini) عشان تتقرا، وإحنا مش بنخزنها عندنا. الخدمة مجانية، فجوجل ممكن تستخدم الصورة في تحسين خدماتها، وممكن مراجعين بشريين يشفوها — فمتصورش حاجة فيها بيانات شخصية.', 'The photo goes to Google (Gemini) to be read, and we do not keep it ourselves. This is the free service, so Google may use the photo to improve its products and human reviewers may see it, so do not photograph anything with personal details.')}</p>
      <input id="scan-file" type="file" accept="image/*" hidden>`;
  }

  if (s.status === 'reading') {
    // حالة الانتظار: حلقة بتلف + كلام واضح، وعلامة aria-busy للقارئ الشاشي.
    // لو الاستنى طال، بنقول الحقيقة بهدوء: الموديل بطيء النهاردة ولسه بنستنى — مش شاشة واقفة.
    const slow = !!s.slow;
    const line = slow
      ? l('الموديل بطيء شوية النهاردة، ولسه بنستنى الرد.', 'The model is a little slow today and we are still waiting for the answer.')
      : l('بنقرا الصورة دلوقتي…', 'Reading the photo now…');
    const sub = slow
      ? l('سيب الشاشة دي مفتوحة — مش هنضيف حاجة من غير ما تشوفها.', 'Keep this screen open. Nothing is added until you have seen it.')
      : l('ممكن تاخد ثواني.', 'This can take a few seconds.');
    return `${head}<div class="scan-reading${slow ? ' slow' : ''}" aria-busy="true"><span class="scan-spinner" aria-hidden="true"></span><span class="scan-reading-text">${line}</span> <span>${sub}</span></div>`;
  }

  if (s.status === 'error') {
    return `${head}
      <div class="scan-error">${icon('info', 16)} <div><strong>${l('مقدرناش نقرا الصورة.', "We couldn't read the photo.")}</strong><p>${esc(s.error)}</p></div></div>
      <div class="scan-actions">
        <button type="button" class="scan-pick" data-act="scan-pick">${icon('plus', 16)} ${l('جرّب صورة تانية', 'Try another photo')}</button>
        <small>${l('أو كمّل بإيدك في الخانات تحت — دي شغالة زي ما هي.', 'Or fill the fields below by hand, they work as before.')}</small>
      </div>
      <input id="scan-file" type="file" accept="image/*" hidden>`;
  }

  // s.status === 'review'
  const rows = s.items.map((it, i) => scanRowHtml(it, i)).join('');
  const ready = s.items.filter((it) => it.name.trim() && it.expiry).length;
  return `${head}
    <p class="scan-summary">${l(`لقينا ${itemsWord(s.items.length)} — راجعها وعدّل اللي مش مظبوط، وبعدين ضيفها.`, `We found ${itemsWord(s.items.length)}. Check them, fix what is wrong, then add them.`)}</p>
    <ul class="scan-list">${rows}</ul>
    <div class="scan-foot">
      <button type="button" class="primary-button full" data-act="scan-add">${icon('plus', 16)} ${l(`ضيف ${n(ready)} لتلاجتي`, `Add ${n(ready)} to my fridge`)}</button>
      <button type="button" class="link-button" data-act="scan-clear">${l('امسح الصورة', 'Clear the photo')}</button>
    </div>
    <p class="scan-note">${icon('info', 14)} ${l('التاريخ اللي جنبه «من العبوة» هو اللي مكتوب على العبوة فعلاً. واللي جنبه «تقدير لمدة الصلاحية» إحنا اللي بنحسبه من المدة المعتادة للأكل ده — تذكير يساعدك ترتّب، مش حكم على سلامة الأكل. العبوة هي المرجع دايماً.', 'A date marked "from the package" is what the package actually says. A date marked "estimated shelf life" is calculated by us from how long that food usually keeps: a reminder to help you plan, not a judgement about whether the food is safe. The package is always the reference.')}</p>
    <input id="scan-file" type="file" accept="image/*" hidden>`;
}

// التاريخ اللي بنعرضه للمستخدم: يوم/شهر/سنة بالأرقام العربية.
// خانة التاريخ نفسها (input type=date) بتتعرض بشكل المتصفح (شهر/يوم في كروم الإنجليزي)،
// فبنكتب التاريخ بصيغتنا تحتها عشان محدش يقرا 12/26 على إنه يوم ١٢.
function scanDateText(date) {
  if (!date) return l('مفيش تاريخ — اختاره', 'No date yet, pick one');
  const [y, m, d] = date.split('-');
  // بنحوّل الأرقام لوحدينا بدل n()، لأن n() بتحط فاصل آلاف في السنة (٢٠٢٧ تطلع ٢٬٠٢٧)
  const digits = (v) => (state.lang === 'ar' ? String(v).replace(/[0-9]/g, (x) => '٠١٢٣٤٥٦٧٨٩'[Number(x)]) : String(v));
  return `${digits(Number(d))}/${digits(Number(m))}/${digits(y)}`;
}

// رسالة الصف: لو الاسم مش في قائمة المكونات بيظهر زرار "ضيفها زي ما هي" على طول
// (مش بعد ما يدوس ضيف ويفشل)، ولو هو خلاص اختارها بيبان إنها داخلة زي ما هي.
function scanRowMsgHtml(it, i) {
  const name = (it.name || '').trim();
  const unmatched = name ? !keysForName(name).length : false;
  if (it.error) return `<p class="scan-warn">${esc(it.error)}</p>`;
  if (it.forced) return `<p class="scan-warn soft">${icon('info', 13)} ${l('هتتدخل زي ما هي، من غير مطابقة لقائمة المكونات.', 'It will go in as written, not matched to the ingredient list.')}</p>`;
  if (unmatched) {
    return `<p class="scan-warn soft">${l('الاسم ده مش في قائمة المكونات.', 'Not in our ingredient list.')}
      <button type="button" class="scan-force" data-act="scan-force" data-i="${i}">${l('ضيفها زي ما هي', 'Add it as it is')}</button></p>`;
  }
  return '';
}

function scanRowHtml(it, i) {
  let basis;
  if (it.basis === 'unreadable') basis = `<span class="scan-basis unsure">${icon('info', 13)} ${l('التاريخ على العبوة مش مقروء — اكتبه بنفسك', 'The printed date is not readable, type it yourself')}</span>`;
  else if (it.confident && it.basis === 'package') basis = `<span class="scan-basis ok">${icon('check', 13)} ${l('من العبوة', 'From the package')}</span>`;
  else if (it.confident && it.basis === 'shelf-life') basis = `<span class="scan-basis est">${icon('clock', 13)} ${l('تقدير لمدة الصلاحية', 'Estimated shelf life')}</span>`;
  else basis = `<span class="scan-basis unsure">${icon('info', 13)} ${l('مش متأكد — حدد التاريخ بنفسك', 'Not sure, pick the date yourself')}</span>`;
  const qty = it.quantity === null || it.quantity === undefined ? '' : String(it.quantity);
  const unit = it.unit || 'pcs';
  const unitOptions = MANUAL_UNITS
    .map((u) => `<option value="${u}"${u === unit ? ' selected' : ''}>${l(UNIT_NAMES[u][0], UNIT_NAMES[u][1])}</option>`).join('');
  const warn = `<div class="scan-row-msg" data-msg-for="${i}">${scanRowMsgHtml(it, i)}</div>`;
  return `
    <li class="scan-row${it.error ? ' bad' : ''}">
      <div class="scan-row-main">
        <input class="scan-name" data-scan="name" data-i="${i}" value="${esc(it.name)}" placeholder="${l('اسم الأكل', 'Food name')}" aria-label="${l('اسم الأكل', 'Food name')}">
        <button type="button" class="scan-remove" data-act="scan-remove" data-i="${i}" aria-label="${l('امسح الصنف', 'Remove this item')}">${icon('close', 14)}</button>
      </div>
      <div class="scan-row-fields">
        <input class="scan-qty" data-scan="qty" data-i="${i}" inputmode="decimal" value="${esc(qty)}" placeholder="${l('الكمية', 'Qty')}" aria-label="${l('الكمية', 'Quantity')}">
        <select class="scan-unit" data-scan="unit" data-i="${i}" aria-label="${l('الوحدة', 'Unit')}">${unitOptions}</select>
        ${unit === 'pack' ? `<input class="scan-packkg" type="number" min="0" step="any" data-scan="packkg" data-i="${i}" inputmode="decimal" value="${esc(it.packKg || '')}" placeholder="${l('وزن العلبة (كجم)', 'Pack kg')}" aria-label="${l('وزن العلبة الواحدة بالكجم', 'Weight of one pack in kg')}">` : ''}
        <span class="scan-date-wrap">
          <input class="scan-expiry" type="date" data-scan="expiry" data-i="${i}" value="${esc(it.expiry)}" aria-label="${l('تاريخ الصلاحية', 'Expiry date')}">
          <span class="scan-date-ph${it.expiry ? ' has' : ''}" data-date-for="${i}">${it.expiry ? scanDateText(it.expiry) : 'dd/mm/yyyy'}</span>
        </span>
      </div>
      <div class="scan-row-foot">${basis}</div>
      ${warn}
    </li>`;
}

// بنعيد رسم الجزء بتاع الصورة بس، عشان باقي النموذج (الاسم والوزن اللي المستخدم كتبهم) ميتلمسش
function renderScan() {
  const box = document.getElementById('scan-block');
  if (box) box.innerHTML = scanBodyHtml();
}

// ---- قراءة الصورة وتصغيرها قبل الإرسال ----
function scanLoadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')); };
    img.src = url;
  });
}

async function scanPrepare(file) {
  const img = await scanLoadImage(file);
  const scale = Math.min(1, SCAN_MAX_SIDE / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0, w, h);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
  return dataUrl.slice(dataUrl.indexOf(',') + 1);
}

// رسالة كل خطأ بمعنى واضح، من غير ما نقول "حصل خطأ" ونسيب المستخدم تايه
function scanErrorText(code, status) {
  if (code === 'rate_limit') return l('قراءة الصور مستخدمة كتير دلوقتي. جرّب بعد شوية، أو ضيف الأصناف بإيدك.', 'Photo reading is busy right now. Try again in a while, or add the items by hand.');
  if (code === 'daily_limit') return l('الحصة المجانية لقراءة الصور خلصت النهارده. جرّب بكرة، أو ضيف الأصناف بإيدك.', "Today's free photo reading is used up. Try tomorrow, or add the items by hand.");
  if (code === 'busy' || status === 503) return l('موديلات جوجل المجانية مشغولة دلوقتي. جرّب تاني بعد دقيقة.', "Google's free models are busy right now. Try again in a minute.");
  if (code === 'no_items') return l('مقدرناش نلاقي أصناف أكل واضحة في الصورة. جرّب صورة أقرب وأوضح، أو ضيف الأصناف بإيدك.', "We couldn't find clear food items in this photo. Try a closer, sharper photo, or add the items by hand.");
  if (code === 'image_too_large') return l('الصورة كبيرة أوي. جرّب صورة أصغر.', 'That photo is too large. Try a smaller one.');
  if (code === 'bad_image' || code === 'bad_image_type') return l('الصورة دي مش مقروءة عندنا. جرّب صورة JPEG أو PNG.', 'We cannot read this image. Try a JPEG or PNG photo.');
  if (code === 'origin_not_allowed' || code === 'proxy_not_configured') return l('السيرفر مش مسموح للموقع ده. افتح اللينك الأونلاين.', 'The server does not allow this site. Open the online link.');
  return l(`مقدرناش نقرا الصورة (${code}). جرّب تاني أو ضيف الأصناف بإيدك.`, `We could not read the photo (${code}). Try again or add the items by hand.`);
}

async function scanSend(base64) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SCAN_TIMEOUT_MS);
  try {
    const res = await fetch(scanEndpoint(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: base64, mimeType: 'image/jpeg' }),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data || !Array.isArray(data.items)) {
      const code = (data && data.error) || `HTTP ${res.status}`;
      const err = new Error(scanErrorText(code, res.status));
      err.code = code;
      throw err;
    }
    return data.items;
  } catch (err) {
    if (err.name === 'AbortError') throw new Error(l('السيرفر خد وقت طويل. جرّب تاني.', 'The server took too long. Try again.'));
    if (!err.code) throw new Error(l('مقدرناش نوصل للسيرفر. اتأكد من النت، أو افتح اللينك الأونلاين.', 'We could not reach the server. Check your internet, or open the online link.'));
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

async function scanHandleFile(file) {
  if (!file) return;
  if (!/^image\//.test(file.type)) {
    state.scan = { ...state.scan, status: 'error', error: l('اختار صورة (JPEG أو PNG).', 'Choose an image (JPEG or PNG).') };
    renderScan();
    return;
  }
  if (file.size > SCAN_MAX_FILE) {
    state.scan = { ...state.scan, status: 'error', error: l('الصورة كبيرة أوي (أكبر من ١٥ ميجا). جرّب صورة أصغر.', 'That photo is too large (over 15 MB). Try a smaller one.') };
    renderScan();
    return;
  }
  state.scan = { status: 'reading', items: [], error: '', fileName: file.name || '', slow: false };
  renderScan();
  scanMarkSlow();
  try {
    const base64 = await scanPrepare(file);
    const items = await scanSend(base64);
    // كل صنف بيبدأ من غير أخطاء، والتاريخ بييجي من السيرفر (فاضي لو الموديل مش متأكد)
    state.scan = {
      status: 'review',
      fileName: file.name || '',
      error: '',
      items: items.map((it) => ({
        name: it.name || '',
        quantity: it.quantity === null || it.quantity === undefined ? '' : String(it.quantity),
        unit: it.unit || 'pcs',
        packKg: '',
        expiry: it.expiryDate || '',
        basis: it.basis || 'unsure',
        confident: !!it.confident,
        error: '',
      })),
    };
  } catch (err) {
    state.scan = { status: 'error', items: [], fileName: file.name || '', error: err.message || String(err), slow: false };
  }
  clearTimeout(scanSlowTimer);
  renderScan();
}

// ---- الأزرار والخانات ----
ACTIONS['scan-pick'] = () => {
  const input = document.getElementById('scan-file');
  if (input) input.click();
};
ACTIONS['scan-clear'] = () => { scanReset(); renderScan(); };
// "ضيفها زي ما هي": الصنف يدخل زي ما اتقرا، بتاريخه، من غير مطابقة لقائمة المكونات.
// بنسيب عليه علامة إنه جاي من صورة ومش متطابق، عشان يبان مش مخبّي.
// "ضيفها زي ما هي": بندخل الصنف على طول، بتاريخه، من غير مطابقة لقائمة المكونات.
// بنسيب عليه علامة إنه مش متطابق عشان يبان مش مخبّي. دوسة واحدة.
ACTIONS['scan-force'] = (el) => {
  const i = Number(el.dataset.i);
  const it = state.scan.items[i];
  if (!it) return;
  it.forced = true;
  if (!scanPushItem(it, 0)) { renderScan(); return; }
  const name = (it.name || '').trim();
  state.scan.items.splice(i, 1);
  saveAll();
  if (!state.scan.items.length) {
    scanReset();
    closeAddForm();
    renderApp();
    notify(l(`«${name}» اتضافت زي ما هي`, `"${name}" added as written`));
    return;
  }
  renderApp();
  renderScan();
  notify(l(`«${name}» اتضافت زي ما هي، ومعلّمة إنها مش في القائمة`, `"${name}" added as written and marked as not in the list`));
};

ACTIONS['scan-remove'] = (el) => {
  const i = Number(el.dataset.i);
  state.scan.items.splice(i, 1);
  if (!state.scan.items.length) { scanReset(); }
  renderScan();
};

// "ضيف لتلاجتي": بنتأكد من كل صنف الأول. لو فيه صنف ناقص، مفيش حاجة بتتضاف خالص
// (أوضح للمستخدم من إننا نضيف نص القائمة ونسيبه يخمّن الباقي).
// بنضيف صنف واحد من القائمة. بيرجع true لو دخل التلاجة فعلاً.
function scanPushItem(it, slot) {
  it.error = '';
  const name = (it.name || '').trim();
  if (!name) { it.error = l('اكتب اسم الأكل.', 'Type the food name.'); return false; }
  if (!it.forced && !keysForName(name).length) {
    it.error = l('الاسم ده مش في قائمة المكونات عندنا. عدّله، أو دوس "ضيفها زي ما هي" وتدخل زي ما هي.', 'This name is not in our ingredient list. Fix it, or tap "Add it as it is" to keep it as written.');
    return false;
  }
  if (!it.expiry) { it.error = l('حدد تاريخ الصلاحية.', 'Pick the expiry date.'); return false; }
  if (it.expiry < todayIso()) { it.error = l('التاريخ ده فات. اختار تاريخ من النهارده.', 'That date has passed. Pick today or later.'); return false; }
  const amount = parseNum(it.quantity);
  state.foods.push({
    id: Date.now() + slot,
    name,
    fromScan: true,
    unmatched: !!it.forced,
    packKg: it.unit === 'pack' ? (parseNum(it.packKg) || undefined) : undefined,
    quantity: '',
    qty: amount === null ? [1, 'auto'] : [amount, it.unit],
    est: amount === null,
    expiry: it.expiry,
    addedAt: isoAfter(0),
  });
  state.metrics.added += 1;
  return true;
}

// "ضيف لتلاجتي": بنتأكد من كل صنف. اللي تمام بيدخل، واللي محتاج تعديل بيفضل في القائمة متعلّم عليه.
ACTIONS['scan-add'] = () => {
  const items = state.scan.items;
  if (!items.length) return;
  const keep = [];
  let added = 0;
  items.forEach((it) => { if (scanPushItem(it, added)) added += 1; else keep.push(it); });
  saveAll();
  if (!keep.length) {
    scanReset();
    closeAddForm();
    renderApp();
    notify(l(`اتضافت ${itemsWord(added)} لتلاجتك`, `Added ${itemsWord(added)} to your fridge`));
    return;
  }
  state.scan.items = keep;
  renderApp();
  renderScan();
  notify(added
    ? l(`اتضافت ${itemsWord(added)}، وفاضل ${itemsWord(keep.length)} محتاج تعديل`, `Added ${itemsWord(added)}; ${itemsWord(keep.length)} still need fixing`)
    : l('مفيش حاجة اتضافت — راجع الأصناف المعلّمة', 'Nothing added yet, check the flagged items'));
};

// خانة الصورة + خانات القائمة (الاسم/الكمية/الوحدة/التاريخ)
document.getElementById('modal-root').addEventListener('change', (ev) => {
  if (ev.target && ev.target.id === 'scan-file') {
    const file = ev.target.files && ev.target.files[0];
    scanHandleFile(file);
  }
});
document.getElementById('modal-root').addEventListener('input', (ev) => {
  const field = ev.target && ev.target.dataset && ev.target.dataset.scan;
  if (!field) return;
  const i = Number(ev.target.dataset.i);
  const it = state.scan.items[i];
  if (!it) return;
  if (field === 'name') {
    it.name = ev.target.value;
    const msg = document.querySelector(`.scan-row-msg[data-msg-for="${i}"]`);
    if (msg) msg.innerHTML = scanRowMsgHtml(it, i);
  }
  if (field === 'qty') it.quantity = ev.target.value;
  if (field === 'packkg') it.packKg = ev.target.value;
  if (field === 'expiry') {
    it.expiry = ev.target.value;
    const label = document.querySelector(`.scan-date-ph[data-date-for="${i}"]`);
    if (label) {
      label.textContent = it.expiry ? scanDateText(it.expiry) : 'dd/mm/yyyy';
      label.classList.toggle('has', !!it.expiry);
    }
  }
  it.error = ''; // المستخدم عدّل: بنشيل رسالة الخطأ القديمة
});
document.getElementById('modal-root').addEventListener('change', (ev) => {
  const field = ev.target && ev.target.dataset && ev.target.dataset.scan;
  if (field !== 'unit') return;
  const it = state.scan.items[Number(ev.target.dataset.i)];
  if (it) it.unit = ev.target.value;
});
