import puppeteer from 'puppeteer-core'
const PAGE = new URL('../index.html', import.meta.url).href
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
let seenRequest = null
await p.setRequestInterception(true)
p.on('request', req => {
  if (req.url().includes('generativelanguage.googleapis.com')) {
    if (req.method() === 'OPTIONS') {
      req.respond({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type,x-goog-api-key', 'access-control-allow-methods': 'POST,OPTIONS', 'access-control-max-age': '3600' } })
      return
    }
    seenRequest = { url: req.url(), method: req.method(), headers: req.headers(), body: req.postData() }
    req.respond({
      status: 200,
      headers: { 'content-type': 'application/json; charset=UTF-8', 'access-control-allow-origin': '*' },
      body: JSON.stringify({
        id: 'int_test',
        model: 'gemini-4-hydrogen',
        steps: [
          { type: 'user_input', content: [{ type: 'text', text: 'prompt' }] },
          { type: 'model_output', content: [{ type: 'text', text: JSON.stringify(recipe) }] },
        ],
      }),
    })
    return
  }
  req.continue()
})
await p.setViewport({ width: 1440, height: 1100 })
await p.evaluateOnNewDocument((foods) => {
  localStorage.clear()
  localStorage.setItem('baraka-lang', 'ar')
  localStorage.setItem('baraka2-foods', JSON.stringify(foods))
  localStorage.setItem('baraka2-log', JSON.stringify([]))
  localStorage.setItem('baraka-ai-key', 'MOCK_KEY')
}, foods)
await p.goto(PAGE)
await sleep(400)
await p.evaluate(() => [...document.querySelectorAll('.top-nav button')].find(b => b.dataset.page === 'recipes').click())
await sleep(400)
await p.evaluate(() => document.querySelector('[data-act="ai-run"]').click())
await sleep(1200)
console.log('REQUEST SENT:', JSON.stringify({ url: seenRequest && seenRequest.url, method: seenRequest && seenRequest.method, key: seenRequest && seenRequest.headers['x-goog-api-key'], body: seenRequest && seenRequest.body }, null, 1).slice(0, 1500))
const card = await p.evaluate(() => document.querySelector('.ai-card')?.innerText)
console.log('--- PROMPT SENT TO GEMINI:\n' + await p.evaluate(() => aiPrompt()))
console.log('--- CARD TEXT:\n' + card)
console.log('--- escaped <b> kept as text:', await p.evaluate(() => {
  const li = [...document.querySelectorAll('.ai-recipe ol li')].find(x => x.textContent.includes('<b>test</b>'))
  return { found: !!li, hasBoldTag: !!document.querySelector('.ai-recipe ol b:not(:first-child)') }
}))
await p.screenshot({ path: '/tmp/shot-ai-done-ar.png' })
await p.evaluate(() => document.querySelector('[data-act="theme"]').click())
await sleep(400)
await p.screenshot({ path: '/tmp/shot-ai-done-ar-dark.png' })
console.log('errors:', errors)
await b.close()
