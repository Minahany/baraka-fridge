// proxy/worker.js - السيرفر الصغير اللي بيخبي مفتاح Gemini.
//
// الفكرة: المتصفح بيبعت الطلب هنا (من غير أي مفتاح)، والسيرفر هو اللي بيضيف المفتاح
// ويكلم جوجل ويرجع الرد. المفتاح عمره ما بيوصل للمتصفح.
//
// بيتشغل على Cloudflare Workers (خطة مجانية: 100,000 طلب في اليوم).
// المفتاح بيتحفظ كـ Secret في Cloudflare باسم GEMINI_KEY، مش في الملف ده.
//
// إعدادات لازم تتظبط قبل النشر (في Cloudflare > Settings > Variables):
//   GEMINI_KEY        = مفتاح Gemini (Secret، مش متغير عادي)
//   ALLOWED_ORIGINS   = عنوان الموقع بتاعك، مثال: https://mina.github.io
//                       (أكتر من واحد بينهم فاصلة، ولو عايز تجرب من جهازك ضيف: null)
//
// الاختبار المحلي من غير Cloudflare: node tests/proxy-worker.mjs

const UPSTREAM = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const MODELS = ['gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']; // الأساسي، وبعده الاحتياطي (٢١ ديسمبر: ٣.٥ بيرد، ٣.١ بيقول high demand)

const LIMITS = {
  perIpPerHour: 20,   // أقصى عدد طلبات من نفس الزائر في الساعة
  perDayTotal: 300,   // أقصى عدد طلبات لكل الزوار في اليوم
  maxPromptChars: 4000,
};

// عدادات في الذاكرة (بسيطة ومجانية). بتتصفر لما Cloudflare تشغل نسخة جديدة،
// فده حد تقريبي مش دقيق 100%. كفاية إنه يمنع حد يحرق الحصة.
const ipHits = new Map(); // ip -> { count, resetAt }
let dayCounter = { day: '', count: 0 };

const todayKey = () => new Date().toISOString().slice(0, 10);

function rateLimited(ip) {
  const now = Date.now();
  const day = todayKey();
  if (dayCounter.day !== day) dayCounter = { day, count: 0 };
  if (dayCounter.count >= LIMITS.perDayTotal) return 'day';

  const entry = ipHits.get(ip);
  if (!entry || entry.resetAt <= now) {
    ipHits.set(ip, { count: 1, resetAt: now + 3600 * 1000 });
  } else {
    if (entry.count >= LIMITS.perIpPerHour) return 'ip';
    entry.count += 1;
  }
  if (ipHits.size > 5000) ipHits.clear(); // حماية بسيطة للذاكرة
  dayCounter.count += 1;
  return null;
}

function corsHeaders(origin, allowed) {
  const ok = allowed.includes(origin);
  return {
    'Access-Control-Allow-Origin': ok ? origin : allowed[0] || 'null',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'content-type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

const json = (obj, status, headers) => new Response(JSON.stringify(obj), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers },
});

// بنجمع النص من رد جوجل (نفس الشكل اللي في js/ai.js)
function readText(data) {
  const steps = (data && Array.isArray(data.steps)) ? data.steps : [];
  const parts = [];
  for (const step of steps) {
    if (step.type !== 'model_output' || !Array.isArray(step.content)) continue;
    for (const block of step.content) if (block.type === 'text' && block.text) parts.push(block.text);
  }
  return parts.join('\n').trim();
}

