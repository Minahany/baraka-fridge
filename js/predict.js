// predict.js - توقع الهدر.
// الفكرة بسيطة ومش سحر: الموقع بيسجّل كل مرة بتقول "استهلكته" أو "رميته".
// بنشوف في آخر ٤ أسابيع: من كل اللي سجلته في فئة معينة (خضار، ألبان...) قد إيه اترمى؟
// دي "نسبة الهدر" بتاعتك في الفئة دي. بعدين بنبص على تلاجتك دلوقتي:
// الأصناف اللي صلاحيتها خلصت أو هتخلص خلال ٧ أيام، وزنها × نسبة الهدر = اللي متوقع يترمي.

const PREDICT_WINDOW_DAYS = 7;   // بنتوقع الأسبوع الجاي
const HISTORY_DAYS = 28;         // بنبص على آخر ٤ أسابيع
const MIN_HISTORY_ENTRIES = 3;   // أقل عدد قرارات (استهلكته/رميته) عشان التوقع يبقى له معنى

// فئة الصنف (خضار، ألبان...) من أول مفتاح معروف في جدول المكونات
function foodCat(food) {
  const keys = keysForName(food.name || '');
  for (const k of keys) if (ingredients[k] && ingredients[k].cat) return ingredients[k].cat;
  return 'other';
}

// بنجمع اللي اتوفّر واللي اترمى في آخر ٤ أسابيع: لكل فئة ولكل الموقع
function wasteHistory() {
  const since = Date.now() - HISTORY_DAYS * DAY_MS;
  const rows = state.log.filter((x) => x.ts >= since);
  const byCat = {};
  const total = { saved: 0, wasted: 0 };
  rows.forEach((x) => {
    const cat = x.cat || 'other';
    if (!byCat[cat]) byCat[cat] = { saved: 0, wasted: 0 };
    // التبرع (rescued) مش قرار "استهلكته" ولا "رميته": بيخرج من حساب نسبة الهدر خالص
    if (x.kind === 'wasted') { byCat[cat].wasted += x.kg; total.wasted += x.kg; }
    else if (x.kind === 'saved') { byCat[cat].saved += x.kg; total.saved += x.kg; }
  });
  const decisions = rows.filter((x) => x.kind === 'saved' || x.kind === 'wasted');
  return { rows: decisions, byCat, total, count: decisions.length };
}

// نسبة الهدر في فئة: من كل اللي سجلته فيها، قد إيه اترمى؟ (من 0 لـ 1)
// لو مفيش تاريخ للفئة دي، بنستخدم نسبة الموقع كله.
function wasteRate(cat, h) {
  const c = h.byCat[cat];
  if (c && c.saved + c.wasted > 0) return c.wasted / (c.saved + c.wasted);
  if (h.total.saved + h.total.wasted > 0) return h.total.wasted / (h.total.saved + h.total.wasted);
  return 0;
}

// التوقع نفسه
function predictWaste() {
  const h = wasteHistory();
  const atRisk = sortedFoods().filter((f) => daysLeft(f.expiry) <= PREDICT_WINDOW_DAYS);
  const byCat = {};
  let kg = 0;
  atRisk.forEach((food) => {
    const cat = foodCat(food);
    const rate = wasteRate(cat, h);
    const itemKg = foodKg(food);
    if (!byCat[cat]) byCat[cat] = { kg: 0, allKg: 0, rate, items: [] };
    byCat[cat].allKg += itemKg;
    byCat[cat].kg += itemKg * rate;
    byCat[cat].items.push(food);
    kg += itemKg * rate;
  });
  const weekAgo = Date.now() - 7 * DAY_MS;
  const lastWeek = state.log.filter((x) => x.kind === 'wasted' && x.ts >= weekAgo).reduce((s, x) => s + x.kg, 0);
  const cats = Object.entries(byCat).sort((a, b) => b[1].kg - a[1].kg);
  return {
    enough: h.count >= MIN_HISTORY_ENTRIES && h.total.saved + h.total.wasted > 0,
    count: h.count,
    kg: round3(kg),
    cats,
    atRisk,
    lastWeek: round3(lastWeek),
    rate: h.total.saved + h.total.wasted > 0 ? h.total.wasted / (h.total.saved + h.total.wasted) : 0,
    history: h,
  };
}

// ---- الكارت اللي فوق صفحة التلاجة ----
const catLabel = (cat) => (catNames[cat] ? catNames[cat][state.lang === 'ar' ? 0 : 1] : l('أخرى', 'Other'));
// "الخضار" بدل "خضار" لما الكلمة تيجي في وسط الجملة
const catThe = (cat) => (state.lang === 'ar' ? `ال${catLabel(cat)}` : catLabel(cat).toLowerCase());
const pct = (rate) => `${n(Math.round(rate * 100))}%`;

