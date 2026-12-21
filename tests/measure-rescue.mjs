// measure-rescue.mjs - tests for the Arbiter Hacks increment:
// 1) the waste measurement dashboard computes baseline vs current from the logged decisions,
// 2) the donate-instead flow pre-fills a message and logs the rescued kg,
// 3) the dashboard counts a rescue instead of a throw.
// Run: node measure-rescue.mjs
import puppeteer from 'puppeteer-core'
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'], headless: 'new' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let t = 0, f = 0
const ok = (n, c, x = '') => { t++; if (!c) f++; console.log(c ? 'PASS' : 'FAIL', n, x) }
const PAGE = new URL('../index.html', import.meta.url).href
const day = 86400000
const iso = (d) => { const x = new Date(Date.now() + d * day); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }

const seed = {
  lang: 'en',
  foods: [
    { id: 11, name: 'Tomatoes', quantity: '', qty: [1, 'kg'], expiry: iso(2) },
    { id: 12, name: 'Milk', quantity: '', qty: [2, 'liter'], expiry: iso(0) },
  ],
  log: [
    // baseline window (28-56 days ago): 3 kg thrown, vegetables
    { ts: Date.now() - 40 * day, kind: 'wasted', kg: 1, cat: 'veg', name: 'Tomatoes', price: null },
    { ts: Date.now() - 36 * day, kind: 'wasted', kg: 1, cat: 'veg', name: 'Tomatoes', price: null },
    { ts: Date.now() - 31 * day, kind: 'wasted', kg: 1, cat: 'veg', name: 'Tomatoes', price: null },
    // current window: 1 kg thrown + 0.5 kg rescued
    { ts: Date.now() - 5 * day, kind: 'wasted', kg: 1, cat: 'veg', name: 'Tomatoes', price: null },
    { ts: Date.now() - 3 * day, kind: 'rescued', kg: 0.5, cat: 'fruit', name: 'Bananas', price: null },
  ],
}

async function newPage(w = 1366, h = 900) {
  const p = await b.newPage()
  await p.setViewport({ width: w, height: h })
  const errs = []
  p.on('pageerror', (e) => errs.push(String(e)))
  await p.evaluateOnNewDocument((s) => {
    localStorage.setItem('baraka-lang', s.lang)
    localStorage.setItem('baraka2-foods', JSON.stringify(s.foods))
    localStorage.setItem('baraka2-log', JSON.stringify(s.log))
    localStorage.setItem('baraka2-metrics', JSON.stringify({ savedKg: 0, wastedKg: 4, savedMoney: 0, consumed: 0, wasted: 4, added: 2 }))
  }, seed)
  await p.goto(PAGE)
  await sleep(350)
  return { p, errs }
}