// الموقع بيبعت الـ schema مع السؤال: بنطلب من جوجل JSON بنفس الشكل (أضمن من الاعتماد
// على الموديل يلتزم بجملة "Return JSON only" لوحدها). لو جوجل رفضت الشكل (400) بنعيد
// نفس الطلب من غيره، زي ما الموقع بيعمل في الطلب المباشر بالظبط.
// input: نص عادي (الوصفات) أو مصفوفة فيها نص وصورة (قراءة الصور) — جوجل بتاخد الشكلين.
async function callGemini(key, model, input, schema) {
  const body = { model, input };
  if (schema) body.response_format = { type: 'text', mime_type: 'application/json', schema };
  let res = await fetch(UPSTREAM, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify(body),
  });
  if (res.status === 400 && schema) {
    delete body.response_format;
    res = await fetch(UPSTREAM, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(body),
    });
  }
  return res;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
    const cors = corsHeaders(origin, allowed);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405, cors);
    if (!allowed.length) return json({ error: 'proxy_not_configured' }, 500, cors);
    if (!allowed.includes(origin)) return json({ error: 'origin_not_allowed' }, 403, cors);
    if (!env.GEMINI_KEY) return json({ error: 'missing_key' }, 500, cors);

    // مسار تاني على نفس السيرفر: قراءة صورة (فاتورة أو رف تلاجة) -> أصناف.
    // كل اللي تحت ده (مسار الوصفات) زي ما هو بالظبط، من غير أي تغيير.
    const path = new URL(request.url).pathname.replace(/\/+$/, '');
    if (path === '/scan') return scanPhoto(request, env, cors);

    let body;
    try { body = await request.json(); } catch (e) { return json({ error: 'bad_json' }, 400, cors); }
    const prompt = body && body.prompt;
    if (typeof prompt !== 'string' || prompt.length < 10 || prompt.length > LIMITS.maxPromptChars) {
      return json({ error: 'bad_prompt' }, 400, cors);
    }
    // شكل الرد المطلوب (JSON schema) - اختياري، الموقع بيبعته. بنقبله بس لو object.
    const schema = body && body.schema && typeof body.schema === 'object' && !Array.isArray(body.schema) ? body.schema : null;

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const limited = rateLimited(ip);
    if (limited) return json({ error: limited === 'day' ? 'daily_limit' : 'rate_limit' }, 429, cors);

    // بنجرب الموديل الأساسي، ولو مشغول بنجرب الاحتياطي
    for (const model of MODELS) {
      let res;
      try {
        res = await callGemini(env.GEMINI_KEY, model, prompt, schema);
      } catch (e) {
        continue; // مشكلة شبكة: بنجرب اللي بعده
      }
      if (res.ok) {
        const data = await res.json().catch(() => null);
        const text = readText(data);
        if (text) return json({ text, model }, 200, cors);
        continue;
      }
      // 404 اسم موديل قديم / 429 حد / 503 مشغول -> نجرب الاحتياطي. غير كده: نرجع الخطأ.
      if ([404, 429, 503].includes(res.status)) continue;
      const detail = await res.text().catch(() => '');
      return json({ error: 'gemini_error', status: res.status, detail: detail.slice(0, 300) }, 502, cors);
    }
    return json({ error: 'busy' }, 503, cors);
  },
};

// ============================================================================
// قراءة صورة: فاتورة سوبر ماركت أو رف تلاجة -> أصناف (اسم + كمية + تاريخ + مصدر التاريخ).
// نفس السيرفر ونفس المفتاح ونفس الحمايات، بس على مسار /scan وبحدود أقل
// (الصورة أغلى من سؤال نصي على الخطة المجانية).
// الموقع بيعرض اللي رجع للمستخدم، وهو بيراجع ويعدّل ويمسح قبل ما يضيف أي حاجة لتلاجته.
// ============================================================================

const SCAN_LIMITS = {
  perIpPerHour: 40,       // ٤٠ في الساعة: الفريق بيجرّب على الموقع، و٨ كانت بتقفل عليهم بسرعة
  perDayTotal: 120,
  maxBase64: 5500000,     // ≈ 4 ميجا صورة بعد الترميز
  maxItems: 25,
};
const SCAN_MIME = ['image/jpeg', 'image/png', 'image/webp'];
const SCAN_UNITS = ['kg', 'g', 'liter', 'ml', 'pcs', 'pack'];
const SCAN_BASIS = ['package', 'shelf-life', 'unsure', 'unreadable'];

const scanIpHits = new Map();
let scanDayCounter = { day: '', count: 0 };

