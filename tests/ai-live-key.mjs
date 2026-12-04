import puppeteer from 'puppeteer-core'
const PAGE = new URL('../index.html', import.meta.url).href
const KEY = process.env.GEMINI_KEY || ''
if (!KEY) { console.log('NO KEY IN ENV'); process.exit(1) }
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'], headless: 'new' })
const sleep = ms => new Promise(r => setTimeout(r, ms))
const iso = d => { const x = new Date(); x.setDate(x.getDate() + d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
const foods = [
  { id: 1, name: 'طماطم', quantity: '', qty: [2, 'kg'], price: 30, expiry: iso(1), addedAt: iso(-3) },
  { id: 4, name: 'فراخ', quantity: '', qty: [1, 'kg'], price: 240, expiry: iso(2), addedAt: iso(-1) },
  { id: 5, name: 'أرز', quantity: '', qty: [1, 'kg'], price: 35, expiry: iso(200), addedAt: iso(-10) },
]
const p = await b.newPage()
const errors = []
p.on('pageerror', e => errors.push('PAGEERROR ' + e.message))
await p.setViewport({ width: 1440, height: 1100 })
await p.evaluateOnNewDocument((foods, key) => {
  localStorage.clear()
  localStorage.setItem('baraka-lang', 'ar')
  localStorage.setItem('baraka2-foods', JSON.stringify(foods))
  localStorage.setItem('baraka2-log', JSON.stringify([]))
  localStorage.setItem('baraka-ai-key', key)
}, foods, KEY)
await p.goto(PAGE)
await sleep(400)
await p.evaluate(() => [...document.querySelectorAll('.top-nav button')].find(b => b.dataset.page === 'recipes').click())
await sleep(400)
await p.evaluate(() => document.querySelector('[data-act="ai-run"]').click())
for (let i = 0; i < 20; i++) {
  await sleep(1500)
  const st = await p.evaluate(() => document.querySelector('.ai-recipe') ? 'done' : (document.querySelector('.ai-error') ? 'error' : 'loading'))
  if (st !== 'loading') { console.log('STATE:', st); break }
}
console.log('--- CARD:\n' + await p.evaluate(() => document.querySelector('.ai-card')?.innerText))
await p.screenshot({ path: '/tmp/shot-ai-live-ar.png' })
console.log('errors:', errors)
await b.close()
