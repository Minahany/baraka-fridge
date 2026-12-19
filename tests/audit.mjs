import puppeteer from 'puppeteer-core'
const url=new URL('../index.html', import.meta.url).href
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-gpu'],headless:'new'})
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
let pass=0,fail=0; const fails=[]
const ok=(n,c,x='')=>{ if(c) pass++; else {fail++; fails.push(n+' '+x)} }
let seed=12345; const rnd=()=>{seed=(seed*1664525+1013904223)%4294967296; return seed/4294967296}
const ri=(a,b)=>a+Math.floor(rnd()*(b-a+1))
const iso=(d)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
const addDays=(n)=>{const d=new Date(); d.setHours(12,0,0,0); d.setDate(d.getDate()+n); return iso(d)}
async function fresh(lang,init={}){
  const p=await b.newPage(); await p.setViewport({width:1366,height:900})
  await p.evaluateOnNewDocument((lang,init)=>{ if(!sessionStorage.getItem('i')){ localStorage.clear(); sessionStorage.setItem('i','1'); localStorage.setItem('baraka-lang',lang); for(const [k,v] of Object.entries(init)) localStorage.setItem(k,JSON.stringify(v)) } },lang,init)
  await p.goto(url); await sleep(400); return p }
const nav=async(p,i)=>{ await p.evaluate(i=>document.querySelectorAll('.top-nav button')[i].click(),i); await sleep(250) }
// ---- A: expiry days / status labels (independent expectation)
const offsets=[-400,-30,-2,-1,0,1,2,3,4,5,6,7,10,11,12,30,100,365,...Array.from({length:30},()=>ri(-60,400))]
const foods=offsets.map((o,i)=>({id:i+1,name:'x'+i,quantity:'',qty:[1,'kg'],expiry:addDays(o),addedAt:addDays(-1)}))
for (const lang of ['en','ar']) {
  const p=await fresh(lang,{'baraka2-foods':foods}); await nav(p,1)
  const rows=await p.evaluate(()=>[...document.querySelectorAll('.food-card')].map(c=>({name:c.querySelector('h3').innerText,pill:c.querySelector('.status-pill').innerText.trim(),cls:c.className})))
  const dig=s=>s.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d))
  for (const f of foods){ const o=offsets[f.id-1]; const r=rows.find(x=>x.name===f.name); if(!r){ok('A row '+f.name,false);continue}
    let exp, col
    if(o<0){exp= lang==='en'?'Expired':'انتهت الصلاحية';col='red'} else if(o===0){exp=lang==='en'?'Spoils today':'هيبوظ النهارده';col='red'} else if(o===1){exp=lang==='en'?'Spoils tomorrow':'هيبوظ بكرة';col='red'}
    else { col=o<=3?'yellow':'green'
      if(lang==='en') exp=`${o} ${o===1?'day':'days'} left`
      else exp= 'فاضل '+(o===2?'يومين':(o>=3&&o<=10?`${o} أيام`:`${o} يوم`)) }
    const got= lang==='ar'? dig(r.pill): r.pill
    ok(`A ${lang} offset ${o}`, got===exp && r.cls.includes('status-'+col), `got "${got}" ${r.cls.match(/status-\w+/)} exp "${exp}" ${col}`) }
  // sort order: expiry ascending
  const order=rows.map(r=>r.name); const expOrder=[...foods].sort((a,c)=>a.expiry.localeCompare(c.expiry)).map(f=>f.name)
  ok(`A ${lang} sort`, JSON.stringify(order)===JSON.stringify(expOrder))
  // counts: All, urgent (<=3), good (>3)
  const cnt=await p.evaluate(()=>document.querySelector('.filters button.active b').innerText)
  ok(`A ${lang} all count`, dig(cnt.replace(/,|٬/g,''))===String(foods.length), cnt)
  for (const [idx,pred] of [[1,o=>o<=3],[2,o=>o>3]]) { await p.evaluate(i=>document.querySelectorAll('.filters button')[i].click(),idx); await sleep(150)
    const c=await p.evaluate(()=>document.querySelectorAll('.food-card').length); ok(`A ${lang} filter ${idx}`, c===offsets.filter(pred).length, `${c} vs ${offsets.filter(pred).length}`) }
  // home urgent count (<=3) and tomorrow alert
  await nav(p,0); const home=await p.evaluate(()=>document.querySelector('.urgent-strip strong')?.innerText||'')
  const nUrg=offsets.filter(o=>o<=3).length; ok(`A ${lang} home urgent count`, dig(home).includes(String(nUrg)), home+' exp '+nUrg)
  await p.close()
}
// ---- B: impact via UI with random items
for (const lang of ['en','ar']) {
  const p=await fresh(lang)
  const unitsList=['kg','g','auto']; const unitW={kg:1,g:.001,auto:.25}
  const unitLabel={en:{kg:'kg',g:'g',liter:'L',pcs:'pcs',pack:'packs'},ar:{kg:'كجم',g:'جم',liter:'لتر',pcs:'حبات',pack:'علب/عبوات'}}
  let sKg=0,wKg=0,money=0,cons=0,was=0,added=0; const items=[]
  await nav(p,1)
  for (let i=0;i<24;i++){
    const u=unitsList[ri(0,2)]; const amt=u==='auto'?1:(u==='g')?ri(50,900): (rnd()<.5?ri(1,9):ri(1,40)/4); const price=rnd()<.7? ri(5,300)/ (rnd()<.5?1:4):null
    await p.evaluate(()=>document.querySelector('.page-head .primary-button').click()); await sleep(120)
    const ins=await p.$$('.modal input[type=text],.modal input:not([type])'); await ins[0].type('Rice'+i)
    if(u==='auto') await p.click('.unknown-check input'); else if(u==='g') await p.click('.unit-toggle button[data-u=g]')
    let amtStr=String(amt); if(lang==='ar') amtStr=amtStr.replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]).replace('.','٫')
    if(u!=='auto') await ins[1].type(amtStr); if(price!==null) await ins[2].type(String(price))
    await p.evaluate(()=>document.querySelector('.modal .primary-button').click()); await sleep(120)
    items.push({i,u,amt,price}); added++
  }
  // resolve randomly
  const checkpoints=[]
  for (const it of items){ const res= rnd()<.65?'consumed':'wasted'
    const kg=Math.round(it.amt*unitW[it.u]*1000)/1000
    const clicked=await p.evaluate((name,res)=>{ const c=[...document.querySelectorAll('.food-card')].find(c=>c.querySelector('h3').innerText===name); if(!c) return false; c.querySelector(res==='consumed'?'.consume':'.waste').click(); return true },'Rice'+it.i,res)
    ok(`B ${lang} click ${it.i}`,clicked); await sleep(100)
    if(res==='consumed'){sKg+=kg; money+=(it.price||0); cons++} else {wKg+=kg; was++}
  }
  await nav(p,4); await sleep(300)
  // the impact page now opens on the measurement dashboard: switch to the summary tab for these checks
  await p.evaluate(()=>{const t=[...document.querySelectorAll('.measure-tabs button')].find(b=>b.dataset.v==='summary'); if(t) t.click()}); await sleep(250)
  const cards=await p.evaluate(()=>[...document.querySelectorAll('.impact-card')].map(c=>({v:c.querySelector('strong').innerText,p:c.querySelector('p').innerText})))
  const num=s=>Number(s.replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٬,]/g,'').replace('٫','.').match(/-?[\d.]+/)[0])
  ok(`B ${lang} saved kg`, Math.abs(num(cards[0].v)-sKg)<0.006+(sKg>=10?0.05:0), `${cards[0].v} exp ${sKg}`)
  ok(`B ${lang} meals`, num(cards[0].p)===Math.round(sKg/0.5) || Math.abs(num(cards[0].p)-Math.round(sKg/.5))<=0, `${cards[0].p} exp ${Math.round(sKg/.5)}`)
  ok(`B ${lang} money`, Math.abs(num(cards[1].v)-money)<0.006, `${cards[1].v} exp ${money}`)
  ok(`B ${lang} wasted kg`, Math.abs(num(cards[2].v)-wKg)<0.006+(wKg>=10?0.05:0), `${cards[2].v} exp ${wKg}`)
  // comparison bar width
  const w=await p.evaluate(()=>document.querySelector('.compare-row:not(.global) i').style.width)
  ok(`B ${lang} compare width`, Math.abs(parseFloat(w)-Math.max(2,Math.min(100,wKg/79*100)))<0.05, `${w} exp ${Math.max(2,Math.min(100,wKg/79*100))}`)
  // chart: all entries this week -> last group
  const heights=await p.evaluate(()=>[...document.querySelectorAll('.bar-group')].map(g=>[...g.querySelectorAll('.bars i')].map(i=>parseFloat(i.style.height))))
  const peak=Math.max(sKg,wKg,.1); const eh=[Math.max(2,sKg/peak*78),Math.max(2,wKg/peak*78)]
  ok(`B ${lang} chart last week`, Math.abs(heights[3][0]-eh[0])<.2&&Math.abs(heights[3][1]-eh[1])<.2, JSON.stringify(heights[3])+' exp '+eh)
  ok(`B ${lang} chart older weeks min`, heights.slice(0,3).every(g=>g[0]===2&&g[1]===2))
  // badges
  await nav(p,5); const earned=await p.evaluate(()=>[...document.querySelectorAll('.badge-card')].map(c=>c.classList.contains('earned')))
  ok(`B ${lang} badges`, earned[0]===(added>0)&&earned[1]===(sKg>=5)&&earned[2]===false&&earned[3]===false, JSON.stringify(earned)+' sKg '+sKg)
  // streak: wasted reset; first press ok, second same day blocked
  const streak=await p.evaluate(()=>localStorage.getItem('baraka2-streak')); ok(`B ${lang} streak reset by waste`, streak==='0', streak)
  await p.evaluate(()=>document.querySelector('.challenge-hero .primary-button').click()); await sleep(150)
  const d1=await p.evaluate(()=>[document.querySelector('.challenge-medal strong').innerText, document.querySelector('.challenge-hero .primary-button').disabled])
  // After "Threw it" today the check-in button is blocked (nothing thrown today is not true)
  ok(`B ${lang} check-in blocked after waste today`, num(d1[0])===0 && d1[1]===true, d1.join())
  await p.close()
}
// ---- C: weekly bins with seeded log timestamps
{ const p0=await fresh('en'); await p0.close()
  const now=Date.now(), wk=7*86400000; const log=[]; const exp=[[0,0],[0,0],[0,0],[0,0]]
  for(let i=0;i<60;i++){ const age=rnd()*4.6*wk; const kind=rnd()<.6?'saved':'wasted'; const kg=ri(1,40)/20; log.push({ts:now-age,kind,kg}) }
  const p=await fresh('en',{'baraka2-log':log,'baraka2-metrics':{savedKg:0,wastedKg:0,savedMoney:0,consumed:1,wasted:0,added:1}})
  await nav(p,4); await sleep(300)
  await p.evaluate(()=>{const t=[...document.querySelectorAll('.measure-tabs button')].find(b=>b.dataset.v==='summary'); if(t) t.click()}); await sleep(250)
  const now2=Date.now()
  // expected: weeks index 0..3 = 3..0 weeks ago (end = now - ago*wk); window (end-wk,end]
  const ex=[3,2,1,0].map(ago=>{const end=now2-ago*wk; let s=0,w=0; for(const x of log){ if(x.ts<=end&&x.ts>end-wk){ x.kind==='saved'?s+=x.kg:w+=x.kg } } return [s,w]})
  const peak=Math.max(...ex.flat(),.1)
  const hs=await p.evaluate(()=>[...document.querySelectorAll('.bar-group')].map(g=>[...g.querySelectorAll('.bars i')].map(i=>parseFloat(i.style.height))))
  ex.forEach((e,i)=>ok(`C week ${i+1}`, Math.abs(hs[i][0]-Math.max(2,e[0]/peak*78))<.5&&Math.abs(hs[i][1]-Math.max(2,e[1]/peak*78))<.5, `${hs[i]} exp ${Math.max(2,e[0]/peak*78)},${Math.max(2,e[1]/peak*78)}`))
  await p.close() }
