// ai.js - مساعد الوصفات بالذكاء الاصطناعي (Google Gemini).
// كل حاجة المساعد في الملف ده: المفتاح، السؤال اللي بنبعته، والرد اللي بنعرضه.
//
// إزاي بيشتغل بالظبط:
//   1) بناخد اللي في تلاجتك (الاسم + الوزن + باقي كام يوم).
//   2) بنبعتهم لـ Gemini في طلب واحد (fetch) ومعاه وصف شكل الرد (JSON schema).
//   3) Gemini بيرجع JSON: اسم الوصفة، المدة، عدد الأفراد، المكونات، الخطوات.
//   4) بنعرضه. لو مفيش مفتاح، أو حصل خطأ، بنقول للمستخدم بصراحة. مفيش رد وهمي.

const AI_ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/interactions';

// المفتاح: اللي المستخدم كتبه في الموقع الأول، وبعده اللي في config.js
function aiKey() {
  const saved = (localStorage.getItem('baraka-ai-key') || '').trim();
  return saved || (BARAKA_CONFIG.geminiApiKey || '').trim();
}
const aiModel = () => BARAKA_CONFIG.geminiModel || 'gemini-4-hydrogen';

// في مسارين للمساعد:
//  1) سيرفر المشروع (proxyUrl في config): شغال لأي حد يفتح الموقع، والمفتاح بعيد عن المتصفح.
//  2) مفتاح المستخدم نفسه: اللي كان من الأول، ولسه شغال زي ما هو.
const aiProxyUrl = () => (BARAKA_CONFIG.proxyUrl || '').trim();
// لو الموقع مفتوح كملف من جهازك (file://)، المتصفح بيبعت Origin = null، والسيرفر مش بيقبله
// (ده مقصود عشان محدش يستخدم المفتاح). فهنا بنشتغل بمفتاح المستخدم بس.
const aiIsFile = () => location.protocol === 'file:';
const aiUseOwnKey = () => !aiProxyUrl() || aiIsFile() || !!state.ai.useOwnKey;

// شكل الرد اللي بنطلبه من الموديل (JSON schema)
const AI_SCHEMA = {
  type: 'object',
  properties: {
    name: { type: 'string' },
    minutes: { type: 'integer' },
    serves: { type: 'integer' },
    ingredients: { type: 'array', items: { type: 'string' } },
    steps: { type: 'array', items: { type: 'string' } },
    usesFromFridge: { type: 'array', items: { type: 'string' } },
  },
  required: ['name', 'minutes', 'serves', 'ingredients', 'steps'],
};

// اللي في التلاجة بشكل بسيط
function aiFridgeList() {
  return state.foods.map((food) => ({ name: displayName(food), kg: foodKg(food), days: daysLeft(food.expiry) }));
}

// السؤال اللي بنبعته للموديل (بالإنجليزي عشان الموديل يفهمه أحسن،
// وبنقول له يرد بالعربي لو لغة الموقع عربي)
function aiPrompt() {
  const items = aiFridgeList()
    .map((x) => `- ${x.name}: ${x.kg} kg, expires in ${x.days} day(s)`)
    .join('\n');
  return [
    'You are a home cooking assistant inside an Arabic app that fights food waste.',
    'Write ONE recipe that uses as much as possible of the ingredients below.',
    'Do not invent ingredients the user does not have, except basic pantry items (water, salt, pepper, oil, cumin).',
    'Use the ingredients that expire first before the others.',
    `Answer language: ${state.lang === 'ar' ? 'Egyptian colloquial Arabic (not formal)' : 'English'}.`,
    'Ingredients must include real quantities (grams, spoons, pieces).',
    'Return JSON only.',
    '',
    'What is in the fridge:',
    items,
  ].join('\n');
}

// بنجمع النص من رد Gemini. الرد بييجي خطوات (steps)، وإحنا عايزين خطوة "model_output".
function aiReadText(data) {
  const steps = (data && Array.isArray(data.steps)) ? data.steps : [];
  const parts = [];
  steps.forEach((step) => {
    if (step.type !== 'model_output' || !Array.isArray(step.content)) return;
    step.content.forEach((block) => { if (block.type === 'text' && block.text) parts.push(block.text); });
  });
  return parts.join('\n').trim();
}

