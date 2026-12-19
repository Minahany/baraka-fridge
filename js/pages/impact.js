// pages/impact.js - the numbers: food saved, money, food wasted, its CO2, 4-week chart, sources.

// قيمة صنف بالجنيه: السعر اللي المستخدم كتبه، أو تقدير من سعر السوق لكيلو الفئة دي
function logValue(entry) {
  if (entry.price != null) return entry.price;
  return entry.kg * pricePerKg(entry.cat);
}
// مجموع حاجة في السجل (saved / wasted)
const logSum = (kind, fn) => state.log.filter((x) => x.kind === kind).reduce((s, x) => s + fn(x), 0);

function pageImpact() {
  // التبويبين: لوحة القياس (الجديدة) وملخص الأثر (اللي كان موجود)
  const tabs = `<div class="measure-tabs">
    <button class="${state.measureView === 'dash' ? 'active' : ''}" data-act="measure-view" data-v="dash">${l('لوحة القياس', 'Measurement')}</button>
    <button class="${state.measureView === 'summary' ? 'active' : ''}" data-act="measure-view" data-v="summary">${l('ملخص الأثر', 'Impact summary')}</button></div>`;
  return `<div class="page">${tabs}${state.measureView === 'dash' ? measureDashboardHtml() : impactSummaryHtml()}</div>`;
}