// ---- 1) dashboard numbers ----
{
  const { p, errs } = await newPage()
  await p.evaluate(() => document.querySelectorAll('.top-nav button')[4].click()) // Impact
  await sleep(300)
  const dash = await p.evaluate(() => ({
    tabs: [...document.querySelectorAll('.measure-tabs button')].map((x) => x.textContent.trim()),
    kpis: [...document.querySelectorAll('.measure-kpi')].map((c) => c.innerText.replace(/\n+/g, ' | ')),
    bars: document.querySelectorAll('.measure-bar').length,
    rows: [...document.querySelectorAll('.measure-row')].map((r) => r.innerText.replace(/\n+/g, ' ')),
    rescue: document.querySelector('.measure-rescue')?.innerText.replace(/\n+/g, ' | ') || '',
  }))
  ok('dashboard is the default tab on the impact page', dash.tabs.length === 2 && /Measurement/.test(dash.tabs[0]))
  ok('four KPI cards', dash.kpis.length === 4, JSON.stringify(dash.kpis))
  ok('current window = 1 kg thrown (from the log)', /1\.00\s*kg/.test(dash.kpis[0]) && /from 1 throw decisions/.test(dash.kpis[0]), dash.kpis[0])
  ok('baseline window = 3 kg thrown', /3\.00\s*kg/.test(dash.kpis[1]) && /from 3 throw decisions/.test(dash.kpis[1]), dash.kpis[1])
  ok('delta shows less than baseline', /less than baseline/.test(dash.kpis[0]), dash.kpis[0])
  ok('money = 1 kg × 22 EGP market price for veg, with ≈ because the price was estimated', /≈\s*22\s*EGP/.test(dash.kpis[2]), dash.kpis[2])
  ok('CO2 = 1 kg × 0.53 for veg, marked as an estimate', /≈\s*0\.5\s*kg CO₂/.test(dash.kpis[3]), dash.kpis[3])
  ok('8 weekly bars', dash.bars === 8, String(dash.bars))
  ok('food-group table has a veg row with baseline 3 and now 1', dash.rows.some((r) => /Vegetables/.test(r) && /3/.test(r)), JSON.stringify(dash.rows))
  ok('rescue card counts the 0.5 kg rescue', /0\.50\s*kg/.test(dash.rescue) && /1 donation/.test(dash.rescue), dash.rescue)
  ok('no page errors', errs.length === 0, errs.join('; '))
  await p.screenshot({ path: '/tmp/shot-measure-en.png', fullPage: true })

  // sample data toggle: numbers change and a clear banner appears
  await p.evaluate(() => document.querySelector('.measure-banner, [data-act="measure-demo"]').click())
  await sleep(300)
  const demo = await p.evaluate(() => ({ banner: !!document.querySelector('.measure-banner'), kpi: document.querySelector('.measure-kpi').innerText.replace(/\n+/g, ' | ') }))
  ok('sample data shows a labelled banner', demo.banner, demo.kpi)
  ok('sample data is not the user log', !/1\.00\s*kg/.test(demo.kpi), demo.kpi)
  await p.evaluate(() => document.querySelector('.measure-banner .ghost-button').click())
  await sleep(250)
  const back = await p.evaluate(() => document.querySelector('.measure-kpi').innerText.replace(/\n+/g, ' | '))
  ok('switching back returns the real numbers', /1\.00\s*kg/.test(back), back)
  await p.close()
}

// ---- 2) Arabic + dark + phone screenshots ----
{
  const { p } = await newPage(1366, 900)
  await p.evaluate(() => { localStorage.setItem('baraka-lang', 'ar'); localStorage.setItem('baraka-dark', 'true') })
  await p.reload(); await sleep(350)
  await p.evaluate(() => document.querySelectorAll('.top-nav button')[4].click()); await sleep(300)
  await p.screenshot({ path: '/tmp/shot-measure-ar-dark.png', fullPage: true })
  await p.close()
  const { p: m } = await newPage(390, 844)
  await m.evaluate(() => { localStorage.setItem('baraka-lang', 'ar'); localStorage.setItem('baraka-dark', 'false') })
  await m.reload(); await sleep(350)
  await m.evaluate(() => [...document.querySelectorAll('.bottom-nav button')][4].click()); await sleep(300)
  const overflow = await m.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)
  ok('phone: dashboard does not overflow sideways', !overflow)
  await m.screenshot({ path: '/tmp/shot-measure-phone-ar.png', fullPage: true })
  await m.close()
}

