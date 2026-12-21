// tests/proxy-scan.mjs - اختبار مسار قراءة الصور في السيرفر (proxy/worker.js -> POST /scan)
// من غير Cloudflare ومن غير مفتاح: بنستبدل fetch بسيرفر وهمي بيرد زي جوجل، وبنشوف كل حالة.
//   node tests/proxy-scan.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const src = fs.readFileSync(path.join(here, '..', 'proxy', 'worker.js'), 'utf8')
const tmp = '/tmp/baraka-worker-scan-test.mjs'
fs.writeFileSync(tmp, src)
const worker = (await import('file://' + tmp + '?v=' + Date.now())).default

let t = 0, f = 0
const ok = (name, cond, extra = '') => { t++; if (!cond) f++; console.log(cond ? 'PASS' : 'FAIL', name, extra) }

const iso = (d) => { const x = new Date(); x.setDate(x.getDate() + d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }

// سيرفر جوجل الوهمي
let calls = []
let reply = null // اللي الموديل "بيرجعه" في الاختبار الحالي
const REAL_FETCH = globalThis.fetch
globalThis.fetch = async (url, init) => {
  const body = JSON.parse(init.body)
  calls.push({ model: body.model, input: body.input, schema: body.response_format })
  if (body.model === 'gemini-4-hydrogen' && reply !== 'primary-ok') {
    return new Response(JSON.stringify({ error: { message: 'high demand', code: 'service_unavailable' } }), { status: 503 })
  }
  const text = typeof reply === 'string' ? reply : JSON.stringify(reply)
  return new Response(JSON.stringify({ steps: [{ type: 'model_output', content: [{ type: 'text', text }] }] }), { status: 200 })
}

const env = { GEMINI_KEY: 'TEST_KEY', ALLOWED_ORIGINS: 'https://demo.example' }
const ORIGIN = 'https://demo.example'
const call = (path, method, body, ip = '1.2.3.4', origin = ORIGIN) => worker.fetch(new Request('https://proxy.example' + path, {
  method,
  headers: { Origin: origin, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
  body: body ? JSON.stringify(body) : undefined,
}), env)

// صورة وهمية صغيرة (base64 حقيقي الشكل، مش لازم تكون صورة فعلية)
const IMAGE = 'A'.repeat(500)
const goodBody = { image: IMAGE, mimeType: 'image/jpeg' }

// ---- الحمايات (نفس اللي على مسار الوصفات) ----
let r = await call('/scan', 'OPTIONS', null)
ok('preflight 204 on /scan', r.status === 204)
ok('preflight allows the site origin', r.headers.get('Access-Control-Allow-Origin') === ORIGIN)

r = await call('/scan', 'POST', goodBody, '1.2.3.4', 'https://evil.example')
ok('wrong origin -> 403 on /scan', r.status === 403, String(r.status))

r = await call('/scan', 'GET', null)
ok('GET -> 405 on /scan', r.status === 405, String(r.status))

r = await worker.fetch(new Request('https://proxy.example/scan', { method: 'POST', headers: { Origin: ORIGIN }, body: JSON.stringify(goodBody) }), { ALLOWED_ORIGINS: ORIGIN })
ok('missing key -> 500 on /scan', r.status === 500, String(r.status))

// ---- التحقق من الصورة نفسها ----
r = await call('/scan', 'POST', { image: 'short', mimeType: 'image/jpeg' })
ok('tiny image -> 400 bad_image', r.status === 400 && (await r.json()).error === 'bad_image')

r = await call('/scan', 'POST', { image: IMAGE, mimeType: 'image/gif' })
ok('gif -> 400 bad_image_type', r.status === 400 && (await r.json()).error === 'bad_image_type')

r = await call('/scan', 'POST', { image: 'A'.repeat(6_000_000), mimeType: 'image/jpeg' })
ok('huge image -> 413 image_too_large', r.status === 413 && (await r.json()).error === 'image_too_large')

// ---- نجاح: الصورة بتوصل لجوجل كصورة، والرد بيتنضف ----
calls = []
reply = {
  items: [
    { name: 'لبن جهينة', nameEn: 'Juhayna milk', quantity: 1, unit: 'liter', expiryDate: iso(6), basis: 'package', confident: true },
    { name: 'طماطم', nameEn: 'Tomatoes', quantity: null, unit: 'kg', expiryDate: iso(5), basis: 'shelf-life', confident: true },
    { name: 'علبة مجهولة', nameEn: 'Unknown can', quantity: 2, unit: 'pack', expiryDate: iso(30), basis: 'unsure', confident: false },
    { name: 'جبنة', nameEn: 'Cheese', quantity: 0.5, unit: 'kg', expiryDate: iso(-3), basis: 'package', confident: true },
    { name: 'زبادي', nameEn: 'Yogurt', quantity: 1, unit: 'pack', expiryDate: '', basis: 'unreadable', confident: false },
    { name: '', nameEn: '', quantity: 1, unit: 'kg', expiryDate: iso(2), basis: 'package', confident: true },
    'مش صنف',
  ],
}
r = await call('/scan', 'POST', goodBody, '9.9.9.9')
const out = await r.json()
ok('scan success 200', r.status === 200, String(r.status))
ok('fallback model used for the scan too', calls.length === 2 && calls[1].model === 'gemini-3.5-flash-lite', JSON.stringify(calls.map(c => c.model)))
const sent = calls[1].input
ok('input is a list of text + image', Array.isArray(sent) && sent.length === 2 && sent[0].type === 'text' && sent[1].type === 'image', JSON.stringify(sent && sent.map(p => p && p.type)))
ok('the image bytes go to Google unchanged', sent[1].data === IMAGE && sent[1].mime_type === 'image/jpeg')
ok('the prompt asks for the date basis and says today', /basis/.test(sent[0].text) && new RegExp(iso(0)).test(sent[0].text))
ok('the schema is sent', !!calls[1].schema && calls[1].schema.mime_type === 'application/json')
ok('junk rows and empty names are dropped', out.items.length === 5, JSON.stringify(out.items.map(i => i.name)))
ok('a date from the package is kept', out.items[0].expiryDate === iso(6) && out.items[0].basis === 'package' && out.items[0].confident === true)
ok('a typical shelf life is kept and marked as such', out.items[1].expiryDate === iso(5) && out.items[1].basis === 'shelf-life')
ok('an unsure item comes back with no date', out.items[2].expiryDate === '' && out.items[2].confident === false && out.items[2].basis === 'unsure')
ok('a past date is dropped instead of being trusted', out.items[3].expiryDate === '' && out.items[3].confident === false, out.items[3].expiryDate)
ok('an unreadable printed date is kept as unreadable, not turned into an estimate', out.items[4].basis === 'unreadable' && out.items[4].expiryDate === '' && out.items[4].confident === false, JSON.stringify(out.items[4]))
ok('no key in the response', !JSON.stringify(out).includes('TEST_KEY'))

// ---- رد مش مفهوم، وبعده رد فاضي ----
calls = []
reply = 'أهلاً! الصورة فيها أكل كتير.'
r = await call('/scan', 'POST', goodBody, '8.8.8.8')
ok('unreadable model answer -> 422 no_items', r.status === 422 && (await r.json()).error === 'no_items', String(r.status))

calls = []
reply = { items: [] }
r = await call('/scan', 'POST', goodBody, '7.7.7.7')
ok('empty list -> 422 no_items', r.status === 422 && (await r.json()).error === 'no_items', String(r.status))

// ---- سلسلة الموديلات، وقواعد التاريخ في الطلب نفسه ----
calls = []
reply = { items: [{ name: 'أرز', nameEn: 'Rice', quantity: 1, unit: 'kg', expiryDate: iso(200), basis: 'shelf-life', confident: true }] }
r = await call('/scan', 'POST', goodBody, '9.9.9.9')
ok('model chain: hydrogen, then 3.5 flash-lite', calls.map((c) => c.model).join(',') === 'gemini-4-hydrogen,gemini-3.5-flash-lite', calls.map((c) => c.model).join(','))
const scanPromptText = (calls[0] && calls[0].input && calls[0].input[0] && calls[0].input[0].text) || ''
ok('prompt: a receipt header date is the day it was bought, not an item date', /till slip/i.test(scanPromptText) && /day it was bought/i.test(scanPromptText), scanPromptText.slice(0, 80))
ok('prompt: one date repeated across items is not a package date', /Never copy one date across several items/i.test(scanPromptText))
ok('prompt: a shelf photo with no visible date allows no "package" row', /shelf/i.test(scanPromptText) && /NO item may have basis "package"/.test(scanPromptText))
ok('prompt: package needs the date on that product own package in the photo', /product's own package/i.test(scanPromptText))

// ---- حدود الحصة على الصور ----
let last = 0
for (let i = 0; i < 42; i++) {
  reply = { items: [{ name: 'أرز', nameEn: 'Rice', quantity: 1, unit: 'kg', expiryDate: iso(200), basis: 'shelf-life', confident: true }] }
  last = await call('/scan', 'POST', goodBody, '5.5.5.5')
}
ok('image quota: 40 per hour, then blocked', last.status === 429 && (await last.json()).error === 'rate_limit', String(last.status))

// ---- مسار الوصفات زي ما هو ----
calls = []
reply = { items: [] }
r = await call('/', 'POST', { prompt: 'اكتب وصفة من الطماطم والأرز، رد JSON بس' }, '6.6.6.6')
const recipeOut = await r.json()
ok('the recipe route still answers with text', r.status === 200 && typeof recipeOut.text === 'string')
ok('the recipe route sends a plain string input', typeof calls[0].input === 'string', typeof calls[0].input)

globalThis.fetch = REAL_FETCH
console.log(`TOTAL ${t} FAIL ${f}`)
process.exit(f ? 1 : 0)
