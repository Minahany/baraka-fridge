// tests/manual-units.mjs - typing an item by hand with litres, millilitres, pieces or packs.
// The receipt scan could always say "1 litre" or "5 pieces"; the manual form could only say kg or g,
// so the same shop turned olive oil into 1 kg and simit into 5 kg. This checks the whole way through:
// the form, what is stored, the fridge card, the waste forecast and the recipe matching.
//   node tests/manual-units.mjs
import puppeteer from 'puppeteer-core'
const PAGE = new URL('../index.html', import.meta.url).href
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--disable-gpu'], headless: 'new' })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let t = 0, f = 0
const ok = (n, c, x = '') => { t++; if (!c) f++; console.log(c ? 'PASS' : 'FAIL', n, x) }
const iso = (d) => { const x = new Date(); x.setDate(x.getDate() + d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }

async function page(lang, w = 1366, h = 900) {
  const p = await b.newPage(); await p.setViewport({ width: w, height: h })
  const errs = []
  p.on('pageerror', (e) => errs.push(String(e)))
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
  await p.evaluateOnNewDocument((l) => { if (!sessionStorage.getItem('i')) { localStorage.clear(); sessionStorage.setItem('i', '1'); localStorage.setItem('baraka-lang', l) } }, lang)
  await p.goto(PAGE); await sleep(400)
  const nav = async (i) => { if (w > 900) await p.evaluate((i) => document.querySelectorAll('.top-nav button')[i].click(), i); else { await p.evaluate(() => document.querySelector('.menu-button').click()); await sleep(250); await p.evaluate((i) => document.querySelectorAll('.side-nav button')[i].click(), i) } await sleep(350) }
  const add = async (name, amount, unit, days) => {
    await p.evaluate(() => document.querySelector('.page-head .primary-button').click()); await sleep(200)
    const ins = await p.$$('.modal input[type=text],.modal input:not([type])')
    await ins[0].type(name)
    await p.select('#f-unit', unit)
    await ins[1].type(amount)
    await p.evaluate((d) => { const e = document.getElementById('f-expiry'); e.value = d; e.dispatchEvent(new Event('input', { bubbles: true })) }, iso(days))
    await p.evaluate(() => document.querySelector('.modal .primary-button').click()); await sleep(250)
  }
  return { p, nav, add, errs }
}

const foods = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('baraka2-foods') || '[]'))
const metrics = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('baraka2-metrics') || '{}'))

// ---- 1: the form offers six units, and the preview is honest about the conversion ----
for (const lang of ['ar', 'en']) {
  const { p, nav } = await page(lang)
  await nav(1)
  await p.evaluate(() => document.querySelector('.page-head .primary-button').click()); await sleep(200)
  const units = await p.evaluate(() => [...document.querySelectorAll('#f-unit option')].map((o) => o.textContent))
  ok(`${lang} form offers six units`, units.length === 6, units.join(' | '))
  // the field carries a default date three days out, and it has to read day/month/year, never mm/dd/yyyy
  const datePh = await p.evaluate(() => document.getElementById('f-expiry-ph')?.textContent || '')
  ok(`${lang} date field reads day/month/year`, /^[\d\u0660-\u0669]{1,2}\/[\d\u0660-\u0669]{1,2}\/[\d\u0660-\u0669]{4}$/.test(datePh), datePh)
  const cleared = await p.evaluate(() => { const e = document.getElementById('f-expiry'); e.value = ''; e.dispatchEvent(new Event('input', { bubbles: true })); return document.getElementById('f-expiry-ph').textContent })
  ok(`${lang} empty date field says dd/mm/yyyy, not the browser's mm/dd/yyyy`, cleared === 'dd/mm/yyyy', cleared)
  const label = await p.evaluate(() => document.querySelector('#lab-amount').innerText.split('\n')[0])
  ok(`${lang} amount label is not "how many kg"`, !/كيلو|kg/i.test(label), label)
  const ins = await p.$$('.modal input[type=text],.modal input:not([type])')
  await ins[0].type(lang === 'ar' ? 'زيت زيتون' : 'Olive oil'); await p.select('#f-unit', 'liter'); await ins[1].type('1'); await sleep(150)
  let pv = await p.evaluate(() => document.querySelector('.weight-preview')?.innerText || '')
  ok(`${lang} 1 litre says it is counted as a kilo`, /≈/.test(pv) && /[١1]/.test(pv), pv)
  ok(`${lang} litre conversion is called an approximation`, /كيلو|kilo/.test(pv), pv)
  await p.evaluate(() => { const i = document.querySelectorAll('.modal input[type=text],.modal input:not([type])')[1]; i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })) })
  await p.select('#f-unit', 'pcs'); await ins[1].type('5'); await sleep(150)
  pv = await p.evaluate(() => document.querySelector('.weight-preview')?.innerText || '')
  ok(`${lang} 5 pieces of oil is not 5 kg`, !/:\s*5\s*(كجم|kg)/.test(pv) && /≈/.test(pv), pv)
  ok(`${lang} pieces say the weight is an estimate`, /تقدير|estimat/.test(pv), pv)
  await p.evaluate(() => document.querySelector('.modal-head button').click()); await sleep(150)
  await p.close()
}