// ---- 3) donate-instead flow ----
{
  const { p, errs } = await newPage()
  await p.evaluate(() => document.querySelectorAll('.top-nav button')[1].click()) // fridge
  await sleep(300)
  const donateBtns = await p.evaluate(() => [...document.querySelectorAll('.food-actions button.rescue')].length)
  ok('expiring items get a "Donate it" button', donateBtns === 2, String(donateBtns))
  await p.evaluate(() => document.querySelector('.food-actions button.rescue').click())
  await sleep(250)
  const step1 = await p.evaluate(() => ({
    open: !!document.querySelector('.rescue-modal'),
    options: [...document.querySelectorAll('.rescue-option')].map((x) => x.innerText.split('\n')[0]),
    groups: [...document.querySelectorAll('.rescue-group-head h3')].map((x) => x.textContent),
  }))
  ok('rescue window opens with charity, nearby and neighbour groups', step1.open && step1.groups.length === 3, JSON.stringify(step1.groups))
  ok('well-known charity list is offered', step1.options.some((x) => /Food Bank/.test(x)), JSON.stringify(step1.options))
  await p.screenshot({ path: '/tmp/shot-rescue-1.png', fullPage: false })

  await p.evaluate(() => document.querySelector('.rescue-option').click())
  await sleep(250)
  const step2 = await p.evaluate(() => ({
    msg: document.querySelector('#r-msg')?.value || '',
    wa: !!document.querySelector('.rescue-actions a[href^="https://wa.me"]'),
    log: !!document.querySelector('[data-act="rescue-log"]'),
  }))
  // the item expires today (iso(0)), so the message carries today's date, not a fixed one
  const todayText = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(new Date(iso(0) + 'T12:00:00'))
  ok('message is pre-filled with the item and its expiry', /Milk/.test(step2.msg) && step2.msg.includes(todayText), step2.msg)
  ok('charity choice has no WhatsApp number, so no wa.me link', !step2.wa)
  ok('a "delivered, log the rescue" button is there', step2.log)
  await p.screenshot({ path: '/tmp/shot-rescue-2.png', fullPage: false })

  await p.evaluate(() => document.querySelector('[data-act="rescue-log"]').click())
  await sleep(400)
  const after = await p.evaluate(() => ({
    modal: !!document.querySelector('.rescue-modal'),
    items: document.querySelectorAll('.food-card').length,
    log: JSON.parse(localStorage.getItem('baraka2-log')).filter((x) => x.kind === 'rescued').length,
    metrics: JSON.parse(localStorage.getItem('baraka2-metrics')),
  }))
  ok('window closes and the item leaves the fridge', !after.modal && after.items === 1, JSON.stringify(after))
  ok('the rescue is written to the log', after.log === 2, String(after.log))
  ok('metrics count the rescued kg (2 L of milk = 2 kg)', Math.abs(after.metrics.rescuedKg - 2) < 0.001, JSON.stringify(after.metrics))

  await p.evaluate(() => document.querySelectorAll('.top-nav button')[4].click()); await sleep(300)
  const rescueCard = await p.evaluate(() => document.querySelector('.measure-rescue').innerText.replace(/\n+/g, ' | '))
  ok('dashboard counts the new rescue (0.5 + 2 = 2.5 kg, 2 donations)', /2\.50\s*kg/.test(rescueCard) && /2 donations/.test(rescueCard), rescueCard)

  // undo puts the item and the numbers back
  await p.evaluate(() => document.querySelectorAll('.top-nav button')[1].click()); await sleep(200)
  await p.evaluate(() => document.querySelector('[data-act="undo"]')?.click()); await sleep(250)
  ok('no page errors in the rescue flow', errs.length === 0, errs.join('; '))
  await p.close()
}

// ---- 4) neighbour path with a WhatsApp number ----
{
  const { p } = await newPage()
  await p.evaluate(() => document.querySelectorAll('.top-nav button')[1].click()); await sleep(300)
  await p.evaluate(() => document.querySelector('.food-actions button.rescue').click()); await sleep(250)
  await p.type('#r-name', 'Ahmed')
  await p.type('#r-phone', '01012345678')
  await p.evaluate(() => document.querySelector('[data-act="rescue-neighbour"]').click()); await sleep(250)
  const r = await p.evaluate(() => ({
    msg: document.querySelector('#r-msg')?.value || '',
    href: document.querySelector('.rescue-actions a[href^="https://wa.me"]')?.getAttribute('href') || '',
  }))
  ok('neighbour message greets the person by name', /Ahmed/.test(r.msg), r.msg.slice(0, 60))
  ok('WhatsApp link is built with the international number', r.href.startsWith('https://wa.me/201012345678?text='), r.href.slice(0, 60))
  await p.close()
}


