import puppeteer from 'puppeteer-core'
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-gpu'],headless:'new'})
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
let t=0,f=0; const ok=(n,c,x='')=>{t++;if(!c){f++};console.log(c?'PASS':'FAIL',n,x)}
const PAGE =new URL('../index.html', import.meta.url).href
// 1 nav layout at many widths
for (const w of [360,390,768,820,900,901,1024,1100,1180,1280,1366,1440,1536,1920]) for (const lang of ['ar','en']) {
  const p=await b.newPage(); await p.setViewport({width:w,height:800})
  await p.evaluateOnNewDocument(l=>{localStorage.setItem('baraka-lang',l)},lang)
  await p.goto(PAGE); await sleep(250)
  const r=await p.evaluate(()=>{const vis=s=>{const e=document.querySelector(s);return !!e&&getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().height>0}
    const tabs=[...document.querySelectorAll('.top-nav button')]; const tops=new Set(tabs.map(x=>Math.round(x.getBoundingClientRect().top)))
    const nav=document.querySelector('.top-nav'); const nr=nav.getBoundingClientRect()
    const last=tabs.length?tabs[tabs.length-1].getBoundingClientRect():null
    return {top:vis('.top-nav'),bottom:vis('.bottom-nav'),menu:vis('.menu-button'),side:(()=>{const e=document.querySelector('.sidebar');const r=e.getBoundingClientRect();return getComputedStyle(e).display!=='none'&&getComputedStyle(e).visibility!=='hidden'&&r.right>0&&r.left<innerWidth})(),rows:tops.size,n:tabs.length,ov:document.documentElement.scrollWidth>document.documentElement.clientWidth,clip:tabs.some(x=>{const q=x.getBoundingClientRect();return q.left<0||q.right>innerWidth})}})
  if(w>900){ ok(`${lang} ${w}: top tabs only, 1 row, 7 tabs, no clip/overflow`, r.top&&!r.bottom&&!r.menu&&!r.side&&r.rows===1&&r.n===7&&!r.clip&&!r.ov, JSON.stringify(r)) }
  else ok(`${lang} ${w}: phone/tablet layout unchanged (bottom bar + menu, no top tabs)`, !r.top&&r.bottom&&r.menu&&!r.ov, JSON.stringify(r))
  if(w===1024&&lang==='ar'||w===1366&&lang==='en') await p.screenshot({path:`/tmp/nav-${w}-${lang}.png`})
  await p.close()
}
// 2 estimates (new form: weight input + kg/g toggle + I don't know checkbox)
const p=await b.newPage(); await p.setViewport({width:1366,height:900})
await p.evaluateOnNewDocument(()=>{if(!sessionStorage.getItem('i')){localStorage.clear();sessionStorage.setItem('i','1');localStorage.setItem('baraka-lang','en')}})
await p.goto(PAGE); await sleep(300)
await p.evaluate(()=>document.querySelectorAll('.top-nav button')[1].click()); await sleep(300)
const cases=[['Rice','kg','2',2],['Rice','g','750',0.75],['Rice','kg','1.5',1.5],['Rice','g','1200',1.2],['Eggs','auto','',0.06],['Tomatoes','auto','',0.12],['Potatoes','auto','',0.2],['Chicken','auto','',0.9],['Milk','auto','',0.25],
  ['Milk','liter','1',1],['Milk','ml','500',0.5],['Eggs','pcs','6',0.36],['Simit','pcs','5',0.45],['Rice','pack','2',0.5]]
for (const [nm,u,a,exp] of cases){
  await p.evaluate(()=>document.querySelector('.page-head .primary-button').click()); await sleep(120)
  const ins=await p.$$('.modal input[type=text],.modal input:not([type])'); await ins[0].type(nm)
  if(u==='auto') await p.click('.unknown-check input'); else { await p.select('#f-unit',u); await ins[1].type(a) }
  await sleep(100)
  const pv=await p.evaluate(()=>document.querySelector('.weight-preview')?.innerText||'')
  const m=pv.match(/([\d.]+) kg/); ok(`preview ${nm} ${a||'?'} ${u} = ${exp} kg`, m&&Math.abs(parseFloat(m[1])-exp)<1e-9, pv)
  const conv=['liter','ml','pcs','pack'].includes(u)
  ok(`label ${u}`, u==='auto'?/estimate/.test(pv):conv?/≈/.test(pv):/typed/.test(pv), pv)
  if(u==='auto') ok('auto disables weight input', await p.evaluate(()=>document.querySelector('.weight-row input').disabled))
  await p.evaluate(()=>document.querySelector('.modal .primary-button').click()); await sleep(150)
}
const total=cases.reduce((s,c)=>s+c[3],0)
for(let i=0;i<cases.length;i++){ await p.evaluate(()=>{const b=[...document.querySelectorAll('.food-actions button')].find(x=>/use|used/i.test(x.innerText));b&&b.click()}); await sleep(120) }
const st=await p.evaluate(()=>JSON.parse(localStorage.getItem('baraka2-metrics')))
ok(`saved kg total = ${total.toFixed(3)}`, Math.abs(st.savedKg-total)<0.002, JSON.stringify(st))
// 3 the unit list holds all six units, and its text stays readable in both themes
await p.evaluate(()=>document.querySelector('.page-head .primary-button').click()); await sleep(200)
const lum=c=>{const m=c.match(/[\d.]+/g).map(Number);const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(m[0])+.7152*f(m[1])+.0722*f(m[2])}
const cr=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
const units=await p.evaluate(()=>[...document.querySelectorAll('#f-unit option')].map(o=>o.value))
ok('unit list offers kg, g, litre, ml, pieces and packs', units.join(',')==='kg,g,liter,ml,pcs,pack', units.join(','))
for (const dark of [false,true]) {
  await p.evaluate(d=>document.documentElement.classList.toggle('dark',d),dark); await sleep(500)
  const c=await p.evaluate(()=>{const s=getComputedStyle(document.querySelector('#f-unit'));return [s.backgroundColor,s.color]})
  ok(`${dark?'dark':'light'} unit list contrast ${cr(c[0],c[1]).toFixed(1)}`, cr(c[0],c[1])>=4.5, c.join(' on '))
}
await p.evaluate(()=>document.documentElement.classList.remove('dark'))
// 4 transitions exist
const tr=await p.evaluate(()=>({body:getComputedStyle(document.body).transitionDuration,btn:getComputedStyle(document.querySelector('.primary-button')).transitionDuration,main:getComputedStyle(document.querySelector('main')||document.body).animationName}))
ok('transition on body/buttons', tr.body!=='0s'&&tr.btn!=='0s', JSON.stringify(tr))
// theme change is gradual: sample bg mid-way
await p.keyboard.press('Escape'); await p.evaluate(()=>document.querySelector('.modal button[aria-label]')?.click()); await sleep(300)
const mid=await p.evaluate(async()=>{const bg=()=>getComputedStyle(document.body).backgroundColor;const a=bg();document.querySelector('.icon-button[aria-label*="dark" i], .icon-button[aria-label*="الوضع"]').click();await new Promise(r=>setTimeout(r,120));const m=bg();await new Promise(r=>setTimeout(r,600));return [a,m,bg()]})
ok('theme colour changes gradually (mid value differs from start and end)', mid[1]!==mid[0]&&mid[1]!==mid[2], mid.join(' | '))
console.log('TOTAL',t,'FAIL',f); await b.close()
