import puppeteer from 'puppeteer-core'
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-gpu'],headless:'new'})
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
let t=0,f=0; const ok=(n,c,x='')=>{t++;if(!c){f++;console.log('FAIL',n,x)}}
const names=['home','fridge','recipes','donate','impact','challenges','about']
for (const lang of ['ar','en']) for (const dark of [false,true]) for (const w of [1366,390]) {
  const p=await b.newPage(); await p.setViewport({width:w,height:900}); const errs=[]
  p.on('pageerror',e=>errs.push(String(e))); p.on('console',m=>m.type()==='error'&&errs.push(m.text()))
  await p.evaluateOnNewDocument((l,d)=>{if(!sessionStorage.getItem('i')){localStorage.clear();sessionStorage.setItem('i','1')};localStorage.setItem('baraka-lang',l);localStorage.setItem('baraka-dark',String(d))},lang,dark)
  await p.goto(new URL('../index.html', import.meta.url).href); await sleep(500)
  const fonts=await p.evaluate(async()=>{await document.fonts.ready;return [...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family+f.weight).length})
  ok(`${lang} fonts loaded offline from bundle`,fonts>0,String(fonts))
  if(false && !(await p.evaluate(()=>document.documentElement.classList.contains('dark')||document.body.classList.contains('dark')||!!document.querySelector('.dark')))) { await p.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.querySelector('svg')&&/moon|dark|theme|داكن|ثيم/i.test(x.getAttribute('aria-label')||''));b&&b.click()}); await sleep(200) }
  for (let i=0;i<7;i++){
    if(w>800) await p.evaluate(i=>document.querySelectorAll('.top-nav button')[i].click(),i); else { await p.evaluate(()=>document.querySelector('.menu-button').click()); await sleep(250); await p.evaluate(i=>document.querySelectorAll('.side-nav button')[i].click(),i) } await sleep(350)
    const r=await p.evaluate(()=>{const nm=e=>(e.getAttribute('aria-label')||e.innerText||e.getAttribute('title')||e.getAttribute('alt')||'').trim()
      const bad=[...document.querySelectorAll('button,a[href],[role=button]')].filter(e=>e.offsetParent!==null&&!e.closest('[aria-hidden=true]')&&!nm(e)).map(e=>e.outerHTML.slice(0,90))
      const inputs=[...document.querySelectorAll('input,select,textarea')].filter(e=>e.offsetParent!==null&&!(e.getAttribute('aria-label')||e.labels?.length||e.closest('label'))).map(e=>e.outerHTML.slice(0,90))
      const imgs=[...document.querySelectorAll('img')].filter(e=>!e.hasAttribute('alt')).length
      const h1=document.querySelectorAll('h1').length
      const small=[...document.querySelectorAll('button,a[href]')].filter(e=>{const r=e.getBoundingClientRect();return e.offsetParent!==null&&r.width>0&&(r.height<30||r.width<30)&&!!nm(e)||false}).length
      return {bad,inputs,imgs,h1,small,ov:document.documentElement.scrollWidth>document.documentElement.clientWidth,dark:document.documentElement.classList.contains('dark'),dir:document.documentElement.dir,lang:document.documentElement.lang}})
    const tag=`${lang}${dark?'-dark':''}-${w}-${names[i]}`
    ok(tag+' buttons/links have names',r.bad.length===0,JSON.stringify(r.bad)); ok(tag+' inputs labelled',r.inputs.length===0,JSON.stringify(r.inputs)); ok(tag+' imgs alt',r.imgs===0)
    ok(tag+' no overflow',!r.ov); ok(tag+' dir/lang match',r.dir===(lang==='ar'?'rtl':'ltr')&&r.lang===lang,r.dir+r.lang)
    if(dark) ok(tag+' dark theme active',r.dark)
    if(i===0&&w===1366) console.log('INFO',tag,'h1:',r.h1)
    if (w===1366 && ['home','donate','challenges'].includes(names[i])) await p.screenshot({path:`/tmp/a11y-${tag}.png`})
  }
  ok(`${lang}${dark?'-dark':''}-${w} no console errors`,errs.length===0,errs.join(';'))
  await p.close()
}
console.log('TOTAL',t,'FAIL',f); await b.close()
