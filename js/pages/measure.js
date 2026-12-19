// pages/measure.js - لوحة القياس: نافذتين متحركتين، كل واحدة ٢٨ يوم.
// كل رقم في الصفحة دي محسوب من سجل القرارات (state.log): استهلكته / رميته / تبرعت بيه.
// مفيش رقم ثابت مكتوب هنا، ومفيش تخزين جديد: بنقرأ نفس السجل اللي بيتسجل من أزرار التلاجة.
//
// الفكرة: "الآن" = آخر ٢٨ يوم، و"خط الأساس" = الـ٢٨ يوم اللي قبلهم بالظبط (نافذة متحركة،
// مش أول ٤ أسابيع من عمر الحساب). كل ما يوم يعدّي، النافذتين بيتزحزحوا مع بعض.
// الفرق بينهم بيوصف تغيّر اللي المستخدم سجّله (الوزن وعدد القرارات المسجلة)،
// ومش دليل إن الهدر الحقيقي قل: ممكن يكون سجل قرارات أقل. عشان كده عدد قرارات الرمي
// معروض جنب كل رقم، والمقارنة بتتسمى "أولية" لحد ما خط الأساس يكمل ٢٨ يوم.

const MEASURE_DAYS = 28;  // طول النافذة: ٤ أسابيع
const MEASURE_WEEKS = 8;  // بنعرض ٨ أسابيع: ٤ حالية + ٤ خط أساس

// عدد التبرعات بكلام عربي سليم: "تبرع واحد"، "تبرعين"، "٥ تبرعات"
const donationWord = (count) => countWord(count, ['تبرع واحد', 'تبرعين', 'تبرعات', 'تبرع'], ['donation', 'donations']);

// قيمة السطر بالجنيه: السعر اللي المستخدم كتبه بنفسه، أو سعر السوق لكيلو الفئة (تقديري)
const rowMoney = (r) => (r.price != null ? r.price : r.kg * pricePerKg(r.cat));
const rowCo2 = (r) => r.kg * co2PerKg(r.cat);

// السجل المستخدم: قرارات المستخدم الحقيقية، أو بيانات العرض التجريبي (لو فعّلها)
function measureRows() {
  const rows = state.measureDemo ? demoLog() : state.log;
  return rows.map((r) => ({
    ts: r.ts,
    kind: r.kind,
    kg: Number(r.kg) || 0,
    cat: r.cat || 'other',
    price: r.price == null || r.price === '' ? null : Number(r.price),
  }));
}

// كل أرقام نافذة زمنية واحدة [from, to)
function measureWindow(rows, from, to) {
  const w = { wastedKg: 0, wastedCount: 0, savedKg: 0, rescuedKg: 0, rescuedCount: 0, money: 0, co2: 0, allPriced: true, byCat: {}, days: new Set() };
  rows.forEach((r) => {
    if (r.ts < from || r.ts >= to) return;
    w.days.add(isoOf(r.ts));
    if (r.kind === 'wasted') {
      w.wastedKg += r.kg;
      w.wastedCount += 1;
      w.money += rowMoney(r);
      if (r.price == null && r.kg > 0) w.allPriced = false; // فيه سعر متقدّر، فالكارت بياخد ≈
      w.co2 += rowCo2(r);
      const c = w.byCat[r.cat] || (w.byCat[r.cat] = { wastedKg: 0, money: 0, co2: 0, count: 0 });
      c.wastedKg += r.kg; c.money += rowMoney(r); c.co2 += rowCo2(r); c.count += 1;
    } else if (r.kind === 'rescued') {
      w.rescuedKg += r.kg;
      w.rescuedCount += 1;
    } else {
      w.savedKg += r.kg;
    }
  });
  return w;
}

// كل بيانات اللوحة مرة واحدة
function measureModel() {
  const rows = measureRows();
  const now = Date.now();
  const day = DAY_MS;
  const curFrom = now - MEASURE_DAYS * day;
  const baseFrom = now - 2 * MEASURE_DAYS * day;
  const current = measureWindow(rows, curFrom, now);
  const baseline = measureWindow(rows, baseFrom, curFrom);
  // الأسابيع (0 = الأسبوع الحالي، 7 = الأقدم)
  const weeks = Array.from({ length: MEASURE_WEEKS }, (_, i) => {
    const to = now - i * 7 * day;
    const w = measureWindow(rows, to - 7 * day, to);
    return { wasted: w.wastedKg, rescued: w.rescuedKg, base: i >= 4 };
  });
  // أول قرار مسجل: منه بنعرف هل عندنا ٤ أسابيع "خط أساس" كاملة ولا لسه
  const firstTs = rows.reduce((min, r) => (r.ts < min ? r.ts : min), now);
  const baseDays = Math.max(0, Math.min(MEASURE_DAYS, Math.round((now - MEASURE_DAYS * day - firstTs) / day)));
  return { rows, current, baseline, weeks, baseDays, ready: baseline.wastedCount > 0 && baseDays >= 7 };
}

