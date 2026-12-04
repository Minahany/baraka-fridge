import puppeteer from 'puppeteer-core'
import fs from 'fs'
const S=new URL('../js/data/', import.meta.url).pathname
const ing=fs.readFileSync(S+'ingredients.js','utf8'), rec=fs.readFileSync(S+'recipes.js','utf8')
const dict={}; for(const m of ing.matchAll(/^  (\w+): \{ ar: '([^']+)', en: '([^']+)', cat: '(\w+)', alias: \[([^\]]*)\]/gm)) dict[m[1]]={ar:m[2],cat:m[4],alias:[...m[5].matchAll(/'([^']+)'/g)].map(x=>x[1])}
const norm=s=>s.toLowerCase().replace(/[\u064B-\u065F\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').trim()
const keysFor=name=>{const n=norm(name); if(n.length<2) return []; const toks=n.split(/[\s,،.+\/-]+/).filter(Boolean).map(t=>t.startsWith('ال')&&t.length>3?t.slice(2):t); return Object.entries(dict).filter(([,v])=>v.alias.some(a=>{const x=norm(a); if(x.includes(' ')) return n.includes(x); return toks.some(t=>t===x||(x.length>=3&&t.startsWith(x))||(t.length>=3&&x.startsWith(t)&&t.length>=x.length-2))})).map(([k])=>k)}
const arr=JSON.parse(rec.slice(rec.indexOf('const recipes = [')+15, rec.indexOf('// Flexible recipes')).trim())
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-gpu'],headless:'new'})
const sleep=ms=>new Promise(r=>setTimeout(r,ms)); let seed=777; const rnd=()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296}
const names=Object.values(dict).map(d=>d.ar); let pass=0,fail=[]
for(let t=0;t<25;t++){
  const k=1+Math.floor(rnd()*4); const picks=[...new Set(Array.from({length:k},()=>names[Math.floor(rnd()*names.length)]))]
  const keys=new Set(picks.flatMap(keysFor))
  const sc=arr.map((r,i)=>{const hit=r.keys.filter(x=>keys.has(x)).length;return{i,hit,ratio:hit/r.keys.length}}).filter(x=>x.hit>0).sort((a,c)=>c.hit-a.hit||c.ratio-a.ratio)
  const expected= sc.length? arr[sc[0].i].ar : null
  const p=await b.newPage(); await p.setViewport({width:1366,height:900})
  await p.evaluateOnNewDocument(()=>{ if(!sessionStorage.getItem('i')){localStorage.clear();sessionStorage.setItem('i','1');localStorage.setItem('baraka-lang','ar')} })
  await p.goto(new URL('../index.html', import.meta.url).href); await sleep(300)
  await p.evaluate(()=>document.querySelectorAll('.top-nav button')[1].click()); await sleep(150)
  for(const nm of picks){ await p.evaluate(()=>document.querySelector('.page-head .primary-button').click()); await sleep(80); const ins=await p.$$('.modal input'); await ins[0].type(nm); await ins[1].type('1'); await p.evaluate(()=>document.querySelector('.modal .primary-button').click()); await sleep(80) }
  await p.evaluate(()=>document.querySelectorAll('.top-nav button')[2].click()); await sleep(200)
  const got=await p.evaluate(()=>document.querySelector('.recipe-body h2')?.innerText)
  const isFb=await p.evaluate(()=>/مرنة/.test(document.querySelector('.recipe-badge')?.innerText||''))
  const good= expected? got===expected && !isFb : isFb
  if(good) pass++; else fail.push(`${picks.join('+')}: got ${got} exp ${expected}`)
  await p.close() }
console.log('match pass',pass,'fail',fail.length); console.log(fail.join('\n')); await b.close()
