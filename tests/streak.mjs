import puppeteer from 'puppeteer-core'
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--disable-gpu'],headless:'new'})
const sleep=ms=>new Promise(r=>setTimeout(r,ms))
let t=0,f=0; const ok=(n,c,x='')=>{t++;if(!c){f++};console.log(c?'PASS':'FAIL',n,x)}
const iso=d=>{const x=new Date();x.setDate(x.getDate()+d);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`}
// [stored streak, lastDay offset, expected shown]
const cases=[[3,0,3],[3,-1,3],[3,-2,0],[3,-30,0],[6,-1,6],[7,-10,7],[0,-5,0],[5,-3,0],[2,1,0]]
for (const lang of ['ar','en']) for (const [s,off,exp] of cases) {
  const p=await b.newPage(); await p.setViewport({width:1366,height:900})
  await p.evaluateOnNewDocument((l,s,d)=>{localStorage.clear();localStorage.setItem('baraka-lang',l);localStorage.setItem('baraka2-streak',String(s));localStorage.setItem('baraka2-lastday',d)},lang,s,iso(off))
  await p.goto(new URL('../index.html', import.meta.url).href); await sleep(300)
  await p.evaluate(()=>document.querySelectorAll('.top-nav button')[5].click()); await sleep(300)
  const shown=await p.evaluate(()=>document.querySelectorAll('.day-track .done').length)
  const stored=await p.evaluate(()=>localStorage.getItem('baraka2-streak'))
  ok(`${lang} streak ${s}, last day ${off}d -> shows ${exp}`,shown===exp&&stored===String(exp),`shown ${shown} stored ${stored}`)
  await p.close()
}
console.log('TOTAL',t,'FAIL',f); await b.close()
