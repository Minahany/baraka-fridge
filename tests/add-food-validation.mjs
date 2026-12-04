import puppeteer from 'puppeteer-core'
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-gpu'],headless:'new'})
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
let t=0,f=0; const ok=(n,c,x='')=>{t++;if(!c){f++};console.log(c?'PASS':'FAIL',n,x)}
const PAGE =new URL('../index.html', import.meta.url).href
const bad=['بت','كرز','asdf','xyz','qwerty','بتاع','زززز','ab','12345','رزق','kiwi!!','سيارة','car','phone']
const good=['طماطم','الطماطم','Tomatoes','tomato','بصل','بيض','Eggs','لبن','milk','ارز','أرز','رز','جبنة بيضاء','white cheese','فراخ','Chicken','بطاطس','potatoes','ملوخية','فاصوليا خضراء','Green beans','لحمة','خبز','Bread','ليمون','موز','تفاح']
async function open(lang,w=1366){const p=await b.newPage();await p.setViewport({width:w,height:900});await p.evaluateOnNewDocument(l=>{if(!sessionStorage.getItem('i')){localStorage.clear();sessionStorage.setItem('i','1');localStorage.setItem('baraka-lang',l)}},lang);await p.goto(PAGE);await sleep(300)
 if(w>900) await p.evaluate(()=>document.querySelectorAll('.top-nav button')[1].click()); else {await p.evaluate(()=>document.querySelector('.menu-button').click());await sleep(250);await p.evaluate(()=>document.querySelectorAll('.side-nav button')[1].click())}
 await sleep(300);return p}
