// tests/scan-ui-mock.mjs - اختبار "ضيف من صورة" في نافذة إضافة الأكل.
// بنفتح الموقع من سيرفر محلي، وبنعترض طلب /scan ونرد بأصناف جاهزة (من غير مفتاح ومن غير نت).
//   node tests/scan-ui-mock.mjs
import puppeteer from 'puppeteer-core'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = new URL('..', import.meta.url).pathname
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' }
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, q.url === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0]))
  fs.readFile(f, (e, d) => {
    if (e) { r.writeHead(404); r.end(); return }
    r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' })
    r.end(d)
  })
}).listen(0)
const PAGE = `http://127.0.0.1:${srv.address().port}/`

// صورة صغيرة حقيقية (PNG 4x4) عشان المتصفح يقدر يقراها ويصغّرها
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAACp8Z5+AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FAP5FDvcfRYWgAAAAAElFTkSuQmCC', 'base64')
const imgPath = '/tmp/scan-test.png'
fs.writeFileSync(imgPath, PNG)

const iso = (d) => { const x = new Date(); x.setDate(x.getDate() + d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
const items = [
  { name: 'لبن', nameEn: 'Milk', quantity: 1, unit: 'liter', expiryDate: iso(5), basis: 'package', confident: true },
  { name: 'طماطم', nameEn: 'Tomatoes', quantity: 2, unit: 'kg', expiryDate: iso(4), basis: 'shelf-life', confident: true },
  { name: 'علبة مش معروفة', nameEn: 'Unknown can', quantity: null, unit: null, expiryDate: '', basis: 'unsure', confident: false },
  { name: 'شيبسي', nameEn: 'Chips', quantity: 1, unit: 'pack', expiryDate: iso(30), basis: 'shelf-life', confident: true },
  { name: 'زبادي', nameEn: 'Yogurt', quantity: 1, unit: 'pack', expiryDate: '', basis: 'unreadable', confident: false },
]

let t = 0, f = 0
const ok = (name, cond, extra = '') => { t++; if (!cond) f++; console.log(cond ? 'PASS' : 'FAIL', name, extra) }

const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'], headless: 'new' })
const p = await b.newPage()
await p.setViewport({ width: 430, height: 900 })
const errors = []
p.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message))
p.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text()) })

