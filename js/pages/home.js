// pages/home.js - the home page: hero, urgent-food strip, 3 quick cards, "how it works".

function pageHome() {
  const foods = state.foods;
  const urgent = foods.filter((f) => daysLeft(f.expiry) <= 3); // spoils within 3 days
  const days = state.challengeDays;

  const urgentStrip = urgent.length > 0 ? `
    <button class="urgent-strip" data-act="go" data-page="fridge">
      <span class="urgent-icon">${icon('bell')}</span>
      <span><strong>${l(`عندك ${thingsWord(urgent.length)} محتاجة تلحقها`, `${thingsWord(urgent.length)} need your attention`)}</strong><small>${urgent.map((x) => esc(displayName(x))).join(l('، ', ', '))}</small></span>
      <span class="urgent-link">${l('شوف تلاجتك', 'Open your fridge')} ${icon('arrow', 17)}</span>
    </button>` : '';

  return `
  <div class="page home-page">
    <section class="hero">
      <div class="hero-copy">
        <span class="eyebrow">${icon('leaf', 16)} ${l('الأكل نعمة ومسؤولية', 'Food is a blessing and a responsibility')}</span>
        <h1>${l('بلاش ترمي أكلك.', "Don't throw your food away.")}<br><em>${l('خلّي البركة تكمل.', 'Let the blessing continue.')}</em></h1>
        <p>${l('رتّب تلاجتك، استخدم اللي هيبوظ الأول، وحوّل الموجود عندك لأكلة حلوة بدل ما يروح في الزبالة.', 'Organize your fridge, use what spoils first, and turn what you have into a good meal instead of waste.')}</p>
        <div class="hero-actions">
          <button class="primary-button" data-act="go" data-page="fridge">${l('ابدأ من تلاجتك', 'Start with your fridge')} ${icon('arrow')}</button>
          <button class="text-button" data-act="go" data-page="about">${l('اعرف الحكاية', 'Read our story')} ${icon('chevron', 17)}</button>
        </div>
      </div>
      <div class="hero-visual">
        <div class="fridge-scene">
          <div class="scene-leaf leaf-one">${icon('leaf', 28)}</div>
          <div class="scene-leaf leaf-two">${icon('leaf', 21)}</div>
          <div class="big-fridge">
            <span class="door-line"></span><span class="handle top"></span><span class="handle bottom"></span>
            <div class="fridge-note">${icon('leaf', 15)} ${l('كل لقمة بتفرق', 'Every bite counts')}</div>
          </div>
          <div class="produce produce-a"></div><div class="produce produce-b"></div><div class="produce produce-c"></div>
        </div>
      </div>
      <div class="unep-stat">
        <strong>${n(1.05, 2)}</strong><div><b>${l('مليار طن', 'billion tonnes')}</b><span>${l('أكل اترمى في العالم سنة ٢٠٢٢', 'of food wasted worldwide in 2022')}</span></div>
        <small>${l('المصدر: UNEP', 'Source: UNEP')}</small>
      </div>
    </section>

    ${urgentStrip}

    <section class="quick-grid">
      ${card('quick-card green-card', `
        <span class="quick-icon">${icon('fridge')}</span>
        <div><small>${l('في تلاجتك', 'In your fridge')}</small><strong>${itemsWord(foods.length)}</strong><button data-act="go" data-page="fridge">${l('رتّبهم دلوقتي', 'Organize them now')}</button></div>`)}
      ${card('quick-card', `
        <span class="quick-icon yellow">${icon('wallet')}</span>
        <div><small>${l('فلوس وفّرتها', 'Money saved')}</small><strong>${moneyFmt(state.metrics.savedMoney)} ${l('جنيه', 'EGP')}</strong><span>${l('باستخدام أكلك بدل رميه', 'by using your food instead of binning it')}</span></div>`)}
      ${card('quick-card', `
        <span class="quick-icon soft">${icon('medal')}</span>
        <div><small>${l('تحديك الحالي', 'Your current challenge')}</small><strong>${l(`${n(Math.min(days, 7))} من ٧ أيام من غير رمي`, `${n(Math.min(days, 7))} of 7 days without waste`)}</strong><button data-act="go" data-page="challenges">${l('كمّل التحدي', 'Continue the challenge')}</button></div>`)}
    </section>

    <section class="how">
      <div class="section-title"><span>${l('ببساطة', 'Simply')}</span><h2>${l('من التلاجة للسفرة.. من غير هدر', 'From fridge to table, with no waste')}</h2></div>
      <div class="steps">
        <div><b>${n(1)}</b>${icon('plus')}<h3>${l('ضيف الموجود', 'Add what you have')}</h3><p>${l('سجّل الأكل وتاريخ صلاحيته', 'Log the food and its expiry date')}</p></div>
        <div><b>${n(2)}</b>${icon('clock')}<h3>${l('إحنا نرتّبه', 'We sort it')}</h3><p>${l('الأقرب للصلاحية يظهر الأول', 'The closest to expiry shows first')}</p></div>
        <div><b>${n(3)}</b>${icon('utensils')}<h3>${l('اطبخ ووفّر', 'Cook and save')}</h3><p>${l('اختار وصفة وسجّل إنجازك', 'Pick a recipe and log your win')}</p></div>
      </div>
    </section>
  </div>`;
}