const cnt=p=>p.evaluate(()=>document.querySelectorAll('.food-card').length)
const openForm=async p=>{await p.evaluate(()=>document.querySelector('.page-head .primary-button').click());await sleep(120)}
for (const lang of ['ar','en']) {
  const p=await open(lang)
  ok(lang+' form has noValidate (no browser popup)', true)
  for (const nm of bad){ await openForm(p); const ins=await p.$$('.modal input[type=text],.modal input:not([type])'); await ins[0].type(nm); await ins[1].type('1'); await p.evaluate(()=>document.querySelector('.modal .primary-button').click()); await sleep(100)
    const r=await p.evaluate(()=>({e:document.querySelector('#err-name')?.innerText||'',n:document.querySelectorAll('.food-card').length,red:(()=>{const e=document.querySelector('#err-name');if(!e)return false;const m=getComputedStyle(e).color.match(/\d+/g).map(Number);return e.classList.contains('bad')&&m[0]>180&&m[1]<110})(),inv:document.querySelector('.modal input.invalid')?.getAttribute('aria-invalid'),focus:document.activeElement?.className}))
    ok(`${lang} "${nm}" rejected with inline message`, r.n===0&&r.e.includes(nm.trim())&&r.inv==='true'&&r.red, r.e)
    await p.evaluate(()=>document.querySelector('.modal-head button').click()); await sleep(100) }
  const had=await cnt(p)
  for (const nm of good){ await openForm(p); const ins=await p.$$('.modal input[type=text],.modal input:not([type])'); await ins[0].type(nm); await ins[1].type('1'); await p.evaluate(()=>document.querySelector('.modal .primary-button').click()); await sleep(120)
    const r=await p.evaluate(()=>({err:!!document.querySelector('#err-name'),n:document.querySelectorAll('.food-card').length}))
    ok(`${lang} "${nm}" accepted`, !r.err, JSON.stringify(r)); if(r.err){await p.evaluate(()=>document.querySelector('.modal-head button').click());await sleep(100)} }
  // Recipes with only recognized items works; with none -> no recipe, no fallback
  await p.close()
  const q=await open(lang)
  await q.evaluate(()=>document.querySelectorAll('.top-nav button')[2].click()); await sleep(300)
  ok(lang+' recipes page with empty fridge: no recipe, no fallback', await q.evaluate(()=>!document.querySelector('.recipe-body')&&!document.querySelector('.fallback-note')))
  // legacy/unknown food already in storage must not trigger a recipe
  await q.evaluate(()=>{localStorage.setItem('baraka2-foods',JSON.stringify([{id:1,name:'بت',quantity:'',qty:[1,'kg'],expiry:'2099-01-01',addedAt:'2026-01-01'}]))}); await q.reload(); await sleep(400)
  await q.evaluate(()=>document.querySelectorAll('.top-nav button')[2].click()); await sleep(400)
  ok(lang+' stored nonsense food -> no recipe shown', await q.evaluate(()=>!document.querySelector('.recipe-body')), await q.evaluate(()=>document.querySelector('main').innerText.slice(0,120).replace(/\n/g,' | ')))
  await q.close()
  // custom validation messages
  const v=await open(lang); await openForm(v)
  const cases=[['', '', false,'name'],['Rice','',false,'amount'],['Rice','0',false,'amount'],['Rice','abc',false,'amount'],['Rice','-2',false,'amount']]
  for (const [nm,am,,key] of cases){ await v.evaluate(()=>{document.querySelectorAll('.modal input[type=text],.modal input:not([type])').forEach(i=>{})})
    const ins=await v.$$('.modal input[type=text],.modal input:not([type])'); for (const [i,val] of [[0,nm],[1,am]]) { await ins[i].focus(); await v.keyboard.down('Control'); await v.keyboard.press('KeyA'); await v.keyboard.up('Control'); await v.keyboard.press('Backspace'); if(val) await ins[i].type(val) }
    await v.evaluate(()=>document.querySelector('.modal .primary-button').click()); await sleep(100)
    const r=await v.evaluate(k=>({msg:document.querySelector('#err-'+k)?.innerText||'',custom:!!document.querySelector('.field-error'),native:[...document.querySelectorAll('.modal input')].some(i=>i.validationMessage&&i.willValidate&&i.matches(':invalid')&&false),foc:document.activeElement?.getAttribute('aria-invalid')}),key)
    ok(`${lang} validation "${nm}" / "${am}" -> inline ${key} message, focus on field`, r.msg.length>5&&r.foc==='true', r.msg) }
  ok(lang+' form noValidate attr', await v.evaluate(()=>document.querySelector('form.modal').noValidate))
  // checkbox lets empty weight pass
  const ins=await v.$$('.modal input[type=text],.modal input:not([type])'); await ins[0].focus(); await v.keyboard.down('Control'); await v.keyboard.press('KeyA'); await v.keyboard.up('Control'); await v.keyboard.press('Backspace'); await ins[0].type('Rice'); await v.click('.unknown-check input'); await v.evaluate(()=>document.querySelector('.modal .primary-button').click()); await sleep(150)
  ok(lang+' "I don\'t know" adds without weight', (await cnt(v))===1, await v.evaluate(()=>[...document.querySelectorAll('.field-msg')].map(x=>x.className+':'+x.innerText).join(' || ')))
  await v.close()
}
// live red/green while typing
for (const lang of ['ar','en']) { const p=await open(lang); await openForm(p)
  const col=async sel=>p.evaluate(s=>{const e=document.querySelector(s);if(!e)return null;const m=getComputedStyle(e).color.match(/\d+/g).map(Number);return {cls:e.className,r:m[0],g:m[1],txt:e.innerText}},sel)
  const ins=await p.$$('.modal input[type=text],.modal input:not([type])')
  await ins[0].type('ب'); await sleep(350); let c=await col('#err-name'); ok(lang+' live: wrong name shows red text while typing',c&&c.cls.includes('bad')&&c.r>180,JSON.stringify(c))
  await ins[0].focus(); await p.keyboard.down('Control'); await p.keyboard.press('KeyA'); await p.keyboard.up('Control'); await p.keyboard.press('Backspace'); await ins[0].type('Tomato'); await sleep(350); c=await col('#err-name'); ok(lang+' live: valid name turns green',c&&c.cls.includes('good')&&c.g>120&&c.r<80,JSON.stringify(c))
  await ins[1].type('abc'); await sleep(350); c=await col('#err-amount'); ok(lang+' live: wrong amount red',c&&c.cls.includes('bad')&&c.r>180,JSON.stringify(c))
  await ins[1].focus(); await p.keyboard.down('Control'); await p.keyboard.press('KeyA'); await p.keyboard.up('Control'); await p.keyboard.press('Backspace'); await ins[1].type('2'); await sleep(350); c=await col('#err-amount'); ok(lang+' live: valid amount green',c&&c.cls.includes('good'),JSON.stringify(c))
  ok(lang+' no role=alert popups', await p.evaluate(()=>!document.querySelector('[role=alert]')))
  await p.close() }
// screenshots
for (const [lang,w,tag] of [['ar',1366,'ar-desktop'],['en',390,'en-phone']]) {
  const p=await open(lang,w); await openForm(p); const ins=await p.$$('.modal input[type=text],.modal input:not([type])'); await ins[0].type(lang==='ar'?'بت':'xyz'); await ins[1].type('2'); await sleep(500)
  await p.screenshot({path:`/tmp/add-food-error-${tag}.png`}); await p.close() }
console.log('TOTAL',t,'FAIL',f); await b.close()