function scanRateLimited(ip) {
  const now = Date.now();
  const day = todayKey();
  if (scanDayCounter.day !== day) scanDayCounter = { day, count: 0 };
  if (scanDayCounter.count >= SCAN_LIMITS.perDayTotal) return 'day';
  const entry = scanIpHits.get(ip);
  if (!entry || entry.resetAt <= now) {
    scanIpHits.set(ip, { count: 1, resetAt: now + 3600 * 1000 });
  } else {
    if (entry.count >= SCAN_LIMITS.perIpPerHour) return 'ip';
    entry.count += 1;
  }
  if (scanIpHits.size > 5000) scanIpHits.clear();
  scanDayCounter.count += 1;
  return null;
}

// شكل الرد: مصفوفة أصناف، وكل صنف بيقول مصدر تاريخه (من العبوة / مدة معتادة / مش متأكد).
const SCAN_SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          nameEn: { type: 'string' },
          quantity: { type: 'number' },
          unit: { type: 'string', enum: SCAN_UNITS },
          expiryDate: { type: 'string' },
          basis: { type: 'string', enum: SCAN_BASIS },
          confident: { type: 'boolean' },
        },
        required: ['name', 'nameEn', 'unit', 'expiryDate', 'basis', 'confident'],
      },
    },
  },
  required: ['items'],
};

function scanPrompt(today) {
  return [
    'You are reading ONE photo for a food-waste app used in Egypt.',
    'The photo is either (a) a supermarket receipt, or (b) the inside of a fridge, freezer or pantry shelf.',
    '',
    '1) List every FOOD item you can actually see in the photo or read on the receipt.',
    '   Skip everything that is not food: bags, cleaning products, tissues, delivery fees, discounts, totals, tax, card lines, the store name and phone numbers.',
    '2) For each item give exactly these fields:',
    '   - name: the item in Arabic, short, the way a person writes it on a shopping list (for example لبن، طماطم، جبنة بيضاء).',
    '   - nameEn: the same item in English.',
    '   - quantity: a number, only if the receipt prints a weight or a count, or the package clearly shows it. Otherwise null.',
    '   - unit: one of kg, g, liter, ml, pcs, pack. Use "pcs" for counted things like eggs or lemons.',
    '   - expiryDate: a real date as YYYY-MM-DD, never earlier than today.',
    '   - basis: "package" ONLY if the date is printed on that product\'s own package and you can see it in the photo. Use "shelf-life" when you are using the normal fridge or pantry life of that food counted from today, and "unsure" if you cannot judge it.',
    '   - A receipt is a till slip, not a package. The date at the top of a receipt is the day it was bought, NOT the expiry date of anything on it: never give that date to an item.',
    '   - Never copy one date across several items. If you would give the same date to two different foods, it is not a package date: use "shelf-life" instead.',
    '   - If the photo is a fridge, freezer or pantry shelf and you cannot see a date printed on a package, then NO item may have basis "package". Every item you recognise gets "shelf-life" counted from today.',
    '   - Every food item you can identify MUST come back with a date and a basis. If the package shows no date, still give the normal fridge or pantry life of that food counted from today and set basis to "shelf-life". "unsure" is only for an item you cannot identify at all, never for an item you recognized but have no printed date for.',
    '   - Use basis "package" ONLY when you can read the complete printed date (day, month and year) clearly. If any digit is blurred, cut off, or you would have to guess it, set basis to "unreadable", expiryDate to "" and confident to false. Never guess a printed date, and never replace an unreadable printed date with a shelf-life estimate.',
    '   - confident: true only when you are sure what the item is AND its date has a basis you can name. If the photo is blurry or the item is unreadable: set confident to false, basis to "unsure", expiryDate to "".',
    '3) Never invent an item, a quantity or a date. A short honest list beats a long guessed one.',
    `4) Today is ${today} (Egypt, Africa/Cairo). Return at most ${SCAN_LIMITS.maxItems} items.`,
    'Return JSON only, in this shape: {"items":[{"name":"","nameEn":"","quantity":null,"unit":"","expiryDate":"","basis":"","confident":true}]}',
  ].join('\n');
}