// طلب واحد لـ Gemini. withFormat = نطلب منه JSON بشكل محدد (أضمن)،
// ولو جوجل رفضت الشكل ده بنبعته تاني من غيره.
async function geminiCall(withFormat, model) {
  const body = { model: model || aiModel(), input: aiPrompt() };
  if (withFormat) body.response_format = { type: 'text', mime_type: 'application/json', schema: AI_SCHEMA };
  const res = await fetch(AI_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': aiKey() },
    body: JSON.stringify(body),
  });
  const raw = await res.json().catch(() => null);
  // الرد ممكن ييجي ملفوف في مصفوفة، فبناخد أول عنصر لو كده
  const data = Array.isArray(raw) ? raw[0] : raw;
  if (!res.ok) {
    const err = new Error((data && data.error && data.error.message) || `HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return aiReadText(data);
}

// الطلب من سيرفر المشروع: بنبعت السؤال وشكل الرد (الـ schema)، والسيرفر هو اللي بيكلم جوجل.
// لازم نبعت الـ schema عشان جوجل ترجع JSON مظبوط بنفس الحقول، وإلا بيرجع نص حر
// والموقع بيرفضه ("رد المساعد ناقص"). نفس الـ schema اللي بنستخدمها في الطلب المباشر.
async function askProxy() {
  const res = await fetch(aiProxyUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: aiPrompt(), schema: AI_SCHEMA }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const code = (data && data.error) || `HTTP ${res.status}`;
    const err = new Error(code);
    err.status = res.status;
    throw err;
  }
  return (data && data.text) || '';
}

// تحويل نص الرد لـ JSON (لو حواليه ```json بنشيلها)
function aiParseJson(text) {
  const clean = String(text).trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  return JSON.parse(clean);
}

// الطلب نفسه
async function askAi() {
  const viaProxy = !aiUseOwnKey();
  if (!viaProxy && !aiKey()) { state.ai.status = 'nokey'; renderApp(); return; }
  if (!state.foods.length) { notify(l('تلاجتك فاضية، ضيف أكل الأول', 'Your fridge is empty, add food first')); return; }
  state.ai = { ...state.ai, status: 'loading', error: '', recipe: null };
  renderApp();
  try {
    let text = null;
    let lastErr = null;
    if (viaProxy) {
      // السيرفر بيجرب الموديلات بنفسه، إحنا بنبعت السؤال ونستنى
      try {
        text = await askProxy();
      } catch (err) {
        lastErr = err;
      }
    } else {
      // بنجرب الموديل الأساسي، ولو جوجل مشغولة (503) أو الاسم قديم (404) بنجرب الموديل الاحتياطي
      const models = [aiModel(), BARAKA_CONFIG.geminiFallbackModel].filter(Boolean);
      for (const model of models) {
        try {
          try {
            text = await geminiCall(true, model);
          } catch (err) {
            // 400 غالبًا معناه إن الطلب نفسه مش عاجب جوجل (زي شكل الرد)، فبنجرب من غير الشكل
            if (err.status === 400) text = await geminiCall(false, model); else throw err;
          }
          break;
        } catch (err) {
          lastErr = err;
          if ([404, 429, 503].indexOf(err.status) === -1) throw err; // مش مشكلة موديل: بنوقف
        }
      }
    }
    if (!text && lastErr) throw lastErr;
    if (!text) throw new Error(l('الرد وصل فاضي. جرّب تاني.', 'The answer came back empty. Try again.'));
    let recipe = null;
    try { recipe = aiParseJson(text); } catch (e) { throw new Error(l('رد المساعد مش مفهوم (مش JSON صح). جرّب تاني.', 'The assistant answer was not valid JSON. Try again.')); }
    recipe = aiCleanRecipe(recipe); // بنتأكد من شكل كل حقل، ولو ناقص بنرفض الرد
    if (!recipe) throw new Error(l('رد المساعد ناقص (محتاج اسم ومقادير وخطوات). جرّب تاني.', 'The assistant answer is incomplete (it needs a name, ingredients and steps). Try again.'));
    state.ai = { ...state.ai, status: 'done', recipe };
  } catch (err) {
    // لو النت قطع أو المتصفح منع الطلب، الخطأ بييجي هنا كمان
    let msg = (err && err.message) ? err.message : String(err);
    // في وضع السيرفر: لو الطلب نفسه فشل من غير رد (مفيش status)، يبقى مفيش اتصال بالسيرفر
    if (!aiUseOwnKey() && err && !err.status) msg = l('مقدرتش أوصل للسيرفر. اتأكد من النت، أو افتح الموقع من اللينك الأونلاين، أو استخدم مفتاحك.', 'Could not reach the server. Check your internet, open the site from the online link, or use your own key.');
    if (err && err.status === 503) msg = l(`موديلات جوجل المجانية مشغولة دلوقتي. جرّب تاني بعد دقيقة. (${msg})`, `Google's free models are busy right now. Try again in a minute. (${msg})`);
    state.ai = { ...state.ai, status: 'error', error: msg };
  }
  renderApp();
}

// ---- الكارت اللي بيظهر في صفحة الوصفات ----
function aiCardHtml() {
  const a = state.ai;
  const key = aiKey();
  const viaProxy = !aiUseOwnKey();
  const hasFood = state.foods.length > 0;
  const keyBox = `
    <div class="ai-key-box">
      <label>${l('مفتاح Gemini بتاعك', 'Your Gemini API key')}
        <input class="ai-key-input" data-input="ai-key" type="password" value="${esc(a.keyDraft || '')}" placeholder="${l('الصق المفتاح هنا', 'Paste the key here')}" autocomplete="off">
      </label>
      <div class="ai-key-actions">
        <button class="primary-button" data-act="ai-save-key">${l('حفظ المفتاح', 'Save key')}</button>
        ${key ? `<button class="link-button" data-act="ai-clear-key">${l('امسح المفتاح', 'Remove key')}</button>` : ''}
      </div>
      <small>${l('المفتاح بيتحفظ في متصفحك بس، ومش بيتبعت لحد غير جوجل. تجيبه من ', 'The key is saved in your browser only and goes nowhere except Google. Get one from ')}<a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">aistudio.google.com/apikey</a>${l(' (مجاني).', ' (free).')}</small>
    </div>`;

  let body = '';
  if (!viaProxy && !key) {
    body = `
      ${aiIsFile() && aiProxyUrl() ? `<div class="ai-note">${icon('info', 16)} ${l('أنت فاتح الموقع كملف من جهازك، فالسيرفر الجاهز مش هيشتغل هنا. افتح اللينك الأونلاين: ', 'You opened the site as a file on your computer, so the ready-made server will not work here. Open the online link: ')}<a href="${esc(BARAKA_CONFIG.demoUrl || '')}" target="_blank" rel="noopener noreferrer">${esc(BARAKA_CONFIG.demoUrl || '')}</a>${l('، أو حط مفتاحك تحت.', ', or paste your own key below.')}</div>` : ''}
      <div class="ai-note">${icon('info', 16)} ${l('المساعد ده بيشتغل بمفتاح Gemini بتاعك. من غير مفتاح مش هيشتغل، وهقولك كده بصراحة بدل ما أطلعلك وصفة وهمية.', 'This assistant runs on your own Gemini key. Without a key it does not work, and it will say so instead of showing a fake recipe.')}</div>
      ${keyBox}`;
  } else {
    const masked = key ? `…${key.slice(-4)}` : '';
    // لو فيه سيرفر للمشروع: بنقول للمستخدم إنه مش محتاج مفتاح، ونسيبه يختار مفتاحه لو عايز
    const keyState = viaProxy
      ? `<span class="ai-key-state">${icon('check', 14)} ${l('شغال من غير مفتاح', 'Runs without a key')} <button class="link-button" data-act="ai-own-key">${l('استخدم مفتاحي', 'Use my key')}</button></span>`
      : `<span class="ai-key-state">${icon('check', 14)} ${l(`المفتاح متسجل (${masked})`, `Key saved (${masked})`)} <button class="link-button" data-act="ai-key-toggle">${l('تغيير', 'Change')}</button></span>`;
    body = `
      <div class="ai-run-row">
        <button class="primary-button" data-act="ai-run" ${hasFood ? '' : 'disabled'}>${icon('sparkles', 18)} ${l('اقترح وصفة من تلاجتي', 'Suggest a recipe from my fridge')}</button>
        ${keyState}
      </div>
      ${a.keyOpen && !viaProxy ? keyBox : ''}
      ${hasFood ? '' : `<p class="muted">${l('ضيف أكل لتلاجتك الأول عشان المساعد يشتغل.', 'Add food to your fridge first so the assistant can work.')}</p>`}
      ${a.status === 'loading' ? `<div class="ai-loading">${icon('sparkles', 18)} ${l('بنسأل Gemini دلوقتي… ممكن ياخد ثواني.', 'Asking Gemini now… it can take a few seconds.')}</div>` : ''}
      ${a.status === 'error' ? `<div class="ai-error">${icon('info', 16)} <div><strong>${l('مقدرتش أجيب وصفة.', "I couldn't get a recipe.")}</strong><p>${esc(a.error)}</p>${aiUseOwnKey() ? `<small>${l('لو الرسالة عن المفتاح، اتأكد إنه صح وإنك فعّلت الـ Gemini API من aistudio.google.com.', 'If the message is about the key, check it is correct and that the Gemini API is enabled in aistudio.google.com.')}</small>` : ''}</div></div>` : ''}
      ${a.status === 'done' && a.recipe ? aiRecipeHtml(a.recipe) : ''}`;
  }

  return card('ai-card', `
    <div class="ai-head">
      <span class="ai-icon">${icon('sparkles', 18)}</span>
      <div><h2>${l('مساعد الوصفات بالذكاء الاصطناعي', 'AI recipe assistant')}</h2>
      <p>${l('بياخد اللي في تلاجتك ويسأل Gemini يطلعلك وصفة حقيقية بيه.', 'It takes what is in your fridge and asks Gemini for a real recipe.')}</p></div>
    </div>
    ${body}`);
}

// عرض الوصفة اللي رجعت من Gemini. أي نص راجع من برّه بيتحط بـ esc() عشان ميتنفذش ككود.
function aiRecipeHtml(recipe) {
  const ing = (recipe.ingredients || []).map((x) => `<li>${esc(recipeDigits(String(x)))}</li>`).join('');
  const steps = (recipe.steps || []).map((s, i) => `<li><b>${n(i + 1)}</b>${esc(recipeDigits(String(s)))}</li>`).join('');
  const used = (recipe.usesFromFridge || []).map((x) => `<span>${esc(x)}</span>`).join('');
  return `
    <div class="ai-recipe">
      <span class="recipe-badge">${icon('sparkles', 14)} ${l('من Gemini', 'From Gemini')}</span>
      <h3>${esc(recipe.name)}</h3>
      <div class="recipe-meta">
        <span>${icon('clock', 16)}${l(`${n(Number(recipe.minutes) || 0)} دقيقة`, `${n(Number(recipe.minutes) || 0)} minutes`)}</span>
        <span>${icon('utensils', 16)}${l(`تكفي ${n(Number(recipe.serves) || 0)}`, `Serves ${n(Number(recipe.serves) || 0)}`)}</span>
      </div>
      ${used ? `<div class="ing-chips"><small>${l('استخدم من تلاجتك:', 'Used from your fridge:')}</small>${used}</div>` : ''}
      <h4 class="rec-h">${l('المكونات', 'Ingredients')}</h4>
      <ul class="ing-list">${ing}</ul>
      <h4 class="rec-h">${l('طريقة التحضير', 'Method')}</h4>
      <ol>${steps}</ol>
      <p class="muted ai-disclaimer">${l('الوصفة دي مولّدة بالذكاء الاصطناعي، فاقراها قبل ما تطبخ وتأكد من الكميات.', 'This recipe is AI-generated, so read it before cooking and check the amounts.')}</p>
      <button class="secondary-button" data-act="ai-run">${l('اعمل وصفة تانية', 'Generate another')}</button>
    </div>`;
}

// ---- الأزرار ----
ACTIONS['ai-run'] = () => { askAi(); };
// نتأكد إن الوصفة شكلها صح: اسم نص، ومقادير وخطوات قوائم فيها نصوص. غير كده بنرجع null.
function aiCleanRecipe(r) {
  if (!r || typeof r !== 'object') return null;
  // الموديل أحيانًا بيرجّع وسوم HTML زي <br> جوه النص. بنشيلها ونحط مكانها مسافة عشان تظهر كنص عادي.
  const clean = (x) => String(x).replace(/&lt;[^&]*?&gt;/gi, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const list = (v) => (Array.isArray(v) ? v.filter((x) => typeof x === 'string' || typeof x === 'number').map(clean).filter(Boolean) : []);
  const name = typeof r.name === 'string' ? clean(r.name) : '';
  const ingredients = list(r.ingredients);
  const steps = list(r.steps);
  if (!name || !ingredients.length || !steps.length) return null;
  return { name, minutes: Number(r.minutes) || 0, serves: Number(r.serves) || 0, ingredients, steps, usesFromFridge: list(r.usesFromFridge) };
}

ACTIONS['ai-own-key'] = () => { state.ai.useOwnKey = !state.ai.useOwnKey; state.ai.status = 'idle'; state.ai.error = ''; renderApp(); };
ACTIONS['ai-key-toggle'] = () => { state.ai.keyOpen = !state.ai.keyOpen; renderApp(); };
ACTIONS['ai-save-key'] = () => {
  const value = (state.ai.keyDraft || '').trim();
  if (!value) return notify(l('اكتب المفتاح الأول', 'Type the key first'));
  localStorage.setItem('baraka-ai-key', value);
  state.ai = { ...state.ai, status: 'idle', error: '', keyDraft: '', keyOpen: false };
  renderApp();
  notify(l('اتحفظ المفتاح في متصفحك', 'Key saved in your browser'));
};
ACTIONS['ai-clear-key'] = () => {
  localStorage.removeItem('baraka-ai-key');
  state.ai = { ...state.ai, status: 'idle', recipe: null, error: '', keyDraft: '' };
  renderApp();
  notify(l('اتمسح المفتاح', 'Key removed'));
};
INPUTS['ai-key'] = (el) => { state.ai.keyDraft = el.value; };
