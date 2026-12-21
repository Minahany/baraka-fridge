// pages/fridge.js - "My fridge": the list of foods, sorted by expiry, with "Used it" / "Threw it" buttons.

function pageFridge() {
  const foods = sortedFoods();
  const tomorrow = foodsTomorrow();
  const f = state.fridgeFilter;
  // filter buttons: all / needs attention (<= 3 days) / still good
  const visible = foods.filter((x) => f === 'all' || (f === 'urgent' ? daysLeft(x.expiry) <= 3 : daysLeft(x.expiry) > 3));
  const addButton = `<button class="primary-button" data-act="add-open">${icon('plus')} ${l('إضافة أكل', 'Add food')}</button>`;

  const alertBox = tomorrow.length > 0 ? `
    <div class="alert-box"><span>${icon('bell')}</span><div><strong>${l('تنبيه بكرة', "Tomorrow's alert")}</strong>
    <p>${l(`صلاحية ${tomorrow.map((x) => esc(displayName(x))).join(' و')} هتخلص بكرة. استخدمه النهارده أو تبرع بيه.`, `Expiring tomorrow: ${tomorrow.map((x) => esc(displayName(x))).join(', ')}. Use it today or donate it.`)}</p></div></div>` : '';

  const cards = visible.map((food) => {
    const status = statusFor(food);
    const dairy = food.key === 'milk' || food.key === 'cheese' || food.name.includes('لبن') || food.name.includes('جبنة');
    return card(`food-card status-${status.color}`, `
      <span class="status-bar"></span>
      <div class="food-art">${icon(dairy ? 'fridge' : 'leaf')}</div>
      <div class="food-info"><h3>${esc(displayName(food))}${food.unmatched ? `<span class="unmatched-tag" title="${l('اتضافت زي ما هي، مش في قائمة المكونات', 'Added as written, not in the ingredient list')}">${l('مش في القائمة', 'Not in the list')}</span>` : ''}</h3><p>${quantityText(food)} <i></i> ${l('الصلاحية', 'Expires')} ${dateText(food.expiry)}${typeof food.price === 'number' && food.price > 0 ? ` <i></i> ${moneyFmt(food.price)} ${l('جنيه', 'EGP')}` : ''}</p></div>
      <span class="status-pill ${status.color}" role="status">${icon(status.icon, 15)}${status.label}</span>
      <div class="food-actions">
        <button class="consume" data-act="resolve" data-id="${food.id}" data-result="consumed">${icon('check')} ${l('استهلكته', 'Used it')}</button>
        <button class="waste" data-act="resolve" data-id="${food.id}" data-result="wasted">${icon('trash')} ${l('رميته', 'Threw it')}</button>
        ${daysLeft(food.expiry) <= 3 ? `<button class="rescue" data-act="rescue-open" data-id="${food.id}">${icon('send')} ${l('تبرع بيه', 'Donate it')}</button>` : ''}
      </div>`);
  }).join('');

  const empty = card('empty', `${icon('fridge', 46)}<h2>${l('القائمة فاضية', 'Nothing here yet')}</h2><p>${l('ضيف اللي في تلاجتك وهنساعدك ترتبه.', "Add what's in your fridge and we'll help you sort it.")}</p><button class="primary-button" data-act="add-open">${icon('plus')} ${l('إضافة أول صنف', 'Add your first item')}</button>`);
  // الفلتر مفيش فيه نتايج بس التلاجة مش فاضية: رسالة مختلفة وزرار "اعرض الكل"
  const noMatch = card('empty', `${icon('fridge', 46)}<h2>${l('مفيش حاجة في الفلتر ده', 'Nothing matches this filter')}</h2><p>${l('في أكل في تلاجتك بس مش في القسم ده.', 'You have food in your fridge, just none in this group.')}</p><button class="primary-button" data-act="filter" data-v="all">${l('اعرض الكل', 'Show all')}</button>`);
  const fb = (id, label, extra) => `<button class="${f === id ? 'active' : ''}" data-act="filter" data-v="${id}">${label}${extra || ''}</button>`;

  return `
  <div class="page">
    ${pageHead(l('تلاجتك أذكى', 'A smarter fridge'), l('تلاجتي', 'My fridge'), l('اللي هيبوظ الأول فوق عشان تلحقه في الوقت المناسب.', 'What spoils first is on top, so you can use it in time.'), addButton)}
    ${predictCardHtml(predictWaste())}
    ${alertBox}
    <div class="fridge-toolbar">
      <div class="filters">
        ${fb('all', l('الكل', 'All'), ` <b>${n(foods.length)}</b>`)}
        ${fb('urgent', l('محتاج يتلحق', 'Needs attention'))}
        ${fb('good', l('لسه كويس', 'Still good'))}
      </div>
      <div class="legend"><span><i class="green"></i> ${l('كويس', 'Good')}</span><span><i class="yellow"></i> ${l('قرّب', 'Soon')}</span><span><i class="red"></i> ${l('هيبوظ', 'Spoiling')}</span></div>
    </div>
    ${visible.length ? `<div class="food-list">${cards}</div>` : foods.length ? noMatch : empty}
  </div>`;
}

ACTIONS.filter = (el) => { state.fridgeFilter = el.dataset.v; renderApp(); };

// "Used it" adds to saved kg / money. "Threw it" adds to wasted kg and resets the streak.
ACTIONS.resolve = (el) => {
  const food = state.foods.find((x) => String(x.id) === el.dataset.id);
  if (!food) return;
  const m = state.metrics;
  // نحفظ الحالة قبل التغيير عشان زرار "تراجع" يرجّعها
  state.undo = { food, metrics: { ...m }, challengeDays: state.challengeDays, lastDay: state.lastDay, logLength: state.log.length };
  const name = displayName(food);
  const kg = foodKg(food);
  // الفئة والسعر بنسجلهم مع كل قرار، عشان التوقع وحساب الفلوس والكربون يحتاجوهم بعدين
  const cat = foodCat(food);
  const price = typeof food.price === 'number' && food.price > 0 ? food.price : null;
  state.foods = state.foods.filter((x) => x.id !== food.id);
  if (el.dataset.result === 'consumed') {
    m.consumed += 1;
    m.savedKg = round3(m.savedKg + kg);
    m.savedMoney = round3(m.savedMoney + (food.price || 0));
    state.log.push({ ts: Date.now(), kind: 'saved', kg, cat, name, price });
    notify(l(`برافو! حافظت على نعمة ${name}`, `Well done! You saved the ${name}`), true);
  } else {
    m.wasted += 1;
    m.wastedKg = round3(m.wastedKg + kg);
    state.log.push({ ts: Date.now(), kind: 'wasted', kg, cat, name, price });
    state.challengeDays = 0;
    state.lastDay = ''; // الرمي بيلغي تسجيل اليوم، فالسلسلة تبدأ من الأول
    notify(l('سجّلناها. المرة الجاية نلحقها سوا', "Logged. Let's catch it next time"), true);
  }
  saveAll();
  renderApp();
};

// "Undo": put back the item and the numbers exactly as they were before the last "Used it" / "Threw it"
ACTIONS.undo = () => {
  const u = state.undo;
  if (!u) return;
  state.foods.push(u.food);
  state.metrics = u.metrics;
  state.challengeDays = u.challengeDays;
  state.lastDay = u.lastDay;
  state.log.length = u.logLength;
  state.undo = null;
  state.toast = '';
  state.toastUndo = false;
  clearTimeout(toastTimer);
  saveAll();
  renderApp();
  renderToast();
  notify(l('رجّعنا الصنف', 'Item restored'));
};
