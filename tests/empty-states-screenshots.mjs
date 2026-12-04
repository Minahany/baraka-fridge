import puppeteer from 'puppeteer-core'
const PAGE = new URL('../index.html', import.meta.url).href
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'], headless: 'new' })
const sleep = ms => new Promise(r => setTimeout(r, ms))
const iso = d => { const x = new Date(); x.setDate(x.getDate() + d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }

// fresh install: no data at all
let p = await b.newPage()
const errors = []
p.on('pageerror', e => errors.push('PAGEERROR ' + e.message))
await p.setViewport({ width: 1440, height: 900 })
await p.goto(PAGE)
await sleep(400)
await p.evaluate(() => [...document.querySelectorAll('.top-nav button')].find(b => b.dataset.page === 'fridge').click())
await sleep(400)
console.log('EMPTY fridge card:\n' + await p.evaluate(() => document.querySelector('.predict-card')?.innerText))
await p.screenshot({ path: '/tmp/shot-fridge-empty-ar.png' })
await p.close()

// history exists but nothing at risk
p = await b.newPage()
p.on('pageerror', e => errors.push('PAGEERROR ' + e.message))
await p.setViewport({ width: 1440, height: 900 })
await p.evaluateOnNewDocument(() => {
  localStorage.clear()
  const now = Date.now()
  localStorage.setItem('baraka-lang', 'ar')
  localStorage.setItem('baraka2-foods', JSON.stringify([{ id: 9, name: 'أرز', quantity: '', qty: [1, 'kg'], price: 35, expiry: '2027-06-01', addedAt: '2026-12-01' }]))
  localStorage.setItem('baraka2-log', JSON.stringify([
    { ts: now - 5 * 86400000, kind: 'saved', kg: 1, cat: 'grain', name: 'أرز', price: 35 },
    { ts: now - 4 * 86400000, kind: 'saved', kg: 2, cat: 'veg', name: 'طماطم', price: 30 },
    { ts: now - 3 * 86400000, kind: 'wasted', kg: 0.2, cat: 'veg', name: 'خيار', price: 10 },
  ]))
})
await p.goto(PAGE)
await sleep(400)
await p.evaluate(() => [...document.querySelectorAll('.top-nav button')].find(b => b.dataset.page === 'fridge').click())
await sleep(400)
console.log('CALM fridge card:\n' + await p.evaluate(() => document.querySelector('.predict-card')?.innerText))
await p.screenshot({ path: '/tmp/shot-fridge-calm-ar.png' })
console.log('errors:', errors)
await b.close()
