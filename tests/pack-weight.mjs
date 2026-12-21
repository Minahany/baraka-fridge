// tests/pack-weight.mjs - a can or a pack is not always 250 g. The user can give the weight of one
// pack and we use it; if they leave it blank we use a default and say it is an estimate.
import puppeteer from 'puppeteer-core'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
const ROOT = new URL('..', import.meta.url).pathname
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' }
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, q.url === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0]))
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d) })
}).listen(0)
const PAGE = `http://127.0.0.1:${srv.address().port}/`
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FAP5FDvcfRYWgAAAAAElFTkSuQmCC', 'base64')
fs.writeFileSync('/tmp/pack-test.png', PNG)
const iso = (d) => { const x = new Date(); x.setDate(x.getDate() + d); return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}` }
let t = 0, f = 0
const ok = (n, c, x = '') => { t++; if (!c) f++; console.log(c ? 'PASS' : 'FAIL', n, x) }
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--disable-gpu'], headless: 'new' })
const p = await b.newPage(); await p.setViewport({ width: 430, height: 950 })
const errors = []
p.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message))
p.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()) })
const items = [
  { name: 'لبن', nameEn: 'Milk', quantity: 2, unit: 'pack', expiryDate: iso(5), basis: 'shelf-life', confident: true },
  { name: 'أرز', nameEn: 'Rice', quantity: 2, unit: 'pack', expiryDate: iso(200), basis: 'shelf-life', confident: true },
]
await p.setRequestInterception(true)
p.on('request', (req) => {
  const u = req.url()
  if (u.includes('baraka-ai.minahany.workers.dev/scan')) {
    if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST,OPTIONS' } })
    return req.respond({ status: 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify({ items, count: items.length, model: 'gemini-3.5-flash-lite' }) })
  }
  if (u.includes('baraka-ai.minahany.workers.dev')) return req.abort()
  req.continue()
})
await p.goto(PAGE, { waitUntil: 'load' })
await p.evaluate(() => localStorage.clear())
await p.reload({ waitUntil: 'load' })
const openFridge = async () => { await p.evaluate(() => navigate('fridge')); await new Promise(r => setTimeout(r, 350)) }
const openForm = async () => { await p.evaluate(() => document.querySelector('[data-act="add-open"]').click()); await p.waitForSelector('#f-name', { timeout: 10000 }); await new Promise(r => setTimeout(r, 250)) }
const addManual = async (name, amount, unit, packKg, days) => {
  await openForm()
  const ins = await p.$$('.modal input[type=text],.modal input:not([type])')
  await ins[0].type(name)
  await p.select('#f-unit', unit)
  await ins[1].type(amount)
  if (packKg !== null) { await p.waitForSelector('#f-packkg', { visible: true, timeout: 5000 }); await p.type('#f-packkg', packKg) }
  await p.evaluate((d) => { const e = document.getElementById('f-expiry'); e.value = d; e.dispatchEvent(new Event('input', { bubbles: true })) }, iso(days))
  await new Promise(r => setTimeout(r, 250))
  const preview = await p.evaluate(() => document.querySelector('.weight-preview')?.innerText || '')
  await p.evaluate(() => document.querySelector('.modal .primary-button').click())
  await new Promise(r => setTimeout(r, 600))
  return preview
}
const kgOf = (name) => p.evaluate((n) => { const x = state.foods.find((y) => y.name === n); return x ? foodKg(x) : null }, name)

// ---- manual: the pack weight the user gives is the one we use ----
await openFridge()
const prev1 = await addManual('لبن', '2', 'pack', '1', 5)
ok('two 1 kg packs weigh 2 kg, not 0.5', Math.abs((await kgOf('لبن')) - 2) < 1e-9, String(await kgOf('لبن')))
ok('the preview says the weight came from the user', /من اللي كتبته|from what you typed/i.test(prev1), prev1)
const prev2 = await addManual('أرز', '2', 'pack', null, 200)
ok('blank pack weight keeps the old default of 0.5 kg for two', Math.abs((await kgOf('أرز')) - 0.5) < 1e-9, String(await kgOf('أرز')))
ok('blank pack weight is called an estimate', /تقدير|estimate/i.test(prev2), prev2)
// the numbers downstream use the same weight
await p.evaluate(() => { const c = [...document.querySelectorAll('.food-card')].find((x) => x.querySelector('h3').innerText === 'لبن'); c.querySelector('.consume').click() })
await new Promise(r => setTimeout(r, 500))
const savedKg = await p.evaluate(() => state.metrics.savedKg)
ok('using the 2 kg pack adds 2 kg to what you saved', Math.abs(savedKg - 2) < 1e-9, String(savedKg))
await p.screenshot({ path: '/tmp/pack-manual.png' })

// ---- scan rows: a can of rice is 1 kg, not 250 g ----
await openFridge(); await openForm()
await (await p.$('#scan-file')).uploadFile('/tmp/pack-test.png')
await p.waitForSelector('.scan-list .scan-row', { timeout: 15000 })
await new Promise(r => setTimeout(r, 400))
const fields = await p.evaluate(() => document.querySelectorAll('.scan-packkg').length)
ok('every pack row offers a pack weight', fields === 2, String(fields))
await p.evaluate(() => { const el = document.querySelectorAll('.scan-packkg')[1]; el.value = '5'; el.dispatchEvent(new Event('input', { bubbles: true })) })
await new Promise(r => setTimeout(r, 300))
await p.evaluate(() => document.querySelector('[data-act="scan-add"]').click())
await new Promise(r => setTimeout(r, 800))
const rice = await p.evaluate(() => { const x = state.foods.filter((y) => y.name === 'أرز').pop(); return x ? { kg: foodKg(x), packKg: x.packKg, qty: x.qty } : null })
ok('two 5 kg rice bags record as 10 kg, not 1 kg', !!rice && Math.abs(rice.kg - 10) < 1e-9, JSON.stringify(rice))
const milk = await p.evaluate(() => { const x = state.foods.filter((y) => y.name === 'لبن').pop(); return x ? { kg: foodKg(x), qty: x.qty } : null })
ok('a pack left blank still falls back to the estimate', !!milk && Math.abs(milk.kg - 0.5) < 1e-9, JSON.stringify(milk))
await p.screenshot({ path: '/tmp/pack-scan.png' })
ok('no console errors', errors.length === 0, errors.join(' | ').slice(0, 200))
await b.close(); srv.close()
console.log(`TOTAL ${t} FAIL ${f}`)
process.exit(f ? 1 : 0)