let scanCalls = 0
let scanBody = null
let scanDelay = 1200
await p.setRequestInterception(true)
p.on('request', (req) => {
  const u = req.url()
  if (u.includes('baraka-ai.minahany.workers.dev/scan')) {
    if (req.method() === 'OPTIONS') {
      req.respond({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST,OPTIONS' } })
      return
    }
    scanCalls += 1
    scanBody = req.postData()
    // بنأخر الرد شوية عشان نشوف حالة الانتظار اللي المستخدم بيشوفها فعلاً
    setTimeout(() => req.respond({ status: 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify({ items, count: items.length, model: 'gemini-3.1-flash-lite' }) }), scanDelay)
    return
  }
  if (u.includes('baraka-ai.minahany.workers.dev')) { req.abort(); return }
  req.continue()
})

await p.goto(PAGE, { waitUntil: 'load' })
await p.evaluate(() => localStorage.clear())
await p.reload({ waitUntil: 'load' })

// نفتح صفحة التلاجة ونافذة الإضافة
await p.evaluate(() => { document.querySelector('[data-act="add-open"]') && document.querySelector('[data-act="add-open"]').click() })
await new Promise((r) => setTimeout(r, 300))
ok('the add-food window opens with the photo block', await p.$('#scan-block') !== null)
const privacy = await p.$eval('.scan-privacy', e => e.textContent.trim())
ok('the photo privacy line is next to the upload', /Gemini/.test(privacy) && /مش بنخزنها|do not store/.test(privacy), privacy)
ok('the manual fields are still there', await p.$('#f-name') !== null && await p.$('#f-expiry') !== null)

// نرفع صورة ونستنى القائمة
const input = await p.$('#scan-file')
await input.uploadFile(imgPath)
// اللي المستخدم بيشوفه أثناء القراءة: لازم يبان حي مش واقف
await new Promise((r) => setTimeout(r, 400))
const waiting = await p.evaluate(() => {
  const b = document.querySelector('.scan-reading')
  if (!b) return null
  const sp = b.querySelector('.scan-spinner')
  return { text: b.innerText.replace(/\n/g, ' '), busy: b.getAttribute('aria-busy'), anim: sp ? getComputedStyle(sp).animationName : 'none', size: sp ? Math.round(sp.getBoundingClientRect().width) : 0 }
})
ok('while the model reads, the block shows a moving waiting state', !!waiting && waiting.busy === 'true' && waiting.anim === 'scan-spin' && waiting.size >= 12 && /بنقرا|Reading/.test(waiting.text), JSON.stringify(waiting))
await p.screenshot({ path: '/tmp/scan-reading.png' })
await p.waitForSelector('.scan-list .scan-row', { timeout: 15000 })
ok('the scan request went out once', scanCalls === 1, String(scanCalls))
const sent = scanBody ? JSON.parse(scanBody) : {}
ok('the image is sent as base64 jpeg', typeof sent.image === 'string' && sent.image.length > 50 && sent.mimeType === 'image/jpeg')
ok('nothing is in the fridge before the user confirms', await p.evaluate(() => state.foods.length) === 0)
const rows = await p.$$('.scan-row')
ok('one row per item', rows.length === 5, String(rows.length))
const summary = await p.$eval('.scan-summary', (e) => e.textContent)
ok('the summary says how many items were found', /5|٥/.test(summary), summary)
await p.screenshot({ path: '/tmp/scan-before-edit.png', fullPage: false })

// صنف الموديل مش متأكد منه: مفيش تاريخ + مكتوب إنه مش متأكد
const unsureDate = await p.$eval('.scan-row:nth-child(3) .scan-expiry', (e) => e.value)
const unsureText = await p.$eval('.scan-row:nth-child(3) .scan-basis', (e) => e.textContent.trim())
const unreadableText = await p.$eval('.scan-row:nth-child(5) .scan-basis', (e) => e.textContent.trim())
ok('an unreadable printed date says so on the row', /مقروء|readable/.test(unreadableText), unreadableText)
const honesty = await p.$eval('.scan-note', e => e.textContent)
ok('the block says a shelf-life date is our reminder, not a safety judgement', /تذكير|reminder/.test(honesty) && /سلامة|safe/.test(honesty))
ok('the unsure item comes with no date', unsureDate === '')
ok('the unsure item says so', /متأكد|sure/.test(unsureText), unsureText)

// المستخدم يعدّل الاسم والتاريخ
await p.evaluate(() => {
  const el = document.querySelector('.scan-row:nth-child(1) .scan-name')
  el.value = 'لبن جهينة'
  el.dispatchEvent(new Event('input', { bubbles: true }))
})
await p.evaluate(() => {
  const el = document.querySelector('.scan-row:nth-child(3) .scan-expiry')
  el.value = el.value || document.querySelector('.scan-row:nth-child(1) .scan-expiry').value
  el.dispatchEvent(new Event('input', { bubbles: true }))
})
await p.evaluate(() => {
  const el = document.querySelector('.scan-row:nth-child(3) .scan-name')
  el.value = 'جبنة'
  el.dispatchEvent(new Event('input', { bubbles: true }))
})
await new Promise((r) => setTimeout(r, 200))
await p.screenshot({ path: '/tmp/scan-after-edit.png', fullPage: false })
ok('the edit sticks in the state', await p.evaluate(() => state.scan.items[0].name) === 'لبن جهينة')

// مسح صنف
await p.click('.scan-row:nth-child(2) .scan-remove')
await new Promise((r) => setTimeout(r, 200))
ok('removing a row leaves the rest', (await p.$$('.scan-row')).length === 4)

// الإضافة
await p.click('[data-act="scan-add"]')
await new Promise((r) => setTimeout(r, 400))
const foods = await p.evaluate(() => state.foods.map((x) => ({ name: x.name, expiry: x.expiry, qty: x.qty })))
// ٣ أصناف معروفة اتضافت، و"شيبسي" اللي مش في قائمة المكونات فضل في القائمة متعلّم عليه
ok('the valid items land in the fridge', foods.length === 2, JSON.stringify(foods))
const left = await p.evaluate(() => state.scan.items.map((x) => ({ name: x.name, error: x.error })))
ok('the unknown and the dateless rows stay behind, flagged', left.length === 2 && left.every(x => !!x.error) && /شيبسي/.test(left[0].name), JSON.stringify(left))
ok('the window stays open for the leftover row', await p.$('#f-name') !== null)
ok('the edited name is the one saved', foods.some((x) => x.name === 'لبن جهينة'), JSON.stringify(foods))
ok('the metrics count the additions', await p.evaluate(() => state.metrics.added) === 2)

// الطريق اليدوي زي ما هو: نفتح النافذة ونضيف بالكتابة
// الطريق اليدوي: صفحة جديدة من غير أي حالة من الفحص، عشان نتأكد إنه شغال لوحده
await p.reload({ waitUntil: 'load' })
await new Promise((r) => setTimeout(r, 400))
await p.evaluate(() => { navigate('fridge') })
await new Promise((r) => setTimeout(r, 300))
await p.evaluate(() => document.querySelector('[data-act="add-open"]').click())
await new Promise((r) => setTimeout(r, 400))
await p.type('#f-name', 'طماطم')
await p.type('#f-amount', '2')
await p.click('form.modal button[type="submit"]')
await new Promise((r) => setTimeout(r, 500))
const after = await p.evaluate(() => state.foods.length)
ok('the manual add path still works', after === 3, String(after))
ok('no console errors', errors.length === 0, errors.join(' | ').slice(0, 300))

// ---- انتظار طويل (الموديل الاحتياطي بطيء): الكلام لازم يتغيّر بهدوء، مش يفضل سطر واحد ثابت ----
scanDelay = 8000
await p.evaluate(() => { navigate('fridge') })
await new Promise((r) => setTimeout(r, 300))
await p.evaluate(() => document.querySelector('[data-act="add-open"]').click())
await p.waitForSelector('#scan-file', { timeout: 15000 })
await (await p.$('#scan-file')).uploadFile(imgPath)
await new Promise((r) => setTimeout(r, 1200))
const firstLine = await p.$eval('.scan-reading', (e) => e.innerText.replace(/\n/g, ' ')).catch(() => '')
await new Promise((r) => setTimeout(r, 6200))
const lateLine = await p.$eval('.scan-reading', (e) => ({ text: e.innerText.replace(/\n/g, ' '), slow: e.className.includes('slow'), anim: getComputedStyle(e.querySelector('.scan-spinner')).animationName })).catch(() => null)
ok('a long wait says plainly that the model is slow today', !!lateLine && lateLine.slow && /بطيء|slow/i.test(lateLine.text) && /لسه بنستنى|still waiting/i.test(lateLine.text), JSON.stringify(lateLine))
ok('the long wait keeps the ring turning', !!lateLine && lateLine.anim === 'scan-spin', JSON.stringify(lateLine && lateLine.anim))
ok('the long wait also says nothing is added without you', !!lateLine && /مش هنضيف|Nothing is added/i.test(lateLine.text), JSON.stringify(lateLine && lateLine.text))
ok('the first line is the calm short one, not the slow one', /بنقرا|Reading the photo/i.test(firstLine) && !/بطيء|slow/i.test(firstLine), firstLine)
await p.screenshot({ path: '/tmp/scan-reading-slow.png' })
await p.waitForSelector('.scan-list .scan-row', { timeout: 20000 })
scanDelay = 1200

await b.close()
srv.close()
console.log(`TOTAL ${t} FAIL ${f}`)
process.exit(f ? 1 : 0)
