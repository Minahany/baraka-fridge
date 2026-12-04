// Extra checks for the plain HTML/CSS/JS version: search box keeps focus, bell, language, theme, checkbox, persistence, no errors.
import puppeteer from 'puppeteer-core'
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-gpu'],headless:'new'})
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
let t=0,f=0; const ok=(n,c,x='')=>{t++;if(!c){f++};console.log(c?'PASS':'FAIL',n,x)}
const iso=d=>{const x=new Date();x.setDate(x.getDate()+d);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`}
const p=await b.newPage(); const errs=[]; p.on('pageerror',e=>errs.push(String(e))); p.on('console',m=>m.type()==='error'&&errs.push(m.text()))
await p.setViewport({width:1366,height:900})
await p.evaluateOnNewDocument((d)=>{if(!sessionStorage.getItem('i')){localStorage.clear();sessionStorage.setItem('i','1');localStorage.setItem('baraka2-foods',JSON.stringify([{id:1,name:'طماطم',quantity:'',qty:[2,'kg'],expiry:d,addedAt:d},{id:2,name:'بيض',quantity:'',qty:[1,'auto'],est:true,expiry:d,addedAt:d}]))}},iso(1))
await p.goto(new URL('../index.html', import.meta.url).href); await sleep(400)
// bell
await p.evaluate(()=>document.querySelector('.notification').click()); await sleep(100)
ok('bell opens with alerts', await p.evaluate(()=>document.querySelectorAll('.bell-panel button').length)===2)
await p.mouse.click(300,500); await sleep(100)
ok('bell closes on outside click', await p.evaluate(()=>!document.querySelector('.bell-panel')))
// theme + lang + persistence
await p.evaluate(()=>document.querySelectorAll('.top-actions .icon-button')[0].click()); await sleep(100)
ok('dark on', await p.evaluate(()=>document.documentElement.classList.contains('dark')))
await p.evaluate(()=>document.querySelector('.language-pill').click()); await sleep(100)
ok('english + ltr', await p.evaluate(()=>document.documentElement.lang==='en'&&document.documentElement.dir==='ltr'&&document.title==='Baraka × Fridge'))
await p.reload(); await sleep(400)
ok('theme+lang persist', await p.evaluate(()=>document.documentElement.classList.contains('dark')&&document.documentElement.lang==='en'))
ok('foods persist', await p.evaluate(()=>{document.querySelectorAll('.top-nav button')[1].click();return true}) && (await sleep(200), await p.evaluate(()=>document.querySelectorAll('.food-card').length)===2))
// recipes
await p.evaluate(()=>document.querySelectorAll('.top-nav button')[2].click()); await sleep(300)
ok('recipe shown', await p.evaluate(()=>!!document.querySelector('.recipe-body h2')))
await p.evaluate(()=>document.querySelectorAll('.ingredient-list input')[0].click()); await sleep(150)
ok('untick one keeps one checked', await p.evaluate(()=>document.querySelectorAll('.ingredient-list label.checked').length)===1)
await p.evaluate(()=>document.querySelectorAll('.ingredient-list input')[1].click()); await sleep(150)
ok('untick all -> placeholder, no recipe', await p.evaluate(()=>!document.querySelector('.recipe-body')&&!!document.querySelector('.recipe-placeholder')))
await p.click('.lib-search'); await p.keyboard.type('koshari',{delay:30}); await sleep(200)
ok('search keeps focus while typing', await p.evaluate(()=>document.activeElement.classList.contains('lib-search')&&document.activeElement.value==='koshari'))
ok('search filters library', await p.evaluate(()=>{const c=document.querySelectorAll('.lib-card').length;return c>=1&&c<10}))
await p.evaluate(()=>document.querySelector('.lib-card').click()); await sleep(300)
ok('open library recipe', await p.evaluate(()=>/library|المكتبة/i.test(document.querySelector('.recipe-badge').innerText)))
// fridge actions + metrics persistence
await p.evaluate(()=>document.querySelectorAll('.top-nav button')[1].click()); await sleep(200)
await p.evaluate(()=>document.querySelector('.food-actions .consume').click()); await sleep(200)
const m=await p.evaluate(()=>JSON.parse(localStorage.getItem('baraka2-metrics')))
ok('used it updates metrics', m.consumed===1&&m.savedKg>0, JSON.stringify(m))
// html in stored name is escaped
await p.evaluate(()=>{localStorage.setItem('baraka2-foods',JSON.stringify([{id:9,name:'<img src=x onerror=window.__x=1>',quantity:'',qty:[1,'kg'],expiry:'2099-01-01',addedAt:'2026-01-01'}]))}); await p.reload(); await sleep(300)
await p.evaluate(()=>document.querySelectorAll('.top-nav button')[1].click()); await sleep(200)
ok('stored html is shown as text, not run', await p.evaluate(()=>!window.__x&&document.querySelector('.food-info h3').innerText.startsWith('<img')))
ok('no console errors', errs.length===0, errs.join('|'))
console.log('TOTAL',t,'FAIL',f); await b.close()
