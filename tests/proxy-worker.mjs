// tests/proxy-worker.mjs - اختبار السيرفر (proxy/worker.js) من غير Cloudflare ومن غير مفتاح.
// بنستبدل fetch بسيرفر وهمي بيرد زي جوجل، وبنشوف كل حالة.
//   node tests/proxy-worker.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const src = fs.readFileSync(path.join(here, '..', 'proxy', 'worker.js'), 'utf8')
const tmp = '/tmp/baraka-worker-test.mjs'
fs.writeFileSync(tmp, src)
const worker = (await import('file://' + tmp + '?v=' + Date.now())).default

let t = 0, f = 0
const ok = (name, cond, extra = '') => { t++; if (!cond) f++; console.log(cond ? 'PASS' : 'FAIL', name, extra) }

// سيرفر جوجل الوهمي
let calls = []
const REAL_FETCH = globalThis.fetch
globalThis.fetch = async (url, init) => {
  const body = JSON.parse(init.body)
  calls.push({ model: body.model, key: init.headers['x-goog-api-key'] })
  if (body.model === 'gemini-4-hydrogen') {
    return new Response(JSON.stringify({ error: { message: 'high demand', code: 'service_unavailable' } }), { status: 503 })
  }
  if (body.model === 'gemini-3.5-flash-lite' || body.model === 'gemini-3.1-flash-lite') {
    return new Response(JSON.stringify({ steps: [{ type: 'model_output', content: [{ type: 'text', text: '{"name":"طاجن","minutes":30,"serves":2,"ingredients":["طماطم"],"steps":["اطبخ"]}' }] }] }), { status: 200 })
  }
  return new Response('{}', { status: 500 })
}

const env = { GEMINI_KEY: 'TEST_KEY', ALLOWED_ORIGINS: 'https://demo.example,https://mina.github.io' }
const call = (method, origin, body, ip = '1.2.3.4') => worker.fetch(new Request('https://proxy.example/', {
  method,
  headers: { Origin: origin, 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
  body: body ? JSON.stringify(body) : undefined,
}), env)

const goodPrompt = 'اكتب وصفة من: طماطم 2 كجم، فراخ 1 كجم، أرز 1 كجم. رد بـ JSON بس.'

let r = await call('OPTIONS', 'https://demo.example')
ok('preflight 204', r.status === 204)
ok('preflight allows the demo origin', r.headers.get('Access-Control-Allow-Origin') === 'https://demo.example')

r = await call('POST', 'https://evil.example', { prompt: goodPrompt })
ok('wrong origin -> 403', r.status === 403, String(r.status))

r = await worker.fetch(new Request('https://proxy.example/', { method: 'POST', headers: { Origin: 'https://demo.example' }, body: JSON.stringify({ prompt: goodPrompt }) }), { ALLOWED_ORIGINS: 'https://demo.example' })
ok('missing key -> 500', r.status === 500)

r = await call('POST', 'https://demo.example', { prompt: 'short' })
ok('short prompt -> 400', r.status === 400)

r = await call('POST', 'https://demo.example', { prompt: goodPrompt })
const body = await r.json()
ok('success 200', r.status === 200, String(r.status))
ok('fallback model used after 503', calls[0].model === 'gemini-4-hydrogen' && calls[1].model === 'gemini-3.5-flash-lite', JSON.stringify(calls.map(c => c.model)))
ok('key sent server-side only', calls[0].key === 'TEST_KEY')
ok('returns the text', typeof body.text === 'string' && body.text.includes('طاجن'))
ok('no key in the response', !JSON.stringify(body).includes('TEST_KEY'))
ok('cors header on the answer', r.headers.get('Access-Control-Allow-Origin') === 'https://demo.example')

// rate limit: 20 per IP per hour (الطلب الأول اتحسب فوق)
let limited = 0
for (let i = 0; i < 25; i++) {
  const rr = await call('POST', 'https://demo.example', { prompt: goodPrompt }, '9.9.9.9')
  if (rr.status === 429) limited++
}
ok('rate limit: 20 per hour, then blocked', limited === 5, `blocked ${limited} of 25`)

// يوم جديد = عداد جديد (بنحاكي بتغيير التاريخ صعب، فبنتأكد إن الزائر التاني لسه شغال)
r = await call('POST', 'https://demo.example', { prompt: goodPrompt }, '5.5.5.5')
ok('a different visitor still works', r.status === 200, String(r.status))

globalThis.fetch = REAL_FETCH
console.log(`TOTAL ${t} FAIL ${f}`)
process.exit(f ? 1 : 0)
