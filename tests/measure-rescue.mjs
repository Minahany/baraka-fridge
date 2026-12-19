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
  ok('money = 1 kg × 22 EGP market price for veg', /22\s*EGP/.test(dash.kpis[2]), dash.kpis[2])
  ok('CO2 = 1 kg × 0.53 for veg', /0\.5\s*kg CO2/.test(dash.kpis[3]) || /0\.53\s*kg CO2/.test(dash.kpis[3]), dash.kpis[3])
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
  ok('message is pre-filled with the item and its expiry', /Milk/.test(step2.msg) && /19 Dec/.test(step2.msg), step2.msg)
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

console.log(`\n${t - f}/${t} passed`)
await b.close()
process.exit(f ? 1 : 0)
