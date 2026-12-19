// pages/donate.js - donate page. We only connect the donor to a charity (no money passes through us).
// "Use my location" asks the browser for permission, then asks OpenStreetMap for charities nearby.
// The well-known list shown is the one of the country detected (Egypt or Saudi Arabia), or Egypt by default.
// The country buttons are always there, so the user can switch the list by hand.
// state.donate.state: idle | asking | loading | ok | empty | denied | unsupported | error

const hostOf = (url) => new URL(url).hostname.replace('www.', '');
const charityLink = (url, label) => `<a class="primary-button" href="${esc(url)}" target="_blank" rel="noopener noreferrer" data-act="donated">${label} ${icon('arrow', 17)}</a>`;

function pageDonate() {
  const d = state.donate;
  // Which country list to show: the one he picked wins, then the country of his location,
  // then Egypt by default (so the page is useful before any search). Other countries: nearby only.
  const shown = d.picked || (d.country === 'other' ? '' : d.country === 'SA' ? 'SA' : 'EG');
  const list = shown === 'SA' ? saudiCharities : shown === 'EG' ? charities : [];
  const busy = d.state === 'loading' || d.state === 'asking';

  // one message line depending on the state
  const msgs = {
    asking: ['near-msg', l('وافق على إذن الموقع من المتصفح...', 'Please allow location access in your browser...')],
    loading: ['near-msg', l('بنجيب الجمعيات القريبة... (ممكن تاخد لحد ٤٠ ثانية)', 'Fetching nearby charities... (can take up to 40 seconds)')],
    denied: ['near-msg warn', l('الإذن اترفض، فمقدرناش نعرف الجمعيات القريبة. فعّل الموقع للموقع ده من إعدادات المتصفح وجرّب تاني. القايمة تحت شغالة، وتقدر تغيّر البلد من الأزرار.', 'Location permission was denied, so we cannot find nearby charities. Allow location for this site in your browser settings and try again. The list below still works, and you can change the country with the buttons.')],
    unsupported: ['near-msg warn', l('المتصفح ده مش بيدعم تحديد الموقع.', 'This browser does not support location.')],
    error: ['near-msg warn', l('خدمة الخريطة مشغولة أو مش متاحة دلوقتي، فمقدرناش نجيب الجمعيات القريبة. جرّب تاني بعد شوية، والقايمة تحت شغالة عادي.', 'The map service is busy or unreachable right now, so nearby charities could not load. Try again in a moment; the list below still works.')],
    empty: ['near-msg warn', l(`مفيش جمعيات متسجلة على الخريطة في نطاق ${n(d.radiusKm)} كم. الخريطة بيضيفها متطوعين ولسه ناقصة في مصر، فالقايمة تحت أضمن.`, `No charities are mapped within ${d.radiusKm} km. The map is filled in by volunteers and is still sparse in Egypt, so the list below is the safer bet.`)],
    ok: ['near-msg', l(`لقينا ${n(d.places.length)} جهة في نطاق ${n(d.radiusKm)} كم، الأقرب الأول.`, `Found ${n(d.places.length)} places within ${n(d.radiusKm)} km, nearest first.`)],
  };
  const msg = msgs[d.state] ? `<p class="${msgs[d.state][0]}">${msgs[d.state][1]}</p>` : '';

  // nearby places (from OpenStreetMap)
  const nearby = d.state === 'ok' ? `<div class="charity-grid">${d.places.map((p) => card('charity-card', `
      <span class="charity-icon">${icon('pin')}</span>
      <div><h3>${esc(p.name)}</h3><p>${n(Math.round(p.dist * 10) / 10, 1)} ${l('كم', 'km')}${p.addr ? ' · ' + esc(p.addr) : ''}</p><small dir="ltr">${p.hasSite ? esc(hostOf(p.url)) : 'openstreetmap.org'}</small></div>
      ${charityLink(p.url, p.hasSite ? l('افتح موقع الجمعية', 'Open charity website') : l('شوف على الخريطة', 'View on map'))}`)).join('')}</div>` : '';

  // The country buttons are always shown, so he can switch lists even when the map is down.
  const picker = `<div class="country-pick"><span>${l('غيّر البلد:', 'Change country:')}</span><button class="ghost-button" data-act="pick-country" data-v="EG">${l('مصر', 'Egypt')}</button><button class="ghost-button" data-act="pick-country" data-v="SA">${l('السعودية', 'Saudi Arabia')}</button></div>`;
  const other = d.country === 'other' ? `<p class="near-msg warn">${l('موقعك مش في مصر ولا السعودية، فمعندناش قائمة جمعيات مشهورة لبلدك. النتائج القريبة بس هي اللي بتظهر.', 'Your location is not in Egypt or Saudi Arabia, so we have no well-known charity list for your country. Only nearby results are shown.')}</p>` : '';

  // well-known list of the country
  const known = list.length > 0 ? `
    <div class="section-title"><span>${shown === 'SA' ? l('جمعيات سعودية معروفة', 'Well-known Saudi charities') : l('جمعيات مصرية معروفة', 'Well-known Egyptian charities')}</span></div>
    <div class="charity-grid">${list.map((c) => card('charity-card', `
      <span class="charity-icon">${icon('leaf')}</span>
      <div><h3>${l(c.ar, c.en)}</h3><p>${l(c.descAr, c.descEn)}</p><small dir="ltr">${hostOf(c.url)}</small></div>
      ${charityLink(c.url, l('افتح الموقع الرسمي', 'Open official site'))}`)).join('')}</div>` : '';

  // التنبيه بيتقرا قبل أي لينك: اللينك بيفتح موقع خارجي، والخريطة مش دليل قبول
  const hintAboveLinks = `<p class="donation-hint">${icon('info')} ${l('اللينكات اللي تحت بتفتح مواقع خارجية (موقع الجمعية أو الخريطة) في تاب جديد. تواصل مع الجهة قبل ما توصّل أي أكل عشان تتأكد من شروط الاستلام. البيانات من OpenStreetMap وممكن تكون ناقصة أو قديمة، ووجود الجهة على الخريطة مش دليل إنها بتقبل أكل.', 'The links below open external sites (the charity website or the map) in a new tab. Contact the charity before delivering food to check its rules. Data comes from OpenStreetMap and may be incomplete or outdated, and a place appearing on the map is not proof that it accepts food.')}</p>`;

  return `
  <div class="page">
    ${pageHead(l('الزيادة لحد محتاجها', 'Surplus for those who need it'), l('جهات التبرع جنبك', 'Charities near you'), l('إحنا بنوصّلك بالجمعية بس. التبرع والتسليم بيتم بينك وبينها مباشرة.', 'We only connect you to the charity. The donation and handover happen directly between you and them.'))}
    ${card('near-card', `
      <div><h3>${l('دوّر على جمعيات قريبة منك', 'Find charities close to you')}</h3><p>${l('هنطلب إذن موقعك مرة واحدة. الموقع بيتبعت لخدمة خرائط OpenStreetMap المفتوحة عشان تجيب الجمعيات القريبة، ومبنخزّنوش.', 'We ask for your location once. It is sent to the open OpenStreetMap service to find nearby charities, and we never store it.')}</p></div>
      <button class="primary-button" data-act="near-run" ${busy ? 'disabled' : ''}>${icon('pin')}${busy ? l('بندوّر...', 'Searching...') : d.state === 'idle' ? l('استخدم موقعي', 'Use my location') : l('دوّر تاني', 'Search again')}</button>`)}
    ${hintAboveLinks}
    ${msg}${nearby}${picker}${other}${known}
    
  </div>`;
}