function predictCardHtml(pred) {
  // 1) لسه مفيش تاريخ كفاية: بنقول كده بصراحة بدل ما نطلّع رقم من الهوا
  if (!pred.enough) {
    const done = Math.min(pred.count, MIN_HISTORY_ENTRIES);
    return card('predict-card learning', `
      <div class="predict-icon">${icon('chart', 20)}</div>
      <div class="predict-body">
        <span class="eyebrow">${l('توقع الأسبوع الجاي', 'Next week prediction')}</span>
        <h3>${l('لسه محتاج بيانات منك', 'I still need data from you')}</h3>
        <p>${l(`سجّل ${n(MIN_HISTORY_ENTRIES)} قرارات على الأقل ("استهلكته" أو "رميته") وأنا أحسبلك توقع الأسبوع الجاي.`, `Log at least ${MIN_HISTORY_ENTRIES} decisions ("Used it" or "Threw it") and I will predict next week for you.`)}</p>
        <div class="predict-progress"><i style="width:${(done / MIN_HISTORY_ENTRIES) * 100}%"></i></div>
        <small>${l(`${n(done)} من ${n(MIN_HISTORY_ENTRIES)}`, `${done} of ${MIN_HISTORY_ENTRIES}`)}</small>
      </div>`);
  }

  // 2) مفيش حاجة في الخطر
  if (!pred.atRisk.length || pred.kg < 0.05) {
    return card('predict-card calm', `
      <div class="predict-icon">${icon('leaf', 20)}</div>
      <div class="predict-body">
        <span class="eyebrow">${l('توقع الأسبوع الجاي', 'Next week prediction')}</span>
        <h3>${l('مفيش خطر واضح الأسبوع ده', 'No clear risk this week')}</h3>
        <p>${l('مفيش حاجة في تلاجتك قربت تبوظ. كمّل كده.', 'Nothing in your fridge is close to spoiling. Keep it up.')}</p>
        <p class="predict-why">${l(`نسبة الهدر بتاعتك في آخر ٤ أسابيع ${pct(pred.rate)}.`, `Your waste rate over the last 4 weeks is ${pct(pred.rate)}.`)}</p>
      </div>`);
  }

  // 3) فيه توقع
  const top = pred.cats[0];
  const topCat = top[0];
  const topItems = top[1].items.slice(0, 3).map((f) => esc(displayName(f)));
  const why = l(
    `في آخر ٤ أسابيع رميت ${pct(top[1].rate)} من اللي سجلته في فئة ${catThe(topCat)}، وعندك ${kgFmt(top[1].allKg)} كجم منها هتبوظ خلال ${n(PREDICT_WINDOW_DAYS)} أيام.`,
    `In the last 4 weeks you threw away ${pct(top[1].rate)} of what you logged in the ${catThe(topCat)} group, and ${kgFmt(top[1].allKg)} kg of it expires within ${PREDICT_WINDOW_DAYS} days.`,
  );
  const planCats = pred.cats.filter(([, v]) => v.kg >= 0.01);

  const plan = state.predictOpen ? `
    <div class="predict-plan">
      <div class="plan-col">
        <h4>${l('خطة الأسبوع', 'The plan for this week')}</h4>
        <ul>${planCats.map(([cat, v]) => `<li>${icon('wallet', 15)}<span>${l(`قلل ${kgFmt(v.kg)} كجم من ${catThe(cat)} الأسبوع الجاي`, `Buy ${kgFmt(v.kg)} kg less ${catThe(cat)} next week`)}</span></li>`).join('')}</ul>
      </div>
      <div class="plan-col">
        <h4>${l('استخدم الأول', 'Use these first')}</h4>
        <ul>${pred.atRisk.slice(0, 5).map((f) => `<li>${icon('clock', 15)}<span>${esc(displayName(f))} — ${statusFor(f).label}</span></li>`).join('')}</ul>
      </div>
      <button class="link-button" data-act="filter" data-v="urgent">${l('اعرض اللي محتاج يتلحق', 'Show what needs attention')}</button>
    </div>` : '';

  return card('predict-card', `
    <div class="predict-icon">${icon('chart', 20)}</div>
    <div class="predict-body">
      <span class="eyebrow">${l('توقع الأسبوع الجاي', 'Next week prediction')}</span>
      <h3>${l(`متوقع ترمي حوالي ${kgFmt(pred.kg)} كجم`, `You will probably throw away about ${kgFmt(pred.kg)} kg`)}</h3>
      <p>${l(`أكتر حاجة في الخطر: ${topItems.join(' و ')}`, `Most at risk: ${topItems.join(', ')}`)}</p>
      <p class="predict-why">${why}</p>
      ${pred.lastWeek > 0 ? `<small class="predict-last">${l(`الأسبوع اللي فات رميت ${kgFmt(pred.lastWeek)} كجم.`, `Last week you threw away ${kgFmt(pred.lastWeek)} kg.`)}</small>` : ''}
    </div>
    <button class="primary-button predict-btn" data-act="predict-plan">${l('قلل الكمية', 'Reduce the amount')}</button>
    ${plan}`);
}

// "قلل الكمية" بتفتح خطة صغيرة: كل فئة، قد إيه نقلل شراءها، وإيه اللي نستخدمه الأول
ACTIONS['predict-plan'] = () => { state.predictOpen = !state.predictOpen; renderApp(); };