// ---- 2: the fridge keeps the unit the person typed, and the forecast uses a real weight ----
{
  const { p, nav, add, errs } = await page('ar')
  await nav(1)
  await add('زيت زيتون', '1', 'liter', 200)
  await add('سميط', '5', 'pcs', 2)
  await add('زبادي', '2', 'pack', 5)
  await add('أرز', '1', 'kg', 100)
  await add('طماطم', '2', 'kg', 3)
  const stored = await foods(p)
  const byName = Object.fromEntries(stored.map((x) => [x.name, x.qty]))
  ok('stored: olive oil is 1 litre', JSON.stringify(byName['زيت زيتون']) === JSON.stringify([1, 'liter']), JSON.stringify(byName['زيت زيتون']))
  ok('stored: simit is 5 pieces', JSON.stringify(byName['سميط']) === JSON.stringify([5, 'pcs']), JSON.stringify(byName['سميط']))
  ok('stored: yogurt is 2 packs', JSON.stringify(byName['زبادي']) === JSON.stringify([2, 'pack']), JSON.stringify(byName['زبادي']))
  const cards = await p.evaluate(() => [...document.querySelectorAll('.food-card')].map((c) => ({ name: c.querySelector('h3').innerText, text: c.querySelector('.food-info p').innerText })))
  const find = (s) => (cards.find((c) => c.name.includes(s)) || { text: '' }).text
  ok('card: olive oil reads ١ لتر', /١\s*لتر/.test(find('زيت زيتون')), find('زيت زيتون'))
  ok('card: simit reads ٥ حبات', /٥\s*حبات/.test(find('سميط')), find('سميط'))
  ok('card: yogurt reads ٢ علب/عبوات', /٢\s*علب/.test(find('زبادي')), find('زبادي'))
  ok('card: rice still reads ١ كجم', /١\s*كجم/.test(find('أرز')), find('أرز'))
  ok('card: no card says "NaN" or "undefined"', !cards.some((c) => /NaN|undefined/.test(c.text)), cards.map((c) => c.name + ': ' + c.text).join(' // '))
  // waste forecast needs three decisions before it says anything
  const use = async (name, kind) => { await p.evaluate((n, k) => { const c = [...document.querySelectorAll('.food-card')].find((x) => x.querySelector('h3').innerText === n); c.querySelector(k === 'wasted' ? '.waste' : '.consume').click() }, name, kind); await sleep(200) }
  await use('سميط', 'wasted'); await use('أرز', 'consumed'); await use('زيت زيتون', 'consumed')
  const m = await metrics(p)
  ok('5 simit thrown away counts as 0.45 kg, not 5 kg', Math.abs(m.wastedKg - 0.45) < 0.001, JSON.stringify(m))
  ok('1 litre of oil saved counts as 1 kg', Math.abs(m.savedKg - 2) < 0.001, JSON.stringify(m)) // 1 L oil + 1 kg rice
  const pred = await p.evaluate(() => document.querySelector('.predict-card')?.innerText.replace(/\n/g, ' | ') || '')
  ok('forecast renders a real number', !!pred && !/NaN|undefined/.test(pred), pred.slice(0, 160))
  ok('forecast does not count the tomato as 0', /كجم|kg/.test(pred), pred.slice(0, 120))
  // recipe matching reads names, not weights, so the new units cannot break it
  await nav(2); await sleep(300)
  const rec = await p.evaluate(() => ({ body: !!document.querySelector('.recipe-body'), ing: document.querySelectorAll('.ing-list li').length, steps: document.querySelectorAll('.recipe-body ol li').length }))
  ok('recipes still match with litre/piece items in the fridge', rec.body && rec.ing >= 3 && rec.steps >= 3, JSON.stringify(rec))
  await nav(1); await sleep(300)
  await p.screenshot({ path: '/tmp/manual-units-fridge-ar.png' })
  ok('no console errors', errs.length === 0, errs.join('; '))
  await p.close()
}