// ملخص الأثر: نفس المحتوى اللي كان في الصفحة قبل لوحة القياس
function impactSummaryHtml() {
  const m = state.metrics;
  // 4 weeks: for each week add up the kg saved and the kg wasted from the log
  const weekMs = 7 * DAY_MS;
  const weeks = [3, 2, 1, 0].map((ago) => {
    const end = Date.now() - ago * weekMs;
    const inWeek = state.log.filter((x) => x.ts <= end && x.ts > end - weekMs);
    const sum = (kind) => inWeek.filter((x) => x.kind === kind).reduce((s, x) => s + x.kg, 0);
    return { saved: sum('saved'), wasted: sum('wasted') };
  });
  const peak = Math.max(...weeks.flatMap((w) => [w.saved, w.wasted]), 0.1); // tallest bar = 100%
  const active = m.consumed + m.wasted > 0;
  const good = m.savedKg >= m.wastedKg;
  const bars = weeks.map((w, i) => `<div class="bar-group"><div class="bars"><i style="height:${Math.max(2, (w.saved / peak) * 78)}%"></i><i class="wasted" style="height:${Math.max(2, (w.wasted / peak) * 78)}%"></i></div><small>${l('أسبوع', 'Week')} ${n(i + 1)}</small></div>`).join('');
  const title = !active ? l('ابدأ وسجّل أول إنجاز', 'Log your first win') : good ? l('أنت ماشي صح', "You're on the right track") : l('نقدر نتحسن سوا', 'We can improve together');

  // الفلوس: اللي وفّرته = الأسعار اللي كتبها بنفسه (رقم مضبوط).
  // واللي ضاع = تقدير بسعر السوق للكيلو، عشان مش كل صنف ليه سعر مكتوب (ومكتوب جنبه إنه تقدير).
  const wastedMoney = logSum('wasted', logValue);
  const co2Wasted = logSum('wasted', (x) => x.kg * co2PerKg(x.cat));
  const co2Saved = logSum('saved', (x) => x.kg * co2PerKg(x.cat));
  const treeYears = co2Wasted / TREE_KG_CO2_YEAR;
  const carKm = co2Wasted / CAR_KG_CO2_KM;
  // لو الرقم صغير جدًا بنقوله بالأيام بدل "٠٫٠٥ سنة" عشان يبان مفهوم
  const nothing = co2Wasted < 0.05;
  const treeText = nothing ? l('لسه مفيش', 'nothing yet') : treeYears >= 1 ? n(treeYears, 1) : n(Math.round(treeYears * 365));
  const treeUnit = nothing ? l('لسه مفيش حاجة تتحسب', 'nothing to count yet')
    : treeYears >= 1 ? l('سنة عشان شجرة واحدة تشفط نفس الكمية (في المتوسط)', 'years for one tree to absorb the same (on average)')
      : l('يوم عشان شجرة واحدة تشفط نفس الكمية (في المتوسط)', 'days for one tree to absorb the same (on average)');

  return `
    ${pageHead(l('كل لقمة بتفرق', 'Every bite counts'), l('تأثيرك لحد النهارده', 'Your impact so far'), l('أرقام صغيرة منك بتعمل فرق كبير لميزانيتك ولكوكبنا.', 'Small numbers from you make a big difference to your budget and our planet.'))}
    <div class="impact-stats">
      ${card('impact-card featured', `<span>${icon('leaf')}</span><div><small>${l('أكل وفّرته', 'Food saved')}</small><strong>${kgFmt(m.savedKg)} <em>${l('كجم', 'kg')}</em></strong><p>${l(`يعادل تقريبًا ${n(Math.round(m.savedKg / MEAL_KG))} وجبة`, `About ${n(Math.round(m.savedKg / MEAL_KG))} meals`)}</p></div>`)}
      ${card('impact-card', `<span class="money">${icon('wallet')}</span><div><small>${l('فلوس وفّرتها', 'Money saved')}</small><strong>${moneyFmt(m.savedMoney)} <em>${l('جنيه', 'EGP')}</em></strong><p>${l('من أول استخدام للموقع', 'since you started')}</p></div>`)}
      ${card('impact-card', `<span class="waste-icon">${icon('trash')}</span><div><small>${l('أكل اترمى', 'Food wasted')}</small><strong>${kgFmt(m.wastedKg)} <em>${l('كجم', 'kg')}</em></strong><p>${l('هدفنا نخليها صفر', 'Our goal is zero')}</p></div>`)}
      ${card('impact-card', `<span class="waste-icon">${icon('wallet')}</span><div><small>${l('فلوس ضاعت (تقديري)', 'Money lost (estimate)')}</small><strong>${wastedMoney > 0 ? '≈ ' : ''}${moneyFmt(wastedMoney)} <em>${l('جنيه', 'EGP')}</em></strong><p>${l('بسعر السوق للكيلو', 'at the market price per kg')}</p></div>`)}
    </div>

    <div class="carbon-card card">
      <div class="carbon-head">
        <span class="carbon-icon">${icon('globe', 22)}</span>
        <div><span class="eyebrow">${l('بصمة الكربون', 'Carbon footprint')}</span>
        <h2>${l('الأكل اللي رميته = ', 'The food you wasted = ')}<b>${kgFmt(co2Wasted)} ${l('كجم CO2', 'kg CO2')}</b></h2>
        <p>${l('ده الغاز اللي كان بيتطلع عشان الأكل ده يتزرع ويتطبخ ويتنقل، وبعدين اترمى.', 'That is the gas emitted to grow, cook and move that food, which was then thrown away.')}</p></div>
      </div>
      <div class="carbon-compare">
        <div class="carbon-item"><span>${icon('leaf', 18)}</span><div><strong>${treeText}</strong><small>${treeUnit}</small></div></div>
        <div class="carbon-item"><span>${icon('arrow', 18)}</span><div><strong>${nothing ? l('لسه مفيش', 'nothing yet') : n(Math.max(1, Math.round(carKm)))}</strong><small>${l('كيلومتر بعربية عادية', 'km in an average car')}</small></div></div>
        <div class="carbon-item"><span>${icon('check', 18)}</span><div><strong>${kgFmt(co2Saved)} ${l('كجم', 'kg')}</strong><small>${l('CO2 اتجنبتها لأنك استخدمت الأكل', 'CO2 avoided because you used the food')}</small></div></div>
      </div>
      <p class="carbon-note">${icon('info', 14)} ${l('الحساب: وزن كل صنف × كربون كيلو الفئة بتاعته. لو مفيش سعر مكتوب، السعر بيتقدّر بمتوسط السوق.', 'How it is calculated: the weight of each item × the CO2 per kg of its food group. If no price was typed, the market average is used.')}</p>
    </div>

    <div class="impact-grid">
      ${card('chart-card', `
        <div class="card-heading"><div><h2>${l('أداؤك الشهر ده', 'Your month')}</h2><p>${l('الأكل اللي وفّرته مقارنة باللي اترمى', 'Food saved compared to food wasted')}</p></div><span>${l('آخر ٤ أسابيع', 'Last 4 weeks')}</span></div>
        <div class="bar-chart">${bars}</div>
        <div class="chart-legend"><span><i></i> ${l('اتوفّر', 'Saved')}</span><span><i class="wasted"></i> ${l('اترمى', 'Wasted')}</span></div>`)}
      ${card('comparison-card', `
        <span class="eyebrow">${l('مقارنة عالمية', 'Global comparison')}</span>
        <h2>${title}</h2>
        <p>${l('متوسط نصيب الفرد عالميًا من هدر الطعام المنزلي حوالي ٧٩ كجم في السنة.', 'The global average household food waste is about 79 kg per person per year.')}</p>
        <p class="muted">${l('رقم UNEP الكلي (١٫٠٥ مليار طن) بيشمل أجزاء غير قابلة للأكل، وحوالي ٦٠٪ منه هدر منزلي والباقي من المطاعم والتجزئة. الرقم اللي فوق (٧٩ كجم) هو الجزء المنزلي للفرد.', 'The UNEP headline figure (1.05 billion tonnes) includes inedible parts; about 60% of it is household waste and the rest is food service and retail. The figure above (79 kg) is the household part per person.')}</p>
        <div class="compare-row"><span>${l('أنت', 'You')}</span><div><i style="width:${Math.max(2, Math.min(100, (m.wastedKg / 79) * 100))}%"></i></div><b>${kgFmt(m.wastedKg)} ${l('كجم', 'kg')}</b></div>
        <div class="compare-row global"><span>${l('العالم', 'World')}</span><div><i></i></div><b>${n(79)} ${l('كجم', 'kg')}</b></div>
        <div class="good-message">${icon('leaf')}<span><strong>${l('كمّل كده!', 'Keep going!')}</strong> ${l('عاداتك بتوفّر فلوس وموارد.', 'Your habits save money and resources.')}</span></div>`)}
    </div>

    ${card('method-card', `
      <h2>${l('إزاي بنحسب (وإيه اللي تقديري)', 'How we calculate (and what is an estimate)')}</h2>
      <ul class="method-list">
        <li>${icon('scale', 16)}<span>${l('الوزن: الوزن اللي كتبته بنفسك مضبوط. لو اخترت "مش عارف الكمية" بنقدّر وزن القطعة من جدول تقديري — وبنكتب جنبه "تقدير".', 'Weight: a weight you typed is exact. If you picked "I don\'t know", the piece weight comes from an estimate table, and it is labelled as an estimate.')}</span></li>
        <li>${icon('wallet', 16)}<span>${l('الفلوس: السعر اللي كتبته مضبوط. لو مش مكتوب بنستخدم سعر السوق للكيلو من نومبيو (ديسمبر ٢٠٢٦) وبنكتب ≈.', 'Money: a price you typed is exact. Otherwise we use the Numbeo market price per kg (December 2026) and show ≈.')}</span></li>
        <li>${icon('globe', 16)}<span>${l('الكربون: وزن كل صنف × كربون كيلو فئته (Poore & Nemecek عن طريق Our World in Data). ده متوسط عالمي للفئة، مش قياس لصنفك.', 'Carbon: each item weight × the CO2 per kg of its food group (Poore & Nemecek via Our World in Data). That is a global average for the group, not a measurement of your item.')}</span></li>
        <li>${icon('utensils', 16)}<span>${l('الوجبات: ١ وجبة ≈ ٠٫٥ كجم — رقم تقديري للتقريب بس.', 'Meals: 1 meal ≈ 0.5 kg, an estimate used only to give a sense of scale.')}</span></li>
      </ul>
      <p class="muted">${l('مفيش بيانات مستخدمين حقيقية لحد دلوقتي: كل الأرقام هنا من سجلك إنت أو من بيانات المثال، مش من دراسة على ناس تانية.', 'There is no real-user data yet: every number here comes from your own log or from the sample dataset, not from a study of other people.')}</p>
      <p class="muted">${l('ولو الوزن اللي سجلته قل، ده مش دليل لوحده إن الهدر قل: ممكن تكون سجلت قرارات أقل. عشان كده لوحة القياس بتعرض عدد قرارات الرمي جنب كل رقم.', 'And a lower logged weight is not proof on its own that less food was wasted: you may simply have logged fewer decisions, which is why the measurement dashboard shows the number of throw decisions next to every figure.')}</p>`)}
    <div class="sources-card card">
      <h2>${l('مصادر الأرقام', 'Where the numbers come from')}</h2>
      <p>${l('كل رقم في الصفحة دي له مصدر منشور، والروابط اهي:', 'Every number on this page has a published source. Here are the links:')}</p>
      <ul>${IMPACT_SOURCES.map((s) => `<li>${icon('info', 14)}<a href="${s.url}" target="_blank" rel="noopener noreferrer">${esc(l(s.ar, s.en))}</a></li>`).join('')}</ul>
      <details class="factor-details">
        <summary>${l('أرقام الفئات المستخدمة (CO2 والسعر)', 'The per-group numbers used (CO2 and price)')}</summary>
        <div class="factor-table">
          <div class="factor-row head"><span>${l('الفئة', 'Group')}</span><span>${l('كجم CO2 / كجم', 'kg CO2 / kg')}</span><span>${l('جنيه / كجم (تقديري)', 'EGP / kg (estimate)')}</span></div>
          ${Object.keys(CO2_PER_KG).map((c) => `<div class="factor-row"><span>${catLabel(c)}</span><span>${n(CO2_PER_KG[c], 2)}</span><span>${PRICE_ESTIMATED.includes(c) ? '≈ ' : ''}${n(PRICE_PER_KG[c])}</span></div>`).join('')}
        </div>
        <p class="muted">${l('الأسعار بالجنيه من نومبيو (ديسمبر ٢٠٢٦) ومحسوبة على الكيلو. الأسعار بتتغير، فلو كتبت سعر الصنف بنفسك الحساب يبقى أدق.', 'Prices in EGP come from Numbeo (December 2026), converted to 1 kg. Prices change, so typing your own price gives a more exact number.')}</p>
      </details>
    </div>`;
}