// نسبة التغيير بين خط الأساس والآن (سالب = أحسن: رمينا أقل)
function measureDelta(base, cur) {
  if (base <= 0) return null;
  return (cur - base) / base;
}

// ---- البيانات التجريبية: للعرض بس، وبتتولد في الذاكرة ومبتلمسش بيانات المستخدم ----
// (بتظهر ورا تحذير واضح إنها مثال، والزرار بيرجّع بياناته الحقيقية)
function demoLog() {
  const seedCats = ['veg', 'veg', 'veg', 'fruit', 'fruit', 'dairy', 'grain', 'chicken', 'egg', 'meat'];
  let s = 20261219; // مولّد أرقام ثابت: نفس الأرقام كل مرة
  const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const out = [];
  const now = Date.now();
  for (let d = 55; d >= 0; d--) {
    // الأسبوع الأول (خط الأساس) فيه هدر أكتر، والأسابيع الأخيرة أحسن: تحسّن تدريجي حقيقي
    const progress = (55 - d) / 55;                       // 0 -> 1
    const decisions = 2 + Math.round(rnd() * 3);          // ٢-٥ قرارات في اليوم
    for (let k = 0; k < decisions; k++) {
      const cat = seedCats[Math.floor(rnd() * seedCats.length)];
      const kg = Math.round((0.15 + rnd() * 1.1) * 100) / 100;
      const ts = now - d * DAY_MS - Math.floor(rnd() * DAY_MS);
      const wasteChance = 0.55 - 0.33 * progress;         // ٥٥٪ هدر في الأول، ٢٢٪ في الآخر
      const kind = rnd() < wasteChance ? 'wasted' : 'saved';
      out.push({ ts, kind, kg, cat, price: rnd() < 0.4 ? Math.round(kg * pricePerKg(cat)) : null });
    }
  }
  // تبرعات محفوظة في آخر أسبوعين
  for (let i = 0; i < 4; i++) {
    out.push({ ts: now - (2 + i * 3) * DAY_MS, kind: 'rescued', kg: Math.round((0.4 + rnd()) * 100) / 100, cat: i % 2 ? 'veg' : 'fruit', price: null });
  }
  return out.sort((a, b) => a.ts - b.ts);
}

// ---- الكروت ----
function kpiCard(cls, iconName, label, value, unit, sub, badge) {
  return card(`impact-card measure-kpi ${cls || ''}`, `<span>${icon(iconName)}</span><div>
    <small>${label}</small><strong>${value} <em>${unit}</em></strong><p>${sub}</p>${badge || ''}</div>`);
}

// شريط التغيير: "أقل ٤٢٪ عن خط الأساس" بالأخضر، أو "أكتر" بالأحمر
function deltaBadge(delta, base, cur) {
  if (delta === null) return '';
  const up = delta > 0;
  const pct = `${n(Math.abs(Math.round(delta * 100)))}%`;
  const txt = Math.abs(delta) < 0.005
    ? l('زي خط الأساس تقريبًا', 'about the same as baseline')
    : up ? l(`أكتر ${pct} من خط الأساس`, `${pct} more than baseline`)
      : l(`أقل ${pct} من خط الأساس`, `${pct} less than baseline`);
  return `<span class="delta ${up ? 'up' : 'down'}">${icon(up ? 'arrow' : 'check', 13)}${txt}</span>`;
}

