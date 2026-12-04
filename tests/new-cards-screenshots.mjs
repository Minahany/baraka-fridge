import puppeteer from 'puppeteer-core'
const PAGE = new URL('../index.html', import.meta.url).href
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'], headless: 'new' })
const sleep = ms => new Promise(r => setTimeout(r, ms))
const DAY = 86400000
const iso = d => { const x = new Date(); x.setDate(x.getDate() + d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }

const foods = [
  { id: 1, name: 'طماطم', quantity: '', qty: [2, 'kg'], price: 30, expiry: iso(1), addedAt: iso(-3) },
  { id: 2, name: 'خيار', quantity: '', qty: [1, 'kg'], price: 20, expiry: iso(3), addedAt: iso(-2) },
  { id: 3, name: 'لبن', quantity: '', qty: [1, 'liter'], price: 46, expiry: iso(5), addedAt: iso(-1) },
  { id: 4, name: 'فراخ', quantity: '', qty: [1, 'kg'], price: 240, expiry: iso(2), addedAt: iso(-1) },
  { id: 5, name: 'أرز', quantity: '', qty: [1, 'kg'], price: 35, expiry: iso(200), addedAt: iso(-10) },
  { id: 6, name: 'جبنة بيضاء', quantity: '', qty: [0.5, 'kg'], price: 90, expiry: iso(12), addedAt: iso(-4) },
]
const now = Date.now()
const log = [
  { ts: now - 24 * DAY, kind: 'saved', kg: 1.5, cat: 'veg', name: 'طماطم', price: 22 },
  { ts: now - 22 * DAY, kind: 'wasted', kg: 0.8, cat: 'veg', name: 'خيار', price: 18 },
  { ts: now - 20 * DAY, kind: 'saved', kg: 2, cat: 'veg', name: 'بطاطس', price: 40 },
  { ts: now - 18 * DAY, kind: 'wasted', kg: 0.4, cat: 'dairy', name: 'لبن', price: 46 },
  { ts: now - 15 * DAY, kind: 'saved', kg: 1, cat: 'dairy', name: 'جبنة', price: 90 },
  { ts: now - 12 * DAY, kind: 'wasted', kg: 1.2, cat: 'veg', name: 'طماطم', price: 28 },
  { ts: now - 10 * DAY, kind: 'saved', kg: 1, cat: 'chicken', name: 'فراخ', price: 240 },
  { ts: now - 8 * DAY, kind: 'wasted', kg: 0.3, cat: 'veg', name: 'خس', price: 10 },
  { ts: now - 5 * DAY, kind: 'saved', kg: 0.5, cat: 'fruit', name: 'تفاح', price: 40 },
  { ts: now - 2 * DAY, kind: 'wasted', kg: 0.6, cat: 'veg', name: 'كوسة', price: 15 },
]
const metrics = { savedKg: 6, wastedKg: 3.3, savedMoney: 430, consumed: 5, wasted: 5, added: 6 }

async function open(lang, dark, extra = {}) {
  const p = await b.newPage()
  const errors = []
  p.on('pageerror', e => errors.push('PAGEERROR ' + e.message))
  p.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()) })
  await p.setViewport({ width: 1440, height: 1000 })
  await p.evaluateOnNewDocument((lang, dark, foods, log, metrics, extra) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.clear()
      localStorage.setItem('baraka-lang', lang)
      localStorage.setItem('baraka-dark', String(dark))
      localStorage.setItem('baraka2-foods', JSON.stringify(foods))
      localStorage.setItem('baraka2-log', JSON.stringify(log))
      localStorage.setItem('baraka2-metrics', JSON.stringify(metrics))
      if (extra.key) localStorage.setItem('baraka-ai-key', extra.key)
      sessionStorage.setItem('seeded', '1')
    }
  }, lang, dark, foods, log, metrics, extra)
  await p.goto(PAGE)
  await sleep(450)
  p.__errors = errors
  return p
}

const go = async (p, id) => {
  await p.evaluate((id) => {
    const btn = [...document.querySelectorAll('.top-nav button')].find(b => b.dataset.page === id)
    if (btn) btn.click()
  }, id)
  await sleep(450)
}

// 1) Arabic, light
let p = await open('ar', false)
await go(p, 'fridge')
console.log('AR fridge card:\n' + await p.evaluate(() => document.querySelector('.predict-card')?.innerText))
await p.screenshot({ path: '/tmp/shot-fridge-ar.png' })
await p.evaluate(() => document.querySelector('[data-act="predict-plan"]').click())
await sleep(300)
console.log('AR plan:\n' + await p.evaluate(() => document.querySelector('.predict-plan')?.innerText))
await p.screenshot({ path: '/tmp/shot-fridge-plan-ar.png' })
await go(p, 'impact')
await p.screenshot({ path: '/tmp/shot-impact-ar.png', fullPage: true })
console.log('AR impact:\n' + await p.evaluate(() => document.querySelector('.carbon-card')?.innerText))
await go(p, 'recipes')
await p.screenshot({ path: '/tmp/shot-ai-nokey-ar.png' })
console.log('AR ai card (no key):\n' + await p.evaluate(() => document.querySelector('.ai-card')?.innerText))
console.log('errors AR:', p.__errors)
await p.close()

// 2) Arabic dark
p = await open('ar', true)
await go(p, 'fridge')
await p.screenshot({ path: '/tmp/shot-fridge-ar-dark.png' })
await go(p, 'impact')
await p.screenshot({ path: '/tmp/shot-impact-ar-dark.png', fullPage: true })
console.log('errors AR dark:', p.__errors)
await p.close()

// 3) English light
p = await open('en', false)
await go(p, 'fridge')
console.log('EN fridge card:\n' + await p.evaluate(() => document.querySelector('.predict-card')?.innerText))
await p.screenshot({ path: '/tmp/shot-fridge-en.png' })
await go(p, 'impact')
await p.screenshot({ path: '/tmp/shot-impact-en.png', fullPage: true })
console.log('EN impact:\n' + await p.evaluate(() => document.querySelector('.carbon-card')?.innerText))
console.log('errors EN:', p.__errors)
await p.close()

// 4) English dark, recipes with a fake key -> real API error shown
p = await open('en', true, { key: 'FAKE_KEY_FOR_TEST' })
await go(p, 'recipes')
await p.screenshot({ path: '/tmp/shot-ai-key-en-dark.png' })
await p.evaluate(() => document.querySelector('[data-act="ai-run"]').click())
await sleep(4000)
console.log('EN ai error state:\n' + await p.evaluate(() => document.querySelector('.ai-card')?.innerText))
await p.screenshot({ path: '/tmp/shot-ai-error-en-dark.png' })
console.log('errors EN dark:', p.__errors)
await p.close()

await b.close()
