// aiCleanRecipe لازم تشيل وسوم HTML (زي <br> أو &lt;br&gt;) من خطوات الوصفة وتحط مكانها مسافة.
import fs from 'node:fs'
import vm from 'node:vm'
const src = fs.readFileSync(new URL('../js/ai.js', import.meta.url), 'utf8')
const start = src.indexOf('function aiCleanRecipe')
const end = src.indexOf("ACTIONS['ai-own-key']")
const fn = vm.runInNewContext(src.slice(start, end) + '; aiCleanRecipe')
let t = 0, f = 0
const ok = (n, c) => { t++; if (!c) f++; console.log(c ? 'PASS' : 'FAIL', n) }
const r = fn({ name: 'شكشوكة<br>', ingredients: ['بيض', '2 طماطم'], steps: ['سخّن الزيت<br>حط الطماطم', 'قلّب<br/>لحد ما تستوي', 'سيب<br />ع النار &lt;br&gt; دقيقتين', 'ملح <b>خفيف</b>'] })
ok('returns recipe', !!r)
ok('no < or > left', r && !/[<>]/.test(JSON.stringify(r)))
ok('no literal &lt;br&gt;', r && !JSON.stringify(r).includes('&lt;'))
ok('br becomes a space', r && r.steps[0] === 'سخّن الزيت حط الطماطم')
ok('self-closing br', r && r.steps[1] === 'قلّب لحد ما تستوي')
ok('escaped br', r && r.steps[2] === 'سيب ع النار دقيقتين')
ok('bold tag stripped', r && r.steps[3] === 'ملح خفيف')
ok('name cleaned', r && r.name === 'شكشوكة')
ok('still rejects empty steps', fn({ name: 'x', ingredients: ['a'], steps: ['<br>'] }) === null)
console.log('TOTAL', t, 'FAIL', f)
process.exit(f ? 1 : 0)
