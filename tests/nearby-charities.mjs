import puppeteer from 'puppeteer-core'
const url=new URL('../index.html', import.meta.url).href
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-gpu'],headless:'new'})
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
let fails=0, total=0
const ok=(n,c,x='')=>{total++; if(!c) fails++; console.log(c?'PASS':'FAIL',n,x)}
const LAT=24.7136, LON=46.6753
const els=[
 {type:'node',id:1,lat:LAT+0.09,lon:LON,tags:{name:'Far Charity',office:'charity',website:'farcharity.org'}},
 {type:'node',id:2,lat:LAT+0.01,lon:LON,tags:{name:'جمعية القريب',office:'charity',website:'https://near.example.sa/ar'}},
 {type:'way',id:3,center:{lat:LAT+0.03,lon:LON},tags:{name:'Food Bank X','name:ar':'بنك الطعام',amenity:'social_facility',social_facility:'food_bank'}},
 {type:'node',id:4,lat:LAT,lon:LON,tags:{office:'ngo'}},
 {type:'node',id:5,lat:LAT+0.01,lon:LON,tags:{name:'جمعية القريب',office:'charity',website:'https://near.example.sa/ar'}},
 {type:'node',id:6,lat:LAT+0.05,lon:LON,tags:{name:'Bad Site',office:'ngo',website:'javascript:alert(1)'}},
]
const expectedOrder=[2,3,6,1].map(String)
const dist=(a,b,c,d)=>{const r=x=>x*Math.PI/180;const h=Math.sin(r(c-a)/2)**2+Math.cos(r(a))*Math.cos(r(c))*Math.sin(r(d-b)/2)**2;return 2*6371*Math.asin(Math.sqrt(h))}
async function scenario(name, lang, mode, w=1366){
  const p=await b.newPage(); await p.setViewport({width:w,height:w>800?900:844}); const errs=[]
  p.on('pageerror',e=>errs.push(String(e))); p.on('console',m=>m.type()==='error'&&!/Failed to load resource/.test(m.text())&&errs.push(m.text()))
  await p.evaluateOnNewDocument((l,mode,els)=>{
    if(!sessionStorage.getItem('i')){localStorage.removeItem('baraka2-donated');sessionStorage.setItem('i','1')}; localStorage.setItem('baraka-lang',l); window.__calls=[]
    if(mode==='unsupported'){ Object.defineProperty(navigator,'geolocation',{value:undefined}) }
    else Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:(ok,err)=>setTimeout(()=>mode==='denied'?err({code:1}):ok({coords:{latitude:24.7136,longitude:46.6753}}),50)}})
    window.fetch=async(u,o)=>{ window.__calls.push(u+' '+(o&&o.body||''))
      if(mode==='offline') throw new TypeError('offline')
      if(mode==='slow'&&window.__calls.length===1) return new Promise(()=>{}) // the first server never answers
      if(mode==='mirror'&&window.__calls.length<3) return {ok:false,status:502,json:async()=>({})}
      const small=/around:10000,/.test(o.body)
      const data= mode==='empty'?{elements:[]}:{elements:els}
      return {ok:true,status:200,json:async()=>data} }
  },lang,mode,els)
  await p.goto(url); await sleep(500)
  const nav=async i=>{ if(w>800) await p.evaluate(i=>document.querySelectorAll('.top-nav button')[i].click(),i); else { await p.evaluate(()=>document.querySelector('.menu-button').click()); await sleep(250); await p.evaluate(i=>document.querySelectorAll('.side-nav button')[i].click(),i) } await sleep(400) }
  await nav(3)
  const tag=`${name}-${lang}-${w}`
  const T=()=>p.evaluate(()=>document.body.innerText)
  ok(tag+' no auto-location before click',(await p.evaluate(()=>window.__calls.length))===0)
  await p.evaluate(()=>document.querySelector('.near-card button').click()); await sleep(900)
  const st=await p.evaluate(()=>({grids:[...document.querySelectorAll('.charity-grid')].map(g=>g.querySelectorAll('.charity-card').length),pick:!!document.querySelector('.country-pick'),cards:[...document.querySelectorAll('.charity-card')].map(c=>({h:c.querySelector('h3').innerText,p:c.querySelector('p').innerText,href:c.querySelector('a').href})),msg:document.querySelector('.near-msg')?.innerText,calls:window.__calls.length,ls:JSON.stringify(localStorage)+JSON.stringify(sessionStorage),ov:document.documentElement.scrollWidth>document.documentElement.clientWidth}))
  ok(tag+' no overflow',!st.ov); ok(tag+' no console errors',errs.length===0,errs.join(';'))
  ok(tag+' location not stored', !st.ls.includes('24.71')&&!st.ls.includes('46.67'))
  if(mode==='ok'||mode==='mirror'||mode==='slow'){
    ok(tag+' 4 nearby places (dedupe + nameless dropped) + Saudi list of 3 (Riyadh coords)',JSON.stringify(st.grids)==='[4,3]',JSON.stringify(st.grids)); st.cards=st.cards.slice(0,4)
    const exp=[2,3,6,1].map(i=>els.find(e=>e.id===i)); const d=exp.map(e=>dist(LAT,LON,e.lat??e.center.lat,e.lon??e.center.lon)).map(x=>Math.round(x*10)/10)
    const shown=st.cards.map(c=>parseFloat(c.p.replace(/[٠-٩]/g,x=>'٠١٢٣٤٥٦٧٨٩'.indexOf(x)).replace('٫','.')))
    ok(tag+' sorted nearest first & distances match haversine',JSON.stringify(shown)===JSON.stringify(d),JSON.stringify(shown)+' vs '+JSON.stringify(d))
    ok(tag+' website link normalized',st.cards.some(c=>c.href==='https://farcharity.org/'))
    ok(tag+' unsafe link replaced by OSM link',st.cards.find(c=>c.h==='Bad Site').href.startsWith('https://www.openstreetmap.org/node/6'))
    if(mode==='mirror') ok(tag+' asked all servers at once and used the one that answered',st.calls===3,String(st.calls))
    if(mode==='slow') ok(tag+' result shown without waiting for the dead server (parallel)',st.grids[0]===4,String(st.grids))
    // badge
    await nav(5); let bt=await T(); ok(tag+' badge locked before click',/Not yet|لسه شوية/.test(await p.evaluate(()=>[...document.querySelectorAll('.badge-card')][3].innerText)))
    await nav(3); await p.evaluate(()=>document.querySelector('.near-card button').click()); await sleep(700)
    await p.evaluate(()=>{document.querySelectorAll('.charity-card a').forEach(a=>a.addEventListener('click',e=>e.preventDefault()));document.querySelector('.charity-card a').click()}); await sleep(200)
    await nav(5); const earned=await p.evaluate(()=>[...document.querySelectorAll('.badge-card')][3].className)
    ok(tag+' badge earned after opening charity link',/earned/.test(earned))
    await p.reload(); await sleep(400); await nav(5)
    ok(tag+' badge persists after reload',/earned/.test(await p.evaluate(()=>[...document.querySelectorAll('.badge-card')][3].className)))
    await nav(3); await sleep(500); await p.evaluate(()=>document.querySelector('.near-card button').click()); await sleep(600)
    await p.screenshot({path:`/tmp/near-${tag}-ok.png`})
  } else {
    ok(tag+' message shown',!!st.msg,st.msg)
    if(mode==='empty') { const radii=[...new Set((await p.evaluate(()=>window.__calls)).map(c=>/around(?:%3A|:)(\d+)/i.exec(c)?.[1]))].sort()
      ok(tag+' searched 10, then 30, then 50 km',JSON.stringify(radii)==='["10000","30000","50000"]',JSON.stringify(radii))
      ok(tag+' every radius asked all 3 servers at once',st.calls===9,String(st.calls)) }
    if(mode==='offline'||mode==='empty') ok(tag+' only Saudi list shown (country known from coords)',st.cards.length===3&&st.cards[0].href.includes('etaam.org.sa')&&!st.cards.some(c=>c.href.includes('efb.eg')))
    if(mode==='denied'||mode==='unsupported') ok(tag+' default Egypt list + country buttons offered',st.cards.length===4&&st.cards[0].href.includes('efb.eg')&&st.pick,String(st.cards.length))
    await p.screenshot({path:`/tmp/near-${tag}-${mode}.png`})
    if(mode!=='unsupported') ok(tag+' badge NOT earned without click',!/earned/.test(await (async()=>{await nav(5);return p.evaluate(()=>[...document.querySelectorAll('.badge-card')][3].className)})()))
  }
  await p.close()
}
for (const lang of ['ar','en']) { for (const m of ['ok','mirror','slow','empty','denied','offline','unsupported']) await scenario(m,lang,m) }
await scenario('ok','ar','ok',390); await scenario('denied','en','denied',390)
console.log(`TOTAL ${total} FAIL ${fails}`)
await b.close()