// Redraw only if the donate page is still open (the answer can arrive after the user left)
function redrawDonate() { if (state.active === 'donate') renderApp(); }

ACTIONS['near-run'] = () => {
  const d = state.donate;
  if (!navigator.geolocation) { d.state = 'unsupported'; renderApp(); return; }
  d.state = 'asking'; d.country = null;
  renderApp();
  navigator.geolocation.getCurrentPosition(async (pos) => {
    d.state = 'loading'; redrawDonate();
    try {
      // The location lives only in these local variables for this one search. It is never saved.
      const { latitude, longitude } = pos.coords;
      d.country = countryOf(latitude, longitude);
      let found = [], used = 10;
      const started = Date.now();
      for (const km of [10, 30, 50]) {      // first 10 km, then 30, then 50 if nothing was found
        if (Date.now() - started > 40000) break; // three radii at 12 s each: never more than ~40 s in total
        used = km;
        found = await fetchCharities(latitude, longitude, km * 1000);
        if (found.length) break;
      }
      d.radiusKm = used; d.places = found; d.state = found.length ? 'ok' : 'empty';
    } catch (err) {
      d.state = 'error';
    }
    redrawDonate();
  }, (err) => {
    d.state = err.code === 1 ? 'denied' : 'error'; // code 1 = the user said no
    redrawDonate();
  }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 });
};
ACTIONS['pick-country'] = (el) => { state.donate.picked = el.dataset.v; renderApp(); };
// opening a charity link earns the "Generous neighbor" badge (the link itself opens normally)
ACTIONS.donated = () => { state.donated = true; localStorage.setItem('baraka2-donated', '1'); };
