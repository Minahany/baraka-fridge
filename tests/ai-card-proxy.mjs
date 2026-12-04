import puppeteer from 'puppeteer-core'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
// بنفتح الموقع من سيرفر محلي (http) مش من file://، لأن file:// بيشتغل بمفتاح المستخدم بس (اتأكد منه في ai-card-file-mode.mjs)
const ROOT = new URL('..', import.meta.url).pathname
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' }
const srv = http.createServer((q, r) => { const f = path.join(ROOT, q.url === '/' ? 'index.html' : decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d) } }) }).listen(0)
const PAGE = `http://127.0.0.1:${srv.address().port}/`
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'], headless: 'new' })
const sleep = ms => new Promise(r => setTimeout(r, ms))
const iso = d => { const x = new Date(); x.setDate(x.getDate() + d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
const foods = [
  { id: 1, name: 'طماطم', quantity: '', qty: [2, 'kg'], price: 30, expiry: iso(1), addedAt: iso(-3) },
  { id: 4, name: 'فراخ', quantity: '', qty: [1, 'kg'], price: 240, expiry: iso(2), addedAt: iso(-1) },
  { id: 5, name: 'أرز', quantity: '', qty: [1, 'kg'], price: 35, expiry: iso(200), addedAt: iso(-10) },
]
const recipe = {
  name: 'طاجن طماطم بالفراخ',
  minutes: 35,
  serves: 3,
  ingredients: ['1 كجم فراخ مقطعة', '2 حبة طماطم', '1 كوب أرز', 'ملح وفلفل وكمون'],
  steps: ['سخّن ملعقة زيت في الطاجن.', 'ضيف الفراخ وقلّبها 5 دقايق.', '<b>test</b> اترك الطاجن على نار هادية 25 دقيقة.'],
  usesFromFridge: ['طماطم', 'فراخ', 'أرز'],
}


const p = await b.newPage()
const errors = []
p.on('pageerror', e => errors.push('PAGEERROR ' + e.message))
let proxyReq = null, googleReq = 0
await p.setRequestInterception(true)
p.on('request', req => {
  const u = req.url()
  if (u.includes('proxy.test')) {
    if (req.method() === 'OPTIONS') { req.respond({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'POST,OPTIONS' } }); return }
    proxyReq = { method: req.method(), headers: req.headers(), body: req.postData() }
    req.respond({ status: 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify({ text: JSON.stringify(recipe), model: 'gemini-4-hydrogen' }) })
    return
  }
  if (u.includes('generativelanguage')) { googleReq++; req.respond({ status: 200, headers: { 'access-control-allow-origin': '*' }, body: '{}' }); return }
  req.continue()
})
await p.setViewport({ width: 1440, height: 1100 })
await p.evaluateOnNewDocument((foods) => {
  localStorage.clear()
  localStorage.setItem('baraka-lang', 'ar')
  localStorage.setItem('baraka2-foods', JSON.stringify(foods))
  localStorage.setItem('baraka2-log', JSON.stringify([]))
}, foods)
await p.goto(PAGE)
await sleep(400)
await p.evaluate(() => { BARAKA_CONFIG.proxyUrl = 'https://proxy.test/'; })
await p.evaluate(() => [...document.querySelectorAll('.top-nav button')].find(b => b.dataset.page === 'recipes').click())
await sleep(400)
let t = 0, f = 0
const ok = (n, c) => { t++; if (!c) f++; console.log(c ? 'PASS' : 'FAIL', n) }
console.log('CARD BEFORE:', await p.evaluate(() => document.querySelector('.ai-card')?.innerText))
ok('no key box needed with proxy', await p.evaluate(() => !document.querySelector('.ai-card input[type=password]')))
await p.evaluate(() => document.querySelector('[data-act="ai-run"]').click())
await sleep(1200)
ok('proxy got the request', !!proxyReq)
ok('browser sent no key header', proxyReq && !proxyReq.headers['x-goog-api-key'])
ok('body has prompt and schema only, no key', proxyReq && Object.keys(JSON.parse(proxyReq.body)).join() === 'prompt,schema')
ok('browser did not call google directly', googleReq === 0)
const card = await p.evaluate(() => document.querySelector('.ai-card')?.innerText)
ok('recipe shown', card.includes('طاجن طماطم بالفراخ'))
await p.screenshot({ path: '/tmp/shot-ai-proxy-ar.png' })
// toggle to own key
await p.evaluate(() => document.querySelector('[data-act="ai-own-key"]').click())
await sleep(300)
ok('own-key toggle shows key input', await p.evaluate(() => !!document.querySelector('.ai-card input[type=password]')))
console.log('errors:', errors)
ok('no page errors', errors.length === 0)
console.log('TOTAL', t, 'FAIL', f)
await b.close()
srv.close()
process.exit(f ? 1 : 0)
