// tests/unlisted-entry.mjs - a food that is not in the ingredient list must never be dropped.
// Manual entry (Gigi's defect) and a scan row both get one tap that saves the item as written.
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
fs.writeFileSync('/tmp/unlisted-test.png', PNG)
const iso = (d) => { const x = new Date(); x.setDate(x.getDate() + d); return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}` }
let t = 0, f = 0
const ok = (n, c, x = '') => { t++; if (!c) f++; console.log(c ? 'PASS' : 'FAIL', n, x) }
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--disable-gpu'], headless: 'new' })
const p = await b.newPage(); await p.setViewport({ width: 430, height: 900 })
const errors = []
p.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message))
p.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()) })
const items = [{ name: 'ماتشا ياباني', nameEn: 'Japanese matcha', quantity: 1, unit: 'pack', expiryDate: iso(60), basis: 'shelf-life', confident: true }]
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

// ---- 1) manual entry: a name that is not in the catalogue ----
await openFridge(); await openForm()
const ins = await p.$$('.modal input[type=text],.modal input:not([type])')
await ins[0].type('Japanese matcha powder')
await p.select('#f-unit', 'g'); await ins[1].type('100')
await ins[2].type('250')
await p.evaluate((d) => { const e = document.getElementById('f-expiry'); e.value = d; e.dispatchEvent(new Event('input', { bubbles: true })) }, iso(60))
await p.evaluate(() => document.querySelector('.modal .primary-button').click())
await new Promise(r => setTimeout(r, 400))
const rejected = await p.evaluate(() => ({
  foods: state.foods.length,
  msg: document.querySelector('#err-name')?.innerText || '',
  btn: !!document.querySelector('[data-act="add-force"]'),
  btnText: document.querySelector('[data-act="add-force"]')?.innerText || '',
  formOpen: !!document.querySelector('#f-name'),
}))
ok('an unlisted name is flagged, not silently dropped', rejected.formOpen && rejected.foods === 0 && /قائمة المكونات|ingredient list/i.test(rejected.msg), JSON.stringify(rejected))
ok('the flag comes with a one-tap escape', rejected.btn, rejected.btnText)
await p.screenshot({ path: '/tmp/unlisted-manual-flagged.png' })
await p.click('[data-act="add-force"]')
await new Promise(r => setTimeout(r, 700))
const saved = await p.evaluate(() => ({
  foods: state.foods.map((x) => ({ n: x.name, unmatched: !!x.unmatched, expiry: x.expiry, price: x.price, qty: x.qty })),
  cards: [...document.querySelectorAll('.food-card')].map((c) => c.querySelector('h3').innerText),
  formOpen: !!document.querySelector('#f-name'),
}))
const item = saved.foods.find((x) => /matcha/i.test(x.n))
ok('one tap saves the item as written', !!item && saved.formOpen === false, JSON.stringify(saved))
ok('the saved item keeps its expiry', !!item && item.expiry === iso(60), JSON.stringify(item))
ok('the saved item keeps its price', !!item && item.price === 250, JSON.stringify(item))
ok('the saved item keeps its amount and unit', !!item && JSON.stringify(item.qty) === JSON.stringify([100, 'g']), JSON.stringify(item && item.qty))
ok('it is marked as not in the catalogue', !!item && item.unmatched === true, JSON.stringify(item))
ok('it shows up in the fridge', saved.cards.some((c) => /matcha/i.test(c)), JSON.stringify(saved.cards))
const cardText = await p.evaluate(() => [...document.querySelectorAll('.food-card')].map((c) => c.innerText.replace(/\n/g, ' ')).join(' | '))
ok('the card shows the price the user typed', /250|٢٥٠/.test(cardText), cardText)
ok('the card keeps the "not in the list" mark', /مش في القائمة|Not in the list/.test(cardText), cardText)
const tagStyle = await p.evaluate(() => { const t = document.querySelector('.unmatched-tag'); if (!t) return null; const s = getComputedStyle(t); return { bg: s.backgroundColor, size: parseFloat(s.fontSize), visible: t.getBoundingClientRect().width > 0 } })
ok('the mark is a visible badge, not hidden text', !!tagStyle && tagStyle.visible && tagStyle.size >= 9, JSON.stringify(tagStyle))
await p.screenshot({ path: '/tmp/unlisted-manual-saved.png' })

// ---- 2) a scan row with a name that is not in the catalogue ----
await openFridge(); await openForm()
await (await p.$('#scan-file')).uploadFile('/tmp/unlisted-test.png')
await p.waitForSelector('.scan-list .scan-row', { timeout: 15000 })
await new Promise(r => setTimeout(r, 400))
const rowBefore = await p.evaluate(() => ({ err: (document.querySelector('.scan-row-msg') || {}).innerText || '', btn: !!document.querySelector('[data-act="scan-force"]'), foods: state.foods.length }))
ok('a scan row with an unlisted name shows the escape', rowBefore.btn && rowBefore.foods === 1, JSON.stringify(rowBefore))
await p.click('[data-act="scan-force"]')
await new Promise(r => setTimeout(r, 700))
const rowAfter = await p.evaluate(() => ({ foods: state.foods.map((x) => ({ n: x.name, unmatched: !!x.unmatched, expiry: x.expiry })), rows: document.querySelectorAll('.scan-row').length, formOpen: !!document.querySelector('#f-name') }))
const scanned = rowAfter.foods.find((x) => /ماتشا/.test(x.n))
ok('one tap on the scan row saves it too', !!scanned && rowAfter.rows === 0, JSON.stringify(rowAfter))
ok('the scanned item is marked unmatched and keeps its date', !!scanned && scanned.unmatched === true && scanned.expiry === iso(60), JSON.stringify(scanned))
await p.screenshot({ path: '/tmp/unlisted-scan-saved.png' })
ok('no console errors', errors.length === 0, errors.join(' | ').slice(0, 200))
await b.close(); srv.close()
console.log(`TOTAL ${t} FAIL ${f}`)
process.exit(f ? 1 : 0)