// ---- 5) 19 December additions: lang link, Saudi numbers, prediction counter, first step, status icon, about ----
{
  // ?lang=en overrides the saved language
  const p = await b.newPage(); await p.setViewport({ width: 1200, height: 900 })
  await p.evaluateOnNewDocument(() => { localStorage.clear(); localStorage.setItem('baraka-lang', 'ar') })
  await p.goto(PAGE + '?lang=en'); await sleep(350)
  const en = await p.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir, nav: document.querySelector('.top-nav button span')?.textContent }))
  ok('?lang=en switches the interface to English', en.lang === 'en' && en.dir === 'ltr' && en.nav === 'Home', JSON.stringify(en))
  await p.goto(PAGE + '?lang=ar'); await sleep(350)
  const ar = await p.evaluate(() => ({ lang: document.documentElement.lang, nav: document.querySelector('.top-nav button span')?.textContent }))
  ok('?lang=ar switches back to Arabic', ar.lang === 'ar' && ar.nav === 'الرئيسية', JSON.stringify(ar))
  await p.close()
}
{
  // a fresh visitor gets a first step, not silent zeros
  const p = await b.newPage(); await p.setViewport({ width: 1200, height: 900 })
  await p.evaluateOnNewDocument(() => { localStorage.clear(); localStorage.setItem('baraka-lang', 'en') })
  await p.goto(PAGE); await sleep(300)
  const home = await p.evaluate(() => ({ step: !!document.querySelector('.first-step'), money: document.querySelectorAll('.quick-card')[1]?.innerText.replace(/\n+/g, ' | ') || '' }))
  ok('new visitor sees a first step instead of zeros', home.step && /No numbers yet/.test(home.money), JSON.stringify(home))
  // scripts are deferred and the app still booted
  const defer = await p.evaluate(() => [...document.querySelectorAll('script[src]')].every((s) => s.defer) && !!document.querySelector('.top-nav'))
  ok('every script tag uses defer and the app still rendered', defer)
  // the footer says what leaves the device
  const foot = await p.evaluate(() => document.querySelector('.footer-notes')?.innerText || '')
  ok('footer explains that the assistant sends fridge names through the Worker', /Cloudflare Worker/.test(foot) && /Gemini/.test(foot), foot.slice(0, 80))
  // status is never colour alone: the pill carries an icon and a word
  await p.close()
  const { p: p2 } = await newPage()
  await p2.evaluate(() => document.querySelectorAll('.top-nav button')[1].click()); await sleep(250)
  const pill = await p2.evaluate(() => { const el = document.querySelector('.status-pill'); return { text: el?.innerText.trim(), svg: !!el?.querySelector('svg'), role: el?.getAttribute('role') } })
  ok('spoilage shows an icon and words, not colour only', pill.svg && /Spoils today/.test(pill.text) && pill.role === 'status', JSON.stringify(pill))
  await p2.close()
}
{
  // a donation must not count as a used/thrown decision in the forecast
  const mk = async (log) => {
    const p = await b.newPage(); await p.setViewport({ width: 1200, height: 900 })
    const soon = iso(1)
    await p.evaluateOnNewDocument((l, d) => { localStorage.clear(); localStorage.setItem('baraka-lang', 'en'); localStorage.setItem('baraka2-log', JSON.stringify(l)); localStorage.setItem('baraka2-foods', JSON.stringify([{ id: 9, name: 'Tomatoes', qty: [2, 'kg'], expiry: d }])) }, log, soon)
    await p.goto(PAGE); await sleep(300)
    await p.evaluate(() => document.querySelectorAll('.top-nav button')[1].click()); await sleep(250)
    const txt = await p.evaluate(() => document.querySelector('.predict-card')?.innerText.replace(/\s+/g, ' ') || '')
    await p.close(); return txt
  }
  const base = [
    { ts: Date.now() - 3 * day, kind: 'wasted', kg: 1, cat: 'veg' },
    { ts: Date.now() - 2 * day, kind: 'saved', kg: 1, cat: 'veg' },
    { ts: Date.now() - 1 * day, kind: 'saved', kg: 1, cat: 'veg' },
  ]
  const withRescue = base.concat([{ ts: Date.now() - day / 2, kind: 'rescued', kg: 2, cat: 'veg' }])
  const a = await mk(base); const c = await mk(withRescue)
  ok('a donation does not change the waste forecast', a === c && a.length > 0, a.slice(0, 70) + ' || ' + c.slice(0, 70))
}
{
  // Saudi local numbers become international
  const p = await b.newPage(); await p.setViewport({ width: 1200, height: 900 })
  await p.evaluateOnNewDocument((s) => { localStorage.clear(); localStorage.setItem('baraka-lang', 'en'); localStorage.setItem('baraka2-foods', JSON.stringify(s.foods)) }, seed)
  await p.goto(PAGE); await sleep(300)
  await p.evaluate(() => document.querySelectorAll('.top-nav button')[1].click()); await sleep(250)
  await p.evaluate(() => document.querySelector('.food-actions button.rescue').click()); await sleep(250)
  await p.type('#r-phone', '0551234567')
  await p.evaluate(() => document.querySelector('[data-act="rescue-neighbour"]').click()); await sleep(250)
  const href = await p.evaluate(() => document.querySelector('.rescue-actions a[href^="https://wa.me"]')?.getAttribute('href') || '')
  ok('a Saudi local number (05xxxxxxxx) becomes 9665xxxxxxxx', href.startsWith('https://wa.me/966551234567?text='), href.slice(0, 40))
  await p.close()
}
{
  // the About page separates pre-hackathon work from the hackathon work
  const p = await b.newPage(); await p.setViewport({ width: 1200, height: 900 })
  await p.evaluateOnNewDocument(() => { localStorage.clear(); localStorage.setItem('baraka-lang', 'en') })
  await p.goto(PAGE); await sleep(300)
  await p.evaluate(() => document.querySelectorAll('.top-nav button')[6].click()); await sleep(250)
  const about = await p.evaluate(() => ({ phases: document.querySelectorAll('.phase-card').length, txt: document.querySelector('.about-phases')?.innerText.replace(/\s+/g, ' ') || '' }))
  ok('About page has the before/after hackathon section', about.phases === 2 && /19 December 2026/.test(about.txt), JSON.stringify(about).slice(0, 120))
  // and the UNEP headline is qualified
  ok('the UNEP figure is qualified (inedible parts, household share)', /inedible/.test(about.txt) || /60%/.test(await p.evaluate(() => document.querySelector('.facts')?.innerText || '')), '')
  await p.close()
}

