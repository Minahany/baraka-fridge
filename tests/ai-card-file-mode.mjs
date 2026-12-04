import puppeteer from 'puppeteer-core'
// فتح الموقع كملف (file://): السيرفر مش هيشتغل (Origin = null)، فلازم يظهر مفتاح المستخدم ورسالة واضحة.
// وفي وضع السيرفر لو الاتصال فشل لازم تظهر رسالة عربي مفهومة مش "Failed to fetch".
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'], headless: 'new' })
const sleep = ms => new Promise(r => setTimeout(r, ms))
const d = new Date(); d.setDate(d.getDate() + 3); const iso = d.toISOString().slice(0, 10)
const foods = [{ id: 1, name: 'زبادي', quantity: '', qty: [0.5, 'kg'], price: 0, expiry: iso, addedAt: iso }]
let t = 0, f = 0
const ok = (n, c) => { t++; if (!c) f++; console.log(c ? 'PASS' : 'FAIL', n) }
async function open(url) {
  const p = await b.newPage(); const errs = []; let proxyCalls = 0
  p.on('pageerror', e => errs.push(e.message))
  p.on('request', r => { if (r.url().includes('workers.dev')) proxyCalls++ })
  await p.evaluateOnNewDocument((foods) => { localStorage.clear(); localStorage.setItem('baraka-lang', 'ar'); localStorage.setItem('baraka2-foods', JSON.stringify(foods)); localStorage.setItem('baraka2-log', '[]') }, foods)
  await p.goto(url); await sleep(500)
  await p.evaluate(() => [...document.querySelectorAll('.top-nav button')].find(x => x.dataset.page === 'recipes').click()); await sleep(400)
  return { p, errs, calls: () => proxyCalls }
}
// 1) file://
{
  const { p, errs, calls } = await open(new URL('../index.html', import.meta.url).href)
  const card = await p.evaluate(() => document.querySelector('.ai-card').innerText)
  ok('file: shows key box', await p.evaluate(() => !!document.querySelector('.ai-card input[type=password]')))
  ok('file: no "runs without key" claim', !card.includes('شغال من غير مفتاح'))
  ok('file: points to online link', await p.evaluate(() => !!document.querySelector('.ai-card a[href="https://minahany.github.io/baraka-fridge/"]')))
  ok('file: never calls the proxy', calls() === 0)
  ok('file: no page errors', errs.length === 0)
  await p.screenshot({ path: '/tmp/shot-file-origin-fixed.png' })
}
// 2) http + server unreachable -> friendly message
const srv = http.createServer((q, r) => { const fp = path.join(new URL('..', import.meta.url).pathname, q.url === '/' ? 'index.html' : q.url.split('?')[0]); fs.readFile(fp, (e, x) => { if (e) { r.writeHead(404); r.end() } else { r.writeHead(200, { 'content-type': fp.endsWith('.js') ? 'text/javascript' : fp.endsWith('.css') ? 'text/css' : fp.endsWith('.html') ? 'text/html' : 'application/octet-stream' }); r.end(x) } }) }).listen(0)
{
  const { p } = await open(`http://127.0.0.1:${srv.address().port}/`)
  await p.evaluate(() => { BARAKA_CONFIG.proxyUrl = 'http://127.0.0.1:9/' })
  await p.evaluate(() => document.querySelector('[data-act="ai-run"]').click()); await sleep(1500)
  const card = await p.evaluate(() => document.querySelector('.ai-card').innerText)
  ok('unreachable: friendly Arabic message', card.includes('مقدرتش أوصل للسيرفر'))
  ok('unreachable: no raw Failed to fetch', !card.includes('Failed to fetch'))
  ok('unreachable: no key hint line', !card.includes('لو الرسالة عن المفتاح'))
}
srv.close(); await b.close()
console.log('TOTAL', t, 'FAIL', f)
process.exit(f ? 1 : 0)
