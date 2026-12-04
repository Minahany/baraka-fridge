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
const MODELS = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite']; // الأساسي والاحتياطي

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
async function callGemini(key, model, prompt, schema) {
  const body = { model, input: prompt };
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
