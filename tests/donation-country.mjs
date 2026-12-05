import puppeteer from 'puppeteer-core'
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-gpu'],headless:'new'})
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
let t=0,f=0; const ok=(n,c,x='')=>{t++;if(!c)f++;console.log(c?'PASS':'FAIL',n,x)}
const cities=[['Cairo',30.0444,31.2357,'EG'],['Alexandria',31.2001,29.9187,'EG'],['Aswan',24.0889,32.8998,'EG'],['Sharm',27.9158,34.33,'EG'],['Hurghada',27.2579,33.8116,'EG'],['Siwa',29.2032,25.5195,'EG'],['Arish',31.1316,33.7984,'EG'],['Luxor',25.6872,32.6396,'EG'],['Marsa Matruh',31.3543,27.2373,'EG'],
['Riyadh',24.7136,46.6753,'SA'],['Jeddah',21.5433,39.1728,'SA'],['Dammam',26.4207,50.0888,'SA'],['Mecca',21.3891,39.8579,'SA'],['Medina',24.5247,39.5692,'SA'],['Tabuk',28.3835,36.5662,'SA'],['Abha',18.2164,42.5053,'SA'],['Jizan',16.8892,42.5511,'SA'],['Buraydah',26.326,43.975,'SA'],['Hail',27.5114,41.72,'SA'],['Yanbu',24.0895,38.0618,'SA'],['Jubail',27.0046,49.646,'SA'],['Khafji',28.4394,48.4913,'SA'],['Najran',17.4917,44.1322,'SA'],['Al Khobar',26.2172,50.1971,'SA'],
['Amman',31.9454,35.9284,'other'],['Aqaba',29.5321,35.0063,'other'],['Eilat',29.5577,34.9519,'other'],['Tel Aviv',32.0853,34.7818,'other'],['Kuwait City',29.3759,47.9774,'other'],['Doha',25.2854,51.531,'other'],['Dubai',25.2048,55.2708,'other'],['Manama',26.2285,50.586,'other'],['Khartoum',15.5007,32.5599,'other'],['Tripoli',32.8872,13.1913,'other'],['Baghdad',33.3152,44.3661,'other'],['Sanaa',15.3694,44.191,'other'],['Muscat',23.588,58.3829,'other'],['London',51.5074,-0.1278,'other'],['Gaza',31.5,34.47,'other']]
const exp={EG:'etaam',SA:'x'}
for (const [lang] of [['ar'],['en']]) for (const [name,lat,lon,c] of cities) {
  const p=await b.newPage(); await p.setViewport({width:1366,height:900})
  await p.evaluateOnNewDocument((l,lat,lon)=>{localStorage.setItem('baraka-lang',l);Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:(o)=>setTimeout(()=>o({coords:{latitude:lat,longitude:lon}}),10)}});window.fetch=async()=>({ok:true,status:200,json:async()=>({elements:[]})})},lang,lat,lon)
  await p.goto(new URL('../index.html', import.meta.url).href); await sleep(250)
  await p.evaluate(()=>document.querySelectorAll('.top-nav button')[3].click()); await sleep(250)
  await p.evaluate(()=>document.querySelector('.near-card button').click()); await sleep(500)
  const r=await p.evaluate(()=>({hrefs:[...document.querySelectorAll('.charity-card a')].map(a=>a.href),warn:[...document.querySelectorAll('.near-msg.warn')].map(x=>x.innerText).join('|')}))
  const eg=r.hrefs.some(h=>h.includes('efb.eg')), sa=r.hrefs.some(h=>h.includes('etaam.org.sa'))
  const good= c==='EG'?(eg&&!sa&&r.hrefs.length===4): c==='SA'?(sa&&!eg&&r.hrefs.length===3):(!eg&&!sa&&r.hrefs.length===0&&/مش في مصر|not in Egypt/.test(r.warn))
  ok(`${lang} ${name} -> ${c}`,good,JSON.stringify(r.hrefs.length))
  await p.close()
}
// denied -> manual pick
for (const lang of ['ar','en']) { const p=await b.newPage(); await p.setViewport({width:390,height:900})
  await p.evaluateOnNewDocument(l=>{localStorage.setItem('baraka-lang',l);Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:(o,e)=>setTimeout(()=>e({code:1}),10)}})},lang)
  await p.goto(new URL('../index.html', import.meta.url).href); await sleep(250)
  await p.evaluate(()=>document.querySelector('.menu-button').click()); await sleep(250); await p.evaluate(()=>document.querySelectorAll('.side-nav button')[3].click()); await sleep(300)
  ok(lang+' before click: Egypt list shown by default', (await p.evaluate(()=>document.querySelectorAll('.charity-card').length))===4)
  await p.evaluate(()=>document.querySelector('.near-card button').click()); await sleep(400)
  ok(lang+' denied: Egypt list kept, picker shown', (await p.evaluate(()=>[document.querySelectorAll('.charity-card').length,document.querySelectorAll('.country-pick button').length]))+''==='4,2')
  await p.screenshot({path:`/tmp/phone-denied-${lang}.png`})
  await p.evaluate(()=>document.querySelectorAll('.country-pick button')[1].click()); await sleep(300)
  const h=await p.evaluate(()=>[...document.querySelectorAll('.charity-card a')].map(a=>a.href))
  ok(lang+' pick Saudi -> Saudi list only', h.length===3&&h[0].includes('etaam'))
  ok(lang+' no overflow', !(await p.evaluate(()=>document.documentElement.scrollWidth>document.documentElement.clientWidth)))
  await p.close() }
console.log('TOTAL',t,'FAIL',f); await b.close()
