// review-fixes.mjs - tests for the family-review fixes: undo, empty filter, check-in, bad localStorage, yesterday's date.
import puppeteer from 'puppeteer-core'
const PAGE = new URL('../index.html', import.meta.url).href
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'], headless: 'new' })
const sleep = ms => new Promise(r => setTimeout(r, ms))
const iso = d => { const x = new Date(); x.setDate(x.getDate() + d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
let t = 0, f = 0
const ok = (n, c, x = '') => { t++; if (!c) f++; console.log(c ? 'PASS' : 'FAIL', n, x) }
const foods = [{ id: 1, name: 'طماطم', quantity: '', qty: [2, 'kg'], price: 30, expiry: iso(20), addedAt: iso(-3) }]
async function open(setup) {
  const p = await b.newPage(); const errors = []
  p.on('pageerror', e => errors.push(e.message))
  await p.evaluateOnNewDocument(setup, foods)
  await p.goto(PAGE); await sleep(300)
  return { p, errors }
}
const goto = (p, page) => p.evaluate(pg => [...document.querySelectorAll('.top-nav button')].find(x => x.dataset.page === pg).click(), page).then(() => sleep(250))
const setup = (foods) => { localStorage.clear(); localStorage.setItem('baraka-lang', 'ar'); localStorage.setItem('baraka2-foods', JSON.stringify(foods)) }

// 1) filter with no match shows its own message, not "add your first item"
let { p, errors } = await open(setup)
await goto(p, 'fridge')
await p.evaluate(() => document.querySelector('[data-act="filter"][data-v="urgent"]').click()); await sleep(200)
let txt = await p.evaluate(() => document.querySelector('.page').innerText)
ok('empty filter has its own message', txt.includes('مفيش حاجة في الفلتر ده') && !txt.includes('إضافة أول صنف'))
await p.evaluate(() => document.querySelector('.empty [data-act="filter"]').click()); await sleep(200)
ok('Show all brings the item back', await p.evaluate(() => !!document.querySelector('.food-card')))

// 2) undo after "Used it"
await p.evaluate(() => document.querySelector('[data-act="resolve"][data-result="consumed"]').click()); await sleep(200)
let m = await p.evaluate(() => state.metrics.consumed)
ok('used it counted', m === 1 && await p.evaluate(() => state.foods.length === 0))
ok('undo button shown', await p.evaluate(() => !!document.querySelector('.toast [data-act="undo"]')))
await p.evaluate(() => document.querySelector('.toast [data-act="undo"]').click()); await sleep(200)
ok('undo restores item and metrics', await p.evaluate(() => state.foods.length === 1 && state.metrics.consumed === 0 && state.metrics.savedMoney === 0 && state.log.length === 0))
// 3) undo after "Threw it" restores the streak too
await p.evaluate(() => { state.challengeDays = 3; state.lastDay = todayIso(); saveAll(); })
await p.evaluate(() => document.querySelector('[data-act="resolve"][data-result="wasted"]').click()); await sleep(200)
ok('threw it resets streak', await p.evaluate(() => state.challengeDays === 0))
await p.evaluate(() => document.querySelector('.toast [data-act="undo"]').click()); await sleep(200)
ok('undo restores streak', await p.evaluate(() => state.challengeDays === 3 && state.lastDay === todayIso() && state.metrics.wasted === 0))
ok('no page errors (1)', errors.length === 0, errors.join())
await p.close()

// 4) check-in works when nothing was thrown, label says check in
;({ p, errors } = await open(setup))
await goto(p, 'challenges')
let label = await p.evaluate(() => document.querySelector('.challenge-hero .primary-button').innerText)
ok('check-in label', label.includes('أؤكد'), label)
await p.evaluate(() => document.querySelector('.challenge-hero .primary-button').click()); await sleep(200)
ok('check-in counted once', await p.evaluate(() => state.challengeDays === 1 && document.querySelector('.challenge-hero .primary-button').disabled))
await p.close()

// 5) wrong-type localStorage does not crash
;({ p, errors } = await open(() => { localStorage.clear(); localStorage.setItem('baraka2-foods', '{}'); localStorage.setItem('baraka2-metrics', '[]'); localStorage.setItem('baraka2-log', '"x"'); localStorage.setItem('baraka2-streak', 'abc') }))
ok('bad saved data: app renders', await p.evaluate(() => !!document.querySelector('.page') && Array.isArray(state.foods) && Array.isArray(state.log) && typeof state.metrics.savedKg === 'number' && state.challengeDays === 0))
ok('no page errors (2)', errors.length === 0, errors.join())
// 6) yesterday is rejected in the add form
await p.evaluate(() => { state.showForm = true; renderApp() }); await sleep(200)
const errMsg = await p.evaluate((y) => { form = { name: 'طماطم', amount: '', unit: 'kg', unknown: true, price: '', expiry: y, touched: {} }; return validateForm() }, iso(-1))
ok('yesterday rejected', !!(errMsg && errMsg.expiry), JSON.stringify(errMsg))
const okMsg = await p.evaluate((y) => { form = { name: 'طماطم', amount: '', unit: 'kg', unknown: true, price: '', expiry: y, touched: {} }; return validateForm() }, iso(0))
ok('today accepted', !(okMsg && okMsg.expiry), JSON.stringify(okMsg))
await p.close()
console.log('TOTAL', t, 'FAIL', f)
await b.close()
process.exit(f ? 1 : 0)