// ---- D: form validation
{ const p=await fresh('en'); await nav(p,1)
  const tryAdd=async(amt,price)=>{ await p.evaluate(()=>document.querySelector('.page-head .primary-button').click()); await sleep(100); const ins=await p.$$('.modal input[type=text],.modal input:not([type])'); await ins[0].type('Rice'); await ins[1].type(amt); if(price) await ins[2].type(price); await p.evaluate(()=>document.querySelector('.modal .primary-button').click()); await sleep(150); const open=await p.evaluate(()=>!!document.querySelector('.modal')); const n=await p.evaluate(()=>document.querySelectorAll('.food-card').length); if(open) await p.evaluate(()=>document.querySelector('.modal-head button').click()); await sleep(100); return n }
  let n0=await tryAdd('0'); ok('D zero amount rejected', n0===0, n0)
  n0=await tryAdd('abc'); ok('D text amount rejected', n0===0)
  n0=await tryAdd('-3'); ok('D negative rejected', n0===0)
  n0=await tryAdd('2','x'); ok('D bad price rejected', n0===0)
  n0=await tryAdd('1,5'); ok('D comma decimal accepted', n0===1, n0)
  const q=await p.evaluate(()=>document.querySelector('.food-info p').innerText); ok('D comma value shown 1.5', q.includes('1.5'), q)
  await p.close() }
console.log(`PASS ${pass} FAIL ${fail}`); console.log(fails.slice(0,40).join('\n'))
await b.close()