function measureDashboardHtml() {
  const m = measureModel();
  const empty = m.rows.length === 0;
  const banner = state.measureDemo ? `<div class="measure-banner">
      ${icon('info', 17)}<div><strong>${l('وضع العرض: الأرقام دي مثال جاهز', 'Demo mode: these numbers are a sample')}</strong>
      <p>${l('عشان تشوف اللوحة من غير ما تستنى ٤ أسابيع. مفيش حاجة منها متسجلة على جهازك.', 'So you can see the dashboard without waiting 4 weeks. None of it is saved on your device.')}</p></div>
      <button class="ghost-button" data-act="measure-demo">${l('رجّع بياناتي', 'Use my data')}</button></div>` : '';

  if (empty) {
    return `
      ${pageHead(l('القياس قبل التوقع', 'Measure first'), l('لوحة قياس الهدر', 'Waste measurement dashboard'), l('مقارنة ٤ أسابيع بخط الأساس: كام كجم اترمى، بكام، وكام كربون.', 'Four weeks against your baseline: how many kg were thrown, what they cost, and the carbon.'))}
      ${banner}
      ${card('empty', `${icon('chart', 46)}<h2>${l('لسه مفيش قرارات متسجلة', 'No decisions logged yet')}</h2>
        <p>${l('اللوحة بتتحسب من أزرار "استهلكته" و"رميته" و"تبرعت بيه" في تلاجتك. ضيف أكل وسجّل أول قرار، وكل ما تسجل أكتر الأرقام تبقى أدق.', 'The dashboard is computed from the "Used it", "Threw it" and "Donated it" buttons in your fridge. Add food and log your first decision; the more you log, the more exact the numbers.')}</p>
        <div class="measure-empty-actions">
          <button class="primary-button" data-act="go" data-page="fridge">${icon('plus')}${l('افتح تلاجتي', 'Open my fridge')}</button>
          <button class="ghost-button" data-act="measure-demo">${l('شوف اللوحة ببيانات مثال', 'See it with sample data')}</button>
        </div>`)}`;
  }

  const dWaste = measureDelta(m.baseline.wastedKg, m.current.wastedKg);
  const dMoney = measureDelta(m.baseline.money, m.current.money);
  const dCo2 = measureDelta(m.baseline.co2, m.current.co2);
  const peak = Math.max(...m.weeks.map((w) => Math.max(w.wasted, w.rescued)), 0.1);

  const bars = m.weeks.slice().reverse().map((w, i) => {
    const weekNo = m.weeks.length - i;
    return `<div class="bar-group measure-bar ${w.base ? 'base' : 'now'}">
      <div class="bars"><i class="wasted" style="height:${Math.max(2, (w.wasted / peak) * 78)}%"></i><i class="rescued" style="height:${Math.max(2, (w.rescued / peak) * 78)}%"></i></div>
      <small>${l('أسبوع', 'Week')} ${n(weekNo)}</small></div>`;
  }).join('');

  // جدول الفئات: خط الأساس مقابل الآن، لكل نوع أكل
  const cats = Object.keys({ ...m.baseline.byCat, ...m.current.byCat })
    .map((c) => ({ cat: c, base: (m.baseline.byCat[c] || { wastedKg: 0, money: 0, co2: 0 }), now: (m.current.byCat[c] || { wastedKg: 0, money: 0, co2: 0 }) }))
    .sort((a, b) => b.now.wastedKg - a.now.wastedKg);
  const catRows = cats.map((r) => {
    const d = measureDelta(r.base.wastedKg, r.now.wastedKg);
    const arrow = d === null ? '—' : d > 0.005 ? '▲' : d < -0.005 ? '▼' : '=';
    return `<div class="factor-row measure-row">
      <span>${catLabel(r.cat)}</span>
      <span>${kgFmt(r.base.wastedKg)}</span>
      <span>${kgFmt(r.now.wastedKg)}</span>
      <span class="${d === null ? '' : d > 0.005 ? 'up' : d < -0.005 ? 'down' : ''}">${arrow} ${d === null ? '' : n(Math.abs(Math.round(d * 100))) + '%'}</span>
      <span>${r.now.money > 0 ? '≈ ' : ''}${moneyFmt(r.now.money)}</span>
      <span>${n(r.now.co2, 1)}</span></div>`;
  }).join('');

  // المقارنة محتاجة شرطين مع بعض: ٧ أيام على الأقل، وقرار رمي واحد على الأقل في نافذة خط الأساس.
  // لو النافذة كاملة ومفيش فيها ولا رمي، الرسالة لازم تقول الحاجة الناقصة فعلًا، مش إنها محتاجة ٤ أسابيع.
  const fullBaselineNoThrow = m.baseDays >= MEASURE_DAYS && m.baseline.wastedCount === 0;
  const collecting = !m.ready ? (fullBaselineNoThrow ? `<div class="measure-collect">
      ${icon('info', 18)}<div><strong>${l('مفيش قرار رمي في خط الأساس', 'No throws logged in your baseline')}</strong>
      <p>${l('الأربع أسابيع اللي قبل كده مفيهاش ولا قرار رمي متسجل، فمفيش رقم نقارن بيه لسه. المقارنة بتظهر أول ما يتسجل قرار رمي واحد على الأقل في النافذة دي. الأرقام اللي تحت بتاعت آخر ٤ أسابيع بس.', 'Your earlier 4 weeks have no logged throw, so there is nothing to compare against yet. The comparison appears once at least one throw is logged in that window. The numbers below cover the last 4 weeks only.')}</p></div></div>`
    : `<div class="measure-collect">
      ${icon('clock', 18)}<div><strong>${l('خط الأساس لسه بيتكوّن', 'Your baseline is still forming')}</strong>
      <p>${l(`اللوحة محتاجة ٤ أسابيع من القرارات عشان المقارنة تبقى عادلة. عندك ${n(m.baseDays)} من ${n(MEASURE_DAYS)} يوم. الأرقام اللي تحت بتاعت آخر ٤ أسابيع بس.`, `The dashboard needs 4 weeks of decisions for a fair comparison. You have ${n(m.baseDays)} of ${n(MEASURE_DAYS)} days. The numbers below cover the last 4 weeks only.`)}</p>
      <div class="measure-progress"><i style="width:${Math.round((m.baseDays / MEASURE_DAYS) * 100)}%"></i></div></div></div>`)
    : m.baseDays < MEASURE_DAYS ? `<div class="measure-collect">
      ${icon('info', 18)}<div><strong>${l('مقارنة أولية', 'Preliminary comparison')}</strong>
      <p>${l(`عندك ${n(m.baseDays)} يوم بس من ${n(MEASURE_DAYS)} في خط الأساس، فالمقارنة دي أولية وبتتحسن كل يوم بتسجل فيه.`, `You have only ${n(m.baseDays)} of ${n(MEASURE_DAYS)} days in the baseline, so this comparison is preliminary and gets better with every day you log.`)}</p>
      <div class="measure-progress"><i style="width:${Math.round((m.baseDays / MEASURE_DAYS) * 100)}%"></i></div></div></div>` : '';

  // تنبيه ثابت: الأرقام من السجل، والمقارنة بتتأثر بعدد القرارات
  const methodNote = `<p class="measure-note">${icon('info', 14)} ${l('الأرقام دي من اللي إنت سجلته، مش قياس للهدر الحقيقي. لو عدد القرارات اللي سجلتها في آخر ٤ أسابيع أقل من الأول، جزء من الفرق ممكن يكون بسبب إنك سجلت أقل مش إنك رميت أقل — عشان كده بنعرض عدد قرارات الرمي جنب كل رقم.', 'These numbers come from what you logged, not from a measurement of real waste. If you logged fewer decisions in the last 4 weeks than in the baseline, part of the difference may be fewer logs rather than less waste, which is why the number of throw decisions is shown next to each figure.')}</p>`;

  return `
    ${pageHead(l('القياس قبل التوقع', 'Measure first'), l('لوحة قياس الهدر', 'Waste measurement dashboard'),
      l('آخر ٤ أسابيع = وضعك دلوقتي، والـ٤ أسابيع اللي قبلها = خط الأساس. كل رقم محسوب من قراراتك المسجلة، مش من قياس فعلي للهدر.', 'The last 4 weeks are where you are now, and the 4 weeks before them are your baseline. Every number comes from the decisions you logged, not from a measurement of real waste.'),
      state.measureDemo ? '' : `<button class="ghost-button" data-act="measure-demo">${l('بيانات مثال', 'Sample data')}</button>`)}
    ${banner}
    ${collecting}
    <div class="measure-kpis">
      ${kpiCard('waste', 'trash', l('اترمى في آخر ٤ أسابيع', 'Thrown away, last 4 weeks'), kgFmt(m.current.wastedKg), l('كجم', 'kg'), l(`من ${n(m.current.wastedCount)} قرار رمي`, `from ${n(m.current.wastedCount)} throw decisions`), deltaBadge(dWaste))}
      ${kpiCard('', 'chart', l('خط الأساس (٤ أسابيع قبله)', 'Baseline (4 weeks before)'), kgFmt(m.baseline.wastedKg), l('كجم', 'kg'), l(`من ${n(m.baseline.wastedCount)} قرار رمي`, `from ${n(m.baseline.wastedCount)} throw decisions`))}
      ${kpiCard('money', 'wallet', l('فلوس اترمت في آخر ٤ أسابيع', 'Money thrown away, last 4 weeks'), `${m.current.allPriced ? '' : '≈ '}${moneyFmt(m.current.money)}`, l('جنيه EGP', 'EGP'), l('سعرك لو كتبته، أو سعر السوق للكيلو (تقديري)', 'Your typed price, or the market price per kg (estimate)'), deltaBadge(dMoney))}
      ${kpiCard('waste', 'globe', l('كربون الأكل اللي اترمى', 'Carbon in the food thrown'), `≈ ${n(m.current.co2, 1)}`, l('كجم CO₂', 'kg CO₂'), l('وزن كل صنف × كربون كيلو فئته', 'each item weight × the CO2 per kg of its group'), deltaBadge(dCo2))}
    </div>
    ${methodNote}

    ${card('rescue-card measure-rescue', `<span class="measure-rescue-icon">${icon('send')}</span>
      <div><h3>${l('اتبرع بدل ما ترمي', 'Donate instead of throwing')}</h3>
      <p>${l(`أنقذت ${kgFmt(m.current.rescuedKg)} كجم من الرمي في آخر ٤ أسابيع (${donationWord(m.current.rescuedCount)}). الأكل اللي بيتبرع بيتحسب هنا بدل ما يتحسب هدر.`, `You rescued ${kgFmt(m.current.rescuedKg)} kg from the bin in the last 4 weeks (${donationWord(m.current.rescuedCount)}). Donated food counts here instead of as waste.`)}</p></div>
      <button class="primary-button" data-act="go" data-page="fridge">${l('افتح التلاجة واختار صنف', 'Open the fridge and pick an item')} ${icon('arrow', 16)}</button>`)}

    ${card('chart-card', `
      <div class="card-heading"><div><h2>${l('الهدر أسبوع بأسبوع', 'Waste week by week')}</h2><p>${l('الأعمدة البنية = اترمى، الأخضر = اتبرع بيه', 'Brown bars = thrown away, green = donated')}</p></div><span>${l('آخر ٨ أسابيع', 'Last 8 weeks')}</span></div>
      <div class="bar-chart measure-chart">${bars}</div>
      <div class="chart-legend"><span><i class="wasted"></i> ${l('اترمى', 'Wasted')}</span><span><i class="rescued"></i> ${l('اتبرع بيه', 'Donated')}</span><span><i class="base"></i> ${l('خط الأساس', 'Baseline')}</span></div>`)}

    ${card('sources-card', `
      <h2>${l('الهدر حسب نوع الأكل', 'Waste by food group')}</h2>
      <p>${l('آخر ٤ أسابيع مقابل خط الأساس. الفئة اللي فيها أكبر رقم هي أول حاجة تصلحها.', 'Last 4 weeks against the baseline. The group with the biggest number is the first thing to fix.')}</p>
      <div class="factor-table measure-table">
        <div class="factor-row head"><span>${l('الفئة', 'Group')}</span><span>${l('خط الأساس', 'Baseline')}</span><span>${l('الآن', 'Now')}</span><span>${l('التغيير', 'Change')}</span><span>${l('جنيه', 'EGP')}</span><span>${l('CO2', 'CO2')}</span></div>
        ${catRows}
      </div>
      <p class="muted">${l('الوحدات: كجم للهدر، جنيه للفلوس (تقديري لو السعر مش مكتوب)، كجم CO2. الأرقام من سجلك إنت، مش متوسطات.', 'Units: kg for waste, EGP for money (an estimate when no price was typed), kg CO2. The numbers come from your own log, not averages.')}</p>
      <p class="muted">${l('مصادر معامل الكربون والأسعار:', 'Sources for the carbon and price factors:')} <a href="${IMPACT_SOURCES[0].url}" target="_blank" rel="noopener noreferrer">Our World in Data</a> · <a href="${IMPACT_SOURCES[1].url}" target="_blank" rel="noopener noreferrer">Numbeo</a></p>`)}`;
}

ACTIONS['measure-view'] = (el) => { state.measureView = el.dataset.v; renderApp(); };
ACTIONS['measure-demo'] = () => { state.measureDemo = !state.measureDemo; renderApp(); };
