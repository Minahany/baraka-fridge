import puppeteer from 'puppeteer-core'
const url=new URL('../index.html', import.meta.url).href
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-gpu'],headless:'new'})
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
const ok=(n,c,x='')=>console.log(c?'PASS':'FAIL',n,x)
for (const [vp,w,h] of [['desktop',1366,900],['phone',390,844]]) for (const lang of ['ar','en']) {
  const p=await b.newPage(); await p.setViewport({width:w,height:h}); const errs=[]
  p.on('pageerror',e=>errs.push(String(e))); p.on('console',m=>m.type()==='error'&&errs.push(m.text()))
  await p.evaluateOnNewDocument(l=>{ if(!sessionStorage.getItem('i')){localStorage.clear();sessionStorage.setItem('i','1');localStorage.setItem('baraka-lang',l)} },lang)
  await p.goto(url); await sleep(600)
  const T=()=>p.evaluate(()=>document.body.innerText)
  const nav=async i=>{ if(w>800) await p.evaluate(i=>document.querySelectorAll('.top-nav button')[i].click(),i); else { await p.evaluate(()=>document.querySelector('.menu-button').click()); await sleep(250); await p.evaluate(i=>document.querySelectorAll('.side-nav button')[i].click(),i) } await sleep(400) }
  const tag=`${vp}-${lang}`
  await nav(1); ok(tag+' fridge empty', (await p.evaluate(()=>document.querySelectorAll('.food-card, .food-row, .fridge-item').length))===0, (await T()).replace(/\n/g,' | ').slice(0,200))
  await nav(2); let t=await T(); ok(tag+' recipes: no recipe yet', !(await p.evaluate(()=>!!document.querySelector('.recipe-body'))))
  await p.screenshot({path:`/tmp/recipes-${tag}-empty-recipes.png`})
  await nav(1)
  for (const [name,q] of [['طماطم','2'],['بصل','1'],['بيض','6']]) {
    await p.evaluate(()=>document.querySelector('.page-head .primary-button').click()); await sleep(200)
    const ins=await p.$$('.modal input'); await ins[0].type(name); await ins[1].type(q)
    await p.evaluate(()=>document.querySelector('.modal .primary-button').click()); await sleep(300)
  }
  await nav(2); t=await T()
  ok(tag+' auto-selected + recipe', /Ingredients|المكونات\n/.test(t), '')
  const info=await p.evaluate(()=>({h:document.querySelector('.recipe-body h2')?.innerText, ing:document.querySelectorAll('.ing-list li').length, steps:document.querySelectorAll('.recipe-body ol li').length, n:document.querySelectorAll('.lib-card').length}))
  ok(tag+' recipe complete', info.ing>=3&&info.steps>=3, JSON.stringify(info))
  await p.screenshot({path:`/tmp/recipes-${tag}-recipe.png`})
  // fallback in fresh page
  await p.evaluate(()=>{localStorage.removeItem('baraka2-foods')}); await p.reload(); await sleep(500)
  await nav(1)
  await p.evaluate(()=>document.querySelector('.page-head .primary-button').click()); await sleep(200)
  const ins=await p.$$('.modal input'); await ins[0].type('qwerty'); await ins[1].type('1')
  await p.evaluate(()=>document.querySelector('.modal .primary-button').click()); await sleep(300)
  await nav(2); await sleep(200)
  const fb=await p.evaluate(()=>({h:document.querySelector('.recipe-body h2')?.innerText, badge:document.querySelector('.recipe-badge')?.innerText, ing:document.querySelectorAll('.ing-list li').length, steps:document.querySelectorAll('.recipe-body ol li').length}))
  ok(tag+' nonsense word: no fallback recipe, nothing added', !fb.h&&fb.ing===0&&fb.steps===0, JSON.stringify(fb))
  await p.screenshot({path:`/tmp/recipes-${tag}-fallback.png`})
  ok(tag+' overflow', !(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth)))
  ok(tag+' no errors', errs.length===0, errs.join(';'))
  await p.close()
}
await b.close()
