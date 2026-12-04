import puppeteer from 'puppeteer-core'
const PAGE = new URL('../index.html', import.meta.url).href
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'], headless: 'new' })
const sleep = ms => new Promise(r => setTimeout(r, ms))
const iso = d => { const x = new Date(); x.setDate(x.getDate() + d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
const foods = [
  { id: 1, name: 'طماطم', quantity: '', qty: [2, 'kg'], price: 30, expiry: iso(1), addedAt: iso(-3) },
  { id: 2, name: 'خيار', quantity: '', qty: [1, 'kg'], price: 20, expiry: iso(3), addedAt: iso(-2) },
  { id: 3, name: 'لبن', quantity: '', qty: [1, 'liter'], price: 46, expiry: iso(5), addedAt: iso(-1) },
  { id: 4, name: 'فراخ', quantity: '', qty: [1, 'kg'], price: 240, expiry: iso(2), addedAt: iso(-1) },
]
const now = Date.now()
const DAY = 86400000
const log = [
  { ts: now - 24 * DAY, kind: 'saved', kg: 1.5, cat: 'veg', name: 'طماطم', price: 22 },
  { ts: now - 22 * DAY, kind: 'wasted', kg: 0.8, cat: 'veg', name: 'خيار', price: 18 },
  { ts: now - 20 * DAY, kind: 'saved', kg: 2, cat: 'veg', name: 'بطاطس', price: 40 },
  { ts: now - 18 * DAY, kind: 'wasted', kg: 0.4, cat: 'dairy', name: 'لبن', price: 46 },
  { ts: now - 12 * DAY, kind: 'wasted', kg: 1.2, cat: 'veg', name: 'طماطم', price: 28 },
]
const metrics = { savedKg: 6, wastedKg: 3.3, savedMoney: 430, consumed: 5, wasted: 5, added: 6 }

const p = await b.newPage()
const errors = []
p.on('pageerror', e => errors.push('PAGEERROR ' + e.message))
await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 })
await p.evaluateOnNewDocument((foods, log, metrics) => {
  localStorage.clear()
  localStorage.setItem('baraka-lang', 'ar')
  localStorage.setItem('baraka2-foods', JSON.stringify(foods))
  localStorage.setItem('baraka2-log', JSON.stringify(log))
  localStorage.setItem('baraka2-metrics', JSON.stringify(metrics))
}, foods, log, metrics)
await p.goto(PAGE)
await sleep(500)
const go = async (id) => {
  await p.evaluate(() => document.querySelector('.menu-button').click())
  await sleep(250)
  await p.evaluate((id) => [...document.querySelectorAll('.side-nav button')].find(b => b.dataset.page === id).click(), id)
  await sleep(450)
}
await go('fridge')
await p.screenshot({ path: '/tmp/shot-mobile-fridge-ar.png' })
await p.evaluate(() => document.querySelector('[data-act="predict-plan"]').click())
await sleep(300)
await p.screenshot({ path: '/tmp/shot-mobile-plan-ar.png' })
await go('impact')
await p.screenshot({ path: '/tmp/shot-mobile-impact-ar.png', fullPage: false })
await go('recipes')
await p.screenshot({ path: '/tmp/shot-mobile-ai-ar.png' })
// check nothing overflows horizontally
const overflow = await p.evaluate(() => ({ docW: document.documentElement.scrollWidth, winW: window.innerWidth }))
console.log('overflow check:', overflow)
console.log('errors:', errors)
await b.close()