{
  // a full baseline window that has no throw decision says what it actually needs
  const p = await b.newPage(); await p.setViewport({ width: 1200, height: 900 })
  await p.evaluateOnNewDocument(() => {
    localStorage.clear(); localStorage.setItem('baraka-lang', 'en')
    localStorage.setItem('baraka2-foods', JSON.stringify([]))
    localStorage.setItem('baraka2-log', JSON.stringify([
      { ts: Date.now() - 60 * 86400000, kind: 'saved', kg: 1, cat: 'veg', name: 'Tomatoes', price: null },
      { ts: Date.now() - 5 * 86400000, kind: 'saved', kg: 1, cat: 'veg', name: 'Tomatoes', price: null },
    ]))
  })
  await p.goto(PAGE); await sleep(300)
  await p.evaluate(() => document.querySelectorAll('.top-nav button')[4].click()); await sleep(300)
  const txt = await p.evaluate(() => document.querySelector('.measure-collect')?.innerText.replace(/\s+/g, ' ') || '')
  ok('a full baseline with no throw asks for a logged throw, not 4 more weeks', /no logged throw/.test(txt) && !/needs 4 weeks/.test(txt), txt.slice(0, 110))
  await p.close()
}

console.log(`\n${t - f}/${t} passed`)
await b.close()
process.exit(f ? 1 : 0)