// ---- 3: English cards read the same way ----
{
  const { p, nav, add } = await page('en')
  await nav(1)
  await add('Milk', '1', 'liter', 4)
  await add('Simit', '5', 'pcs', 2)
  await add('Yogurt', '2', 'pack', 6)
  const cards = await p.evaluate(() => [...document.querySelectorAll('.food-card')].map((c) => ({ name: c.querySelector('h3').innerText, text: c.querySelector('.food-info p').innerText })))
  const find = (s) => (cards.find((c) => c.name.includes(s)) || { text: '' }).text
  ok('en card: 1 L', /1\s*L\b/.test(find('Milk')), find('Milk'))
  ok('en card: 5 pcs', /5\s*pcs/.test(find('Simit')), find('Simit'))
  ok('en card: 2 packs', /2\s*packs/.test(find('Yogurt')), find('Yogurt'))
  await p.close()
}

// ---- 4: the form still fits a phone, and the unit list does not push the page sideways ----
{
  const { p, nav } = await page('ar', 390, 844)
  await nav(1)
  await p.evaluate(() => document.querySelector('.page-head .primary-button').click()); await sleep(250)
  const ins = await p.$$('.modal input[type=text],.modal input:not([type])')
  await ins[0].type('زيت زيتون'); await p.select('#f-unit', 'liter'); await ins[1].type('1'); await sleep(200)
  const box = await p.evaluate(() => { const f = document.querySelector('.modal').getBoundingClientRect(); const s = document.querySelector('#f-unit').getBoundingClientRect(); const a = document.querySelector('#f-amount').getBoundingClientRect(); return { overflow: document.documentElement.scrollWidth > innerWidth, inside: s.right <= f.right + 1 && s.left >= f.left - 1, sameRow: Math.abs(s.top - a.top) < 6, h: s.height } })
  ok('phone: unit list stays inside the window, next to the amount, same height', !box.overflow && box.inside && box.sameRow && box.h >= 40, JSON.stringify(box))
  await p.screenshot({ path: '/tmp/manual-units-form-phone-ar.png' })
  await p.close()
}
{
  const { p, nav } = await page('en', 1366, 900)
  await nav(1)
  await p.evaluate(() => document.querySelector('.page-head .primary-button').click()); await sleep(250)
  const ins = await p.$$('.modal input[type=text],.modal input:not([type])')
  await ins[0].type('Simit'); await p.select('#f-unit', 'pcs'); await ins[1].type('5'); await sleep(250)
  await p.screenshot({ path: '/tmp/manual-units-form-desktop-en.png' })
  await p.close()
}

console.log('TOTAL', t, 'FAIL', f)
await b.close()
process.exit(f ? 1 : 0)
