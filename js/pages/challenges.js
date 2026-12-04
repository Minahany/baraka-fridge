// pages/challenges.js - the 7-days-without-waste challenge and the 4 badges.

function pageChallenges() {
  const days = refreshStreak();
  const completed = Math.min(days, 7);
  const m = state.metrics;
  // each badge: [ar name, en name, ar how, en how, earned?, icon]
  const badges = [
    ['بداية البركة', 'Blessing starter', 'سجّلت أول صنف', 'Added your first item', m.added > 0, 'leaf'],
    ['منقذ الأكل', 'Food saver', 'وفّرت ٥ كجم', 'Saved 5 kg', m.savedKg >= 5, 'fridge'],
    ['أسبوع نظيف', 'Clean week', '٧ أيام من غير رمي', '7 days without waste', completed >= 7, 'medal'],
    ['جار كريم', 'Generous neighbor', 'فتحت صفحة جمعية للتبرع', 'Opened a charity page to donate', state.donated, 'send'],
  ];
  // the 7 circles: done / today / future
  const track = Array.from({ length: 7 }, (_, i) =>
    `<div class="${i < completed ? 'done' : i === completed ? 'today' : ''}"><span>${i < completed ? icon('check', 16) : n(i + 1)}</span><small>${i === completed ? l('النهارده', 'Today') : `${l('يوم', 'Day')} ${n(i + 1)}`}</small></div>`).join('');
  const loggedToday = state.lastDay === todayIso();
  const threwToday = wastedToday(); // لو رمى حاجة النهارده مينفعش يسجّل يوم من غير رمي
  const btnText = completed >= 7 ? l('التحدي اكتمل', 'Challenge complete')
    : loggedToday ? l('سجّلت النهارده. ارجع بكرة', 'Checked in today. Come back tomorrow')
    : threwToday ? l('رميت حاجة النهارده، جرّب بكرة', 'You threw something today, try tomorrow')
    : l('أؤكد: النهارده من غير رمي', 'Check in: nothing thrown today');
  const badgeCards = badges.map((b) => card(`badge-card ${b[4] ? 'earned' : 'locked'}`, `<div>${icon(b[5], 31)}</div><h3>${l(b[0], b[1])}</h3><p>${l(b[2], b[3])}</p><span>${b[4] ? l('تم الحصول عليها', 'Earned') : l('لسه شوية', 'Not yet')}</span>`)).join('');

  return `
  <div class="page">
    ${pageHead(l('حوّل التوفير لعادة', 'Turn saving into a habit'), l('تحديات البركة', 'Baraka challenges'), l('خطوات بسيطة كل يوم، وشارات تشجّعك تكمّل.', 'Simple steps every day, and badges to keep you going.'))}
    ${card('challenge-hero', `
      <div class="challenge-copy"><span class="live-badge">${l('التحدي الحالي', 'Current challenge')}</span><h2>${l('٧ أيام من غير رمي', '7 days without waste')}</h2>
        <p>${l('استخدم أو شارك كل الأكل قبل ما يبوظ. كل يوم من غير رمي يقرّبك من الشارة.', 'Use or share all your food before it spoils. Every waste-free day brings you closer to the badge.')}</p>
        <div class="day-track">${track}</div>
        <button class="primary-button" data-act="log-day" ${completed >= 7 || loggedToday || threwToday ? 'disabled' : ''}>${icon('check')}${btnText}</button>
      </div>
      <div class="challenge-medal"><div>${icon('medal', 80)}</div><strong>${n(completed)} / ${n(7)}</strong><span>${l('أيام متتالية', 'days in a row')}</span></div>`)}
    <div class="section-title"><span>${l('شاراتك', 'Your badges')}</span><h2>${l('كل إنجاز ليه علامة', 'Every win gets a mark')}</h2></div>
    <div class="badges-grid">${badgeCards}</div>
  </div>`;
}

// Did the user press "Threw it" today? (the history log keeps a timestamp for every decision)
function wastedToday() {
  return state.log.some((x) => x.kind === 'wasted' && isoOf(x.ts) === todayIso());
}

// "Check in": the user says nothing was thrown today (self-reported, so the button says "check in").
// +1 day, once per calendar day, and only if nothing was thrown today.
ACTIONS['log-day'] = () => {
  if (state.challengeDays >= 7 || state.lastDay === todayIso() || wastedToday()) return;
  state.challengeDays = Math.min(7, state.challengeDays + 1);
  state.lastDay = todayIso();
  saveAll();
  renderApp();
  notify(l('اتسجّل تأكيدك: النهارده من غير رمي', 'Check-in saved: nothing thrown today'));
};