// بنشيل كل حاجة الموديل بيضيفها من برّه: ```json حوالين الرد، أو صنف مش مفهوم،
// أو تاريخ في الماضي، أو تاريخ من غير أساس واضح. اللي مش متأكد منه بيوصل للمستخدم
// من غير تاريخ، عشان هو اللي يحدده، مش إحنا نخترع تاريخ.
function scanCleanItems(text, today) {
  if (!text) return null;
  const clean = String(text).trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  let data;
  try { data = JSON.parse(clean); } catch (e) { return null; }
  if (Array.isArray(data)) data = { items: data };
  const list = data && Array.isArray(data.items) ? data.items : null;
  if (!list) return null;
  const out = [];
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue;
    const name = String(raw.name || raw.nameEn || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (!name) continue;
    const qty = Number(raw.quantity);
    const unit = SCAN_UNITS.includes(raw.unit) ? raw.unit : null;
    const basis = SCAN_BASIS.includes(raw.basis) ? raw.basis : 'unsure';
    const date = typeof raw.expiryDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.expiryDate) ? raw.expiryDate : '';
    const okDate = !!date && date >= today; // تاريخ فات = غالبًا قراءة غلط
    const confident = raw.confident === true && (basis === 'package' || basis === 'shelf-life') && okDate;
    out.push({
      name,
      nameEn: typeof raw.nameEn === 'string' ? raw.nameEn.replace(/\s+/g, ' ').trim().slice(0, 60) : '',
      quantity: Number.isFinite(qty) && qty > 0 ? Math.round(qty * 1000) / 1000 : null,
      unit,
      expiryDate: confident ? date : '',
      basis: confident ? basis : (basis === 'unreadable' ? 'unreadable' : 'unsure'),
      confident,
    });
    if (out.length >= SCAN_LIMITS.maxItems) break;
  }
  return out;
}

async function scanPhoto(request, env, cors) {
  let body;
  try { body = await request.json(); } catch (e) { return json({ error: 'bad_json' }, 400, cors); }
  const image = body && body.image;
  const mime = body && body.mimeType;
  if (typeof image !== 'string' || image.length < 100) return json({ error: 'bad_image' }, 400, cors);
  if (image.length > SCAN_LIMITS.maxBase64) return json({ error: 'image_too_large' }, 413, cors);
  if (!SCAN_MIME.includes(mime)) return json({ error: 'bad_image_type' }, 400, cors);
  if (!/^[A-Za-z0-9+/=\s]+$/.test(image.slice(0, 400))) return json({ error: 'bad_image' }, 400, cors);

  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const limited = scanRateLimited(ip);
  if (limited) return json({ error: limited === 'day' ? 'daily_limit' : 'rate_limit' }, 429, cors);

  const today = todayKey();
  const input = [
    { type: 'text', text: scanPrompt(today) },
    { type: 'image', data: image, mime_type: mime },
  ];

  let answered = false;
  for (const model of MODELS) {
    let res;
    try { res = await callGemini(env.GEMINI_KEY, model, input, SCAN_SCHEMA); } catch (e) { continue; }
    if (res.ok) {
      answered = true;
      const data = await res.json().catch(() => null);
      const items = scanCleanItems(readText(data), today);
      if (items && items.length) return json({ items, count: items.length, model }, 200, cors);
      continue; // رد مش مفهوم أو فاضي: بنجرب الموديل الاحتياطي
    }
    if ([404, 429, 503].includes(res.status)) continue;
    const detail = await res.text().catch(() => '');
    return json({ error: 'gemini_error', status: res.status, detail: detail.slice(0, 300) }, 502, cors);
  }
  // مفيش أصناف اتقرت: بنقولها صريحة بدل ما نخترع حاجة
  return answered ? json({ error: 'no_items' }, 422, cors) : json({ error: 'busy' }, 503, cors);
}
