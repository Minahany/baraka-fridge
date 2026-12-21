# بركة × تلاجة (Baraka × Fridge)

Plain HTML + CSS + JavaScript. No React, no Node, no build step, no framework. Open `index.html` in the browser (double click). That's all.
(The site is NOT a PWA: no manifest, no service worker, no offline mode. The AI assistant, the charity map search and the first load of a hosted copy need internet.)
(Same folder style as the Wireless Charging Lab project: `index.html`, `css/`, `js/`, `assets/`.)

> الموقع فيه الأساس (العربي/الإنجليزي، الوضع الداكن، التلاجة، الوصفات، التبرع، التحديات، الفوتر) + تلات حاجات جديدة: توقع الهدر، مساعد وصفات بالذكاء الاصطناعي، وحساب الفلوس والكربون.
> كل حاجة قديمة زي ما هي: العربي/الإنجليزي، الوضع الداكن، التلاجة، الوصفات، التبرع، التحديات، الفوتر.
> **حاجة واحدة بس محتاجة منك:** مفتاح Gemini عشان المساعد يشتغل (الخطوات تحت في "إزاي تشغل المساعد").
>
> **إيه الجديد وإيه القديم:** قسم **«تحديث Arbiter Hacks V1»** تحت فيه بالظبط اللي كان موجود قبل ١٩ ديسمبر ٢٠٢٦ واللي اتضاف في الهاكاثون، وفيه **ملخص إنجليزي للمحكمين**. لو مستعجل، اقرأ القسم ده بس.

## الملفات (ملفات المشروع)

```
index.html            the page skeleton: 3 empty boxes (#app, #modal-root, #toast-root) + the script tags (order matters)
css/fonts.css         the Cairo font (files in assets/fonts, bundled with the site)
css/style.css         ALL the styling: colours as variables, dark mode (.dark), layout, pages, form, @media for phones
assets/logo.png       logo
assets/fonts/         Cairo font files (.woff2)
js/config.js          ⭐ (من ٤ ديسمبر): مفتاح Gemini واسم الموديل (أول حاجة تفتحها لو عايز تغيّر المفتاح)
js/data/              DATA only, no logic
   ingredients.js       the ~70 known foods + their spellings + keysForName()
   recipes.js           250 recipes in 17 cuisines + 10 flexible fallback recipes
   charities.js         Egypt / Saudi charity lists, OpenStreetMap search, country detection
   countries.js         نطاقات إحداثيات مصر والسعودية: countryOf() بتعرف البلد من الموقع
   impact.js          ⭐ (من ٤ ديسمبر): أرقام الكربون وسعر الكيلو، وكل رقم مكتوب جنبه مصدره أو إزاي اتحسب
js/icons.js           the small SVG icons: icon('leaf')
js/state.js           the "state" object (everything the site remembers) + saving to localStorage
js/utils.js           dates, esc() (makes text safe), parseNum() (Arabic digits)
js/i18n.js            Arabic / English: l('عربي','English'), number formats, Arabic grammar for counts
js/calc.js            the FORMULAS: weight of a food, status colour
js/components.js      two tiny helpers: card() and pageHead()
js/nav.js             the frame: side menu, top bar, tabs, bell, toast, navigate()
js/predict.js        ⭐ (من ٤ ديسمبر): توقع الهدر + كارت التوقع اللي فوق صفحة التلاجة
js/ai.js             ⭐ (من ٤ ديسمبر): مساعد الوصفات (Gemini): المفتاح، السؤال، الرد، والأزرار
js/pages/home.js      home page
js/pages/fridge.js    my fridge: list, filters, "Used it" / "Threw it" (+ بيسجل فئة الصنف مع كل قرار)
js/addfood.js         the "Add food" window with live red/green validation
js/pages/recipes.js   recipes: matching, best recipe, library (+ كارت المساعد فوق)
js/pages/donate.js    donate: location, nearby charities, country list
js/pages/impact.js    impact numbers + 4-week chart (+ كارت الكربون والفلوس + المصادر) + تبويبين: لوحة القياس / ملخص الأثر
js/pages/measure.js  ⭐ جديد: لوحة قياس الهدر (خط الأساس مقابل آخر ٤ أسابيع) — كل رقم محسوب من state.log
js/rescue.js         ⭐ جديد: نافذة "تبرع بدل ما ترمي" (جمعية / جمعية قريبة / جار) وتسجيل كيلو الإنقاذ
css/measure.css      ⭐ جديد: تنسيقات لوحة القياس ونافذة التبرع (style.css زي ما هو)
js/pages/challenges.js  7-day challenge + badges
js/pages/about.js     about page
js/main.js            starts everything: renderApp() + the 4 event listeners
recipe-data/          source text of the recipes + build_recipes.py that builds js/data/recipes.js
tests/                puppeteer tests (see below)
```

---

## ضيف من صورة (فاتورة أو رف تلاجة) — ٢١ ديسمبر ٢٠٢٦

في نافذة "إضافة أكل" بقى فيه بلوك **"ضيف من صورة"**: المستخدم يصوّر فاتورة سوبر ماركت أو رف التلاجة، والموديل يقرا الأصناف، وهو يراجع ويعدّل ويمسح، وبعدين يضيف. الطريق اليدوي زي ما هو بالظبط.

- **الملفات:** `js/scan.js` (الواجهة والطلب)، `css/scan.css`، ومسار `POST /scan` في `proxy/worker.js`.
- **اللي بيرجع لكل صنف:** اسم، كمية (لو ظاهرة في الصورة)، تاريخ صلاحية، و**مصدر التاريخ**: `package` (تاريخ مطبوع على العبوة)، `shelf-life` (المدة المعتادة للأكل ده من النهارده)، أو `unsure` (مش متأكد).
- **اللي مش متأكد منه:** بيرجع **من غير تاريخ**، ومكتوب جنبه "مش متأكد — حدد التاريخ بنفسك". مفيش اختراع تواريخ.
- **السيرفر بينضّف الرد:** بيشيل الأصناف اللي شكلها مش مفهوم، والأسماء الفاضية، وأي تاريخ في الماضي (غالبًا قراءة غلط).
- **مفيش إضافة من غير تأكيد:** مفيش حاجة بتتحط في التلاجة غير لما المستخدم يدوس "ضيف". لو فيه صنف ناقص أو اسمه مش معروف عندنا، مفيش حاجة بتتضاف خالص وبيتعلّم على الصنف الغلط.
- **الصورة بتتصغّر في المتصفح** لـ 1280 بكسل قبل الإرسال (أسرع وأرخص).
- **الحدود (الخطة المجانية):** ٨ صور في الساعة لكل زائر و١٢٠ في اليوم على السيرفر (غير حدود مساعد الوصفات). لو الموديل مشغول، رسالة واضحة، والإضافة اليدوية شغالة عادي.
- **الاختبارات:** `node tests/proxy-scan.mjs` (السيرفر) و`node tests/scan-ui-mock.mjs` (الواجهة في كروم حقيقي).
- **ملاحظة نشر:** رفع سكريبت الـ Worker بيمسح المتغيرات النصية زي `ALLOWED_ORIGINS` — لازم تتبعت في `metadata` كل مرة. الـ Secret (`GEMINI_KEY`) بيفضل مكانه.

# تحديث Arbiter Hacks V1 — ١٩ ديسمبر ٢٠٢٦

المشروع اتقدم بيه في مسابقة **Arbiter Hacks** (مسار Rethinking Waste). القسم ده بيقول بالظبط إيه اللي كان موجود قبل كده وإيه اللي اتضاف في الفترة دي، عشان مفيش حاجة تبان أكتر من حجمها.

## اللي كان موجود قبل ١٩ ديسمبر ٢٠٢٦ (مش جزء من شغل المسابقة)

- التلاجة: إضافة أكل بالوزن أو "مش عارف"، ترتيب حسب الصلاحية، أزرار "استهلكته" / "رميته"، تراجع.
- مكتبة ٢٥٠ وصفة + مطابقة الوصفات بموجود في التلاجة.
- صفحة التبرع: قايمة جمعيات مصر والسعودية + بحث OpenStreetMap عن جمعيات قريبة.
- صفحة "تأثيري": كجم وفلوس وكربون + رسم ٤ أسابيع + المصادر.
- توقع الهدر (`js/predict.js`) ومساعد الوصفات بالذكاء الاصطناعي (`js/ai.js` عن طريق Cloudflare Worker).
- كل ده بلاين HTML/CSS/JS على GitHub Pages.

## اللي اتضاف في ١٩ ديسمبر ٢٠٢٦ (شغل المسابقة، ومسجل في كوميتات بتاريخ ١٩ ديسمبر)

### ١) لوحة قياس الهدر — `js/pages/measure.js` + `css/measure.css`

**الفكرة في سطر:** بدل "رميت كام؟"، بنقيس **الفرق**: آخر ٢٨ يوم من استخدامك مقابل الـ٢٨ يوم اللي قبلهم بالظبط (نافذة متحركة، مش أول ٤ أسابيع من عمر الحساب).

- **الآن** = آخر ٢٨ يوم. **خط الأساس** = الـ٢٨ يوم اللي قبلهم بالظبط (نافذة متحركة، مش أول ٤ أسابيع من عمر الحساب). يعني كل ما يوم يعدّي، النافذتين بيتزحزحوا مع بعض.
- بنحسب لكل نافذة: كجم اترمى، عدد قرارات الرمي، الفلوس (السعر اللي المستخدم كتبه، ولو مش مكتوب سعر السوق لكيلو الفئة — ومكتوب إنه تقديري)، وكربون الأكل (وزن كل صنف × كربون كيلو فئته من جدول Poore & Nemecek اللي في `js/data/impact.js`).
- تحت كل رقم كبير: "أقل ٤٢٪ من خط الأساس" أو "أكتر". الفرق ده بيوصف تغيّر اللي إنت سجلته (الوزن وعدد القرارات المسجلة)، ومش دليل إن سلوكك الحقيقي اتغيّر.
- رسم ٨ أسابيع: عمود لكل أسبوع (اترمى / اتبرع بيه)، وأسابيع خط الأساس بلون أفتح.
- جدول لكل نوع أكل (خضار، فاكهة، ألبان...) بالأرقام والتغيير.
- **كل رقم محسوب من `state.log`** — نفس السجل اللي بيتكتب من أزرار التلاجة. مفيش رقم ثابت مكتوب في الكود.
- المقارنة بتظهر أول ما يتحقق شرطين مع بعض: مدى ٧ أيام على الأقل جوه نافذة خط الأساس، يعني أول قرار سجلته أقدم من بداية آخر ٤ أسابيع بـ٧ أيام على الأقل، وقرار رمي واحد على الأقل متسجل جوه نافذة خط الأساس عشان يكون فيه رقم تقارن بيه. وبتتسمى "مقارنة أولية" لحد ما خط الأساس يكمل ٢٨ يوم. لو أي شرط من الشرطين مش متحقق: الصفحة بتقول "خط الأساس لسه بيتكوّن" وبتوري شريط تقدم بدل ما تطلّع مقارنة.
- زر **"بيانات مثال"**: بيانات بتتولد في المتصفح بس (ومش بتتحفظ ولا بتلمس سجل المستخدم)، وعليها تحذير واضح إنها مثال، عشان تقدر تشوف اللوحة من غير ما تستنى ٨ أسابيع.

### ٢) تبرع بدل الرمي — `js/rescue.js`

- أي صنف قربت صلاحيته (٣ أيام أو أقل) بقى في كارت الأكل زرار **"تبرع بيه"**.
- النافذة بتسأل: تبعته لمين؟ **جمعية معروفة** (قوايم مصر/السعودية اللي موجودة أصلًا)، **جمعية قريبة** (نفس خدمة OpenStreetMap بتاعة صفحة التبرع)، أو **جار/شخص** (اسم ورقم واتساب).
- الموقع بيكتب الرسالة (اسم الأكل + الوزن + الصلاحية) ويفتح واتساب برقم دولي (`wa.me`) أو ينسخ الرسالة.
- لما تضغط **"تم التسليم"**: الصنف بيتشال من التلاجة، والكيلو بيتسجل في السجل بنوع `rescued`، ولوحة القياس بتحسبه **إنقاذ مش هدر**.
- الموقع مش بياخد فلوس ولا بيوصّل أكل: هو بيجهّز الرسالة ويسجل الإنقاذ بس.

### ٣) تعديلات صغيرة

- `js/pages/fridge.js`: زرار "تبرع بيه" في كارت الأكل.
- `js/pages/impact.js`: تبويبين — "لوحة القياس" (الجديد) و"ملخص الأثر" (نفس المحتوى القديم زي ما هو).
- `js/state.js`: حقول جديدة (`measureView`, `measureDemo`, `rescue`) + عدادات الإنقاذ في `metrics`.
- `css/measure.css`: تنسيقات اللوحة والنافذة + تنسيق الزرار الثانوي `.ghost-button` (كان مستخدم في صفحة التبرع من غير تنسيق).

### إزاي تتأكد بنفسك

```
cd tests && npm install
node measure-rescue.mjs
```

٢٨ فحص (وأكتر بعد إضافات ١٩ ديسمبر): أرقام اللوحة (خط الأساس ٣ كجم مقابل ١ كجم من سجل معروف)، الفلوس، الكربون، الرسم، الجدول، إن البيانات التجريبية مش بتلمس السجل، فتح نافذة التبرع، الرسالة الجاهزة، لينك واتساب بالأرقام الدولية، وتسجيل الإنقاذ وظهوره في اللوحة.

## English summary (for judges)

Baraka × Fridge is a plain HTML/CSS/JS site (no framework, no build step) hosted on GitHub Pages.

**Before this window:** fridge tracking with expiry sorting and used/threw decisions, a 250-recipe library, a charity directory with OpenStreetMap lookup, an impact page, a waste forecast, and a Gemini recipe assistant behind a Cloudflare Worker.

**Added on 19 December 2026 (the commits in this repository are dated accordingly):**

1. **Waste measurement dashboard** (`js/pages/measure.js`): compares the last four weeks of logged decisions with the four weeks immediately before them (a rolling baseline window, not the first four weeks of the account). Reports kilograms thrown away, money (the price the user typed, otherwise the Numbeo market price per kg, labelled as an estimate), CO2e (per-kg factors from Poore & Nemecek), a per-food-group table and an eight-week series. Every number is computed from the decision log; there are no hard-coded figures. The comparison appears once two conditions hold together: at least a 7-day span inside the baseline window, meaning the first decision you logged is 7 days older than the start of the current 4 weeks, and at least one throw decision logged inside that baseline window, so there is a number to compare against. It is labelled preliminary until the baseline window holds a full 28 days; while either condition is unmet, the dashboard says the baseline is still forming instead of showing a comparison. A clearly labelled sample dataset can be toggled for demos; it is generated in memory and never saved or mixed with the user's log.
2. **Donate-instead flow** (`js/rescue.js`): from any item expiring within three days, the user picks a well-known charity, a nearby charity (OpenStreetMap), or a neighbour; the site pre-fills the message and opens WhatsApp (international number) or copies the text. Confirming the handover removes the item and logs the rescued kilograms, which the dashboard counts as rescued rather than wasted. No money and no delivery passes through the site.

Nothing new needs a server, a dependency or a build step.

**Two honest notes for judges.** The Worker's rate limit (20 requests/hour per visitor, 300/day) is kept in the Worker's memory only: it is not shared between instances and it resets on every redeploy, so it is a guard against accidental quota burn, not a security control. And there is no real-user data yet: every figure in the app comes from the user's own log or from the labelled sample dataset.

---

# الجديد (شرح بالمصري، ملف ملف)

## 1) توقع الهدر — `js/predict.js`

**الفكرة في سطر:** الموقع بيشوف اللي رميته واللي استخدمته قبل كده، ويقولك إيه اللي متوقع ترميه الأسبوع الجاي.

إزاي بالظبط:

1. كل مرة تضغط "استهلكته" أو "رميته" في التلاجة، الموقع بيسجّل القرار في `state.log`
   (الوزن + الفئة + السعر لو مكتوب). التعديل ده في `js/pages/fridge.js` جوه `ACTIONS.resolve`.
2. `wasteHistory()` بتجمع آخر ٤ أسابيع: كل فئة (خضار، ألبان، فراخ...) رميت منها قد إيه واستخدمت منها قد إيه.
3. `wasteRate()` بتحسب **نسبة الهدر** بتاعتك في الفئة:
   `اللي اترمى ÷ (اللي اترمى + اللي استخدمته)`. لو مفيش تاريخ للفئة، بتستخدم نسبة الموقع كله.
4. `predictWaste()` بتبص على تلاجتك دلوقتي: الأصناف اللي باقي لها ٧ أيام أو أقل،
   وتضرب وزن كل صنف في نسبة الهدر بتاع فئته. الناتج = اللي متوقع يترمي.
5. الكارت بيظهر فوق صفحة التلاجة، والزر "قلل الكمية" بيفتح خطة: كل فئة نقلل شراءها بكام كجم، وإيه اللي نستخدمه الأول.

**أمانة الكود:** لو لسه مسجلتش ٣ قرارات على الأقل، الكارت بيقول "لسه محتاج بيانات" وبيوريك ١ من ٣.
مش بيطلّع رقم من الهوا عشان يبان شغال.

## 2) مساعد الوصفات بالذكاء الاصطناعي — `js/ai.js` + `js/config.js`

دي كانت أيقونة "قريباً" في النسخة القديمة. بقت شغالة بجد.

**إزاي بيشتغل:**

1. بتضغط "اقترح وصفة من تلاجتي".
2. `aiPrompt()` بتكتب رسالة للموديل فيها اللي في تلاجتك (الاسم، الوزن، باقي كام يوم) وتقول له:
   استخدم اللي هيبوظ الأول، ومتخترعش مكونات مش موجودة، وارد بالعربي المصري.
3. `fetch()` بتبعت الطلب لـ Google Gemini (رابط واحد: `AI_ENDPOINT` في أول الملف).
   الطلب فيه `response_format` بيقول للموديل يرد بـ JSON بالشكل اللي احنا عايزينه (`AI_SCHEMA`).
4. `aiReadText()` بتطلّع النص من الرد، و`aiParseJson()` بتحوّله لكائن JavaScript، وبعدين بنعرضه.
5. لو مفيش مفتاح: رسالة واضحة "المساعد محتاج مفتاح". لو المفتاح غلط أو النت قطع:
   رسالة بالخطأ الحقيقي اللي رجع من جوجل. **مفيش رد وهمي ولا وصفة مكتوبة بايدي بتتظاهر إنها من الذكاء الاصطناعي.**

**المفتاح فين؟** حاجتين، وأي واحدة تكفي:

- `js/config.js` → `geminiApiKey: '...'` (الملف فاضي في النسخة اللي هتسلمها).
- أو من الموقع نفسه: صفحة الوصفات → كارت المساعد → الصق المفتاح → "حفظ المفتاح".
  ده بيتحفظ في `localStorage` بتاع المتصفح (`baraka-ai-key`)، ومش بيتحفظ في أي مكان تاني.

**أمان مهم تفهمه:** أي مفتاح في ملف بيفتح في المتصفح، أي حد بيفتح الموقع يقدر يشوفه.
عشان كده استخدم مفتاح للمشروع ده بس، ولو هتنشر الموقع على الإنترنت متنشرش المفتاح معاه.

**حماية:** أي نص راجع من الموديل بيتعرض بـ `esc()`، يعني لو رد فيه `<script>` بيظهر كنص عادي ومش بيتنفذ.

## 3) الفلوس والكربون — `js/data/impact.js` + `js/pages/impact.js`

صفحة "تأثيري" بقى فيها:

- **فلوس ضاعت (تقديري):** كل صنف اترمى × سعر كيلو فئته. لو انت كتبت سعر الصنف بنفسك، بنستخدم سعرك.
- **بصمة الكربون:** كل كيلو أكل × كربون كيلو فئته، ومقارنة بسيطة:
  "ده اللي شجرة واحدة بتشفطه في كام يوم" و"ده اللي عربية بتطلعه في كام كيلومتر".
- **مصادر الأرقام:** كارت في آخر الصفحة فيه الروابط، وتحتيه جدول بكل رقم استخدمته لكل فئة.

**كل رقم في `js/data/impact.js` مكتوب جنبه مصدره في تعليق.** مفيش رقم من تأليفي.
الأسعار من نومبيو بالرطل (lb)، والكود بيقسم على `0.45359237` عشان يبقى بالكيلو، والحساب مكتوب في التعليقات.

---

## إزاي تشغل المساعد (خطوات)

1. افتح `https://aistudio.google.com/apikey` واعمل مفتاح (مجاني).
2. افتح الموقع → صفحة الوصفات → كارت "مساعد الوصفات بالذكاء الاصطناعي".
3. الصق المفتاح في الخانة → "حفظ المفتاح".
4. ضيف أكل في تلاجتك، وبعدين اضغط "اقترح وصفة من تلاجتي".

لو الموديل اتغير في المستقبل، غيّر اسمه في `js/config.js` (`geminiModel`). دلوقتي هو `gemini-4-hydrogen`
(الموديل المجاني الأساسي)، ومعه موديل احتياطي `geminiFallbackModel: 'gemini-3.1-flash-lite'`:
لو جوجل ردت "الموديل مشغول" (خطأ 503) الكود بيجرب الاحتياطي لوحده بدل ما يفشل قدام المستخدم.

---

## السيرفر الصغير (proxy) — عشان المساعد يشتغل لأي حد من غير مفتاح

**المشكلة:** لو حطينا مفتاح Gemini في الكود، أي حد يفتح الموقع يشوفه ويستخدمه.
**الحل:** ملف صغير `proxy/worker.js` بيشتغل على Cloudflare Workers (خطة مجانية). الموقع بيبعت له طلب الوصفة بس من غير مفتاح،
والسيرفر هو اللي بيحط المفتاح السري (محفوظ كـ Secret في Cloudflare، مش في الكود ولا في GitHub) ويكلم جوجل ويرجع الرد.

- `js/config.js` → `proxyUrl`: عنوان السيرفر. لو فاضي، الموقع بيشتغل بمفتاح المستخدم زي الأول.
- `js/ai.js` → `askProxy()` بتكلم السيرفر، و`askAi()` بتختار: السيرفر لو `proxyUrl` موجود، ومفتاحك لو دوست "استخدم مفتاحي".
- السيرفر بيقبل طلبات من موقعك بس (`ALLOWED_ORIGINS`)، وبيحدّد ٢٠ طلب في الساعة لكل زائر و٣٠٠ في اليوم عشان محدش يحرق الحصة.
- لو الموديل الأساسي مشغول بيجرب الاحتياطي لوحده.
- اختبار السيرفر من غير Cloudflare ومن غير مفتاح: `node tests/proxy-worker.mjs`.
- **مهم تعرفه:** عدّاد الطلبات (٢٠/ساعة و٣٠٠/يوم) محفوظ **في ذاكرة الـWorker بس، ومش مشترك بين النسخ**. يعني بيتصفّر مع كل نشر جديد (redeploy)، ولو Cloudflare شغّلت أكتر من نسخة في نفس الوقت كل نسخة بتعد لوحدها. كفاية يمنع حد يحرق الحصة بالغلط، بس مش حماية مضمونة.

---

## تعديلات مراجعة العيلة (ملف، إيه اللي اتغير، ليه)

| الملف | اللي اتغير | ليه |
|---|---|---|
| `js/addfood.js` | الشرط بقى `todayIso()` بدل `isoAfter(-1)` | الرسالة بتقول "النهارده أو بعده" بس الكود كان بيقبل امبارح |
| `js/state.js` | `load()` بتتأكد إن الشكل المحفوظ صح (قايمة/كائن) وبتكمّل الناقص | لو الـ localStorage فيه JSON بشكل غلط كان الموقع بيقع |
| `js/ai.js` | `aiCleanRecipe()` بتتأكد من الاسم والمقادير والخطوات، ورسالة الخطأ مبقتش بتطبع نص الموديل الخام | رد ناقص كان ممكن يبوظ الكارت |
| `js/pages/donate.js` | `n()` على الأرقام في الإنجليزي، ومفيش كلمة offline في رسالة الخطأ | الإنجليزي كان بيعرض الأرقام بشكل مختلف عن العربي |
| `js/pages/fridge.js` | رسالة وزرار "اعرض الكل" لما الفلتر مفيهوش نتايج، وزرار "تراجع" بعد استهلكته/رميته | كانت بتظهر "ضيف أول صنف" غلط، والضغطة الغلط مكنش ليها رجوع |
| `js/nav.js` + `css/style.css` | الـ toast بقى ممكن يعرض زرار "تراجع" ويفضل ٦ ثواني | عشان التراجع |
| `js/pages/challenges.js` | الزرار بقى "أؤكد: النهارده من غير رمي" ومبيشتغلش لو رميت حاجة النهارده، ورمي حاجة بيلغي تسجيل اليوم | كان بيتسجل يوم نضيف بعد الرمي، والكلام ده تصريح من المستخدم فالاسم لازم يبقى صريح |
| `js/pages/impact.js` | "كل لقمة بتفرق" بدل "بتتحسب"، "(في المتوسط)" جنب الشجرة، "(تقديري)" و≈ جنب الأسعار | توحيد الصياغة وأمانة الأرقام |
| `js/pages/about.js` | "صانع المشروع" بدل "فريق العمل" | شخص واحد مش فريق |
| `js/data/impact.js` | تعليق نومبيو اتأكدت منه (الصفحة فعلاً بالرطل)، وتعليق الشجرة بيقول "متوسط" | دقة |
| README + `nav.js` + تعليقات | شلنا كل كلام PWA/أوفلاين | الموقع مش PWA (مفيش manifest ولا service worker) |

**اللي اتساب زي ما هو:** التوقع بيحسب الأصناف اللي انتهت صلاحيتها وهي لسه في التلاجة (قرار: ده مقصود لأنها لسه موجودة).

---

## الروابط المرجعية (اللي تتعلم منها الحاجات الجديدة)

كل حاجة جديدة استخدمت فيها حاجة في الويب، ودي مصادرها:

**الطلبات من المتصفح (مساعد الوصفات):**
- `fetch()` — إزاي تبعت طلب لسيرفر من غير ما تعمل reload: https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch
- `async` / `await` — الكود اللي بيستنى من غير ما يعلّق الصفحة: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function
- `try...catch` — إمساك الخطأ بدل ما الموقع يقف: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/try...catch
- `JSON.parse()` — تحويل نص JSON لكائن: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/JSON/parse
- `localStorage` — تخزين المفتاح في المتصفح: https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage
- `<input type="password">` — خانة المفتاح: https://developer.mozilla.org/en-US/docs/Web/HTML/Element/input/password

**الحسابات والتجميع (التوقع وصفحة التأثير):**
- `Array.reduce()` — جمع الأرقام من السجل: https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce

**الشكل (CSS):**
- CSS Grid — الكروت الجديدة (كارت التوقع، كارت الكربون): https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_grid_layout
- `<details>` / `<summary>` — جدول الأرقام اللي بيفتح ويقفل: https://developer.mozilla.org/en-US/docs/Web/HTML/Element/details

**جوجل Gemini (المساعد):**
- الـ Interactions API (الطلب والرد): https://ai.google.dev/gemini-api/docs/interactions
- الخطة المجانية والأسعار: https://ai.google.dev/gemini-api/docs/pricing
- مكان المفتاح: https://aistudio.google.com/apikey

## مصادر الأرقام (مش كود، دي البيانات)

- كربون الأكل لكل كيلو (Poore & Nemecek 2018): https://ourworldindata.org/grapher/ghg-per-kg-poore
- أسعار السوق في مصر (ديسمبر ٢٠٢٦): https://www.numbeo.com/cost-of-living/country_result.jsp?country=Egypt
- الشجرة (متوسط ١٠ سنين من عمر الشتلة، مش رقم ثابت لكل شجرة) والعربية (US EPA): https://www.epa.gov/energy/greenhouse-gas-equivalencies-calculator-calculations-and-references

---

## How it works (الفكرة)

1. `state` (js/state.js) holds the data: foods, metrics, language, theme...
2. Each page file has a function (`pageFridge()`...) that returns the page as an HTML string, built from `state`.
3. `renderApp()` (js/main.js) puts the frame + the current page into `#app`.
4. A button has `data-act="name"`. One click listener in main.js finds it and runs `ACTIONS[name]`.
   The action changes `state`, saves, and calls `renderApp()` again. Same idea for `data-change` and `data-input`.
5. The "Add food" form is the exception: it is drawn once, and only the messages under the fields change while typing.

Language: `l('عربي','English')` everywhere. Dark mode: class `dark` on `<html>`.

## Calculations (الحسابات)

- kg or g typed by the user: exact. A litre counts as a kilo and a millilitre as a gram (an approximation, and the form says so next to the field).
- Pieces and packs: the number typed × a typical weight for that food (`PIECE_BY_KEY` / `PIECE_BY_CAT` in `js/calc.js`), or 0.25 kg when the food is not in either table. Always an estimate, and the form says so.
- "I don't know": one typical piece of that food (estimate).
- Meals = kg / 0.5 (estimate). Money saved = the price the user typed.
- **جديد — توقع الهدر:** نسبة الهدر للفئة = اترمى ÷ (اترمى + اتستخدم) في آخر ٤ أسابيع،
  والتوقع = مجموع (وزن الصنف × نسبة هدر فئته) للأصناف اللي باقي لها ٧ أيام أو أقل.
- **جديد — فلوس ضاعت:** لكل صنف: سعره لو مكتوب، وإلا وزنه × سعر كيلو فئته من `js/data/impact.js`.
- **جديد — كربون:** لكل صنف: وزنه × كربون كيلو فئته من نفس الملف. الشجرة = ٦٠ كجم CO2 في السنة *في المتوسط* (EPA بتحسبها على أول ١٠ سنين من عمر شتلة)،
  والعربية = ٠٫٢٤٤ كجم CO2 لكل كيلومتر (الاتنين من EPA).

## Run the tests

```
cd tests
npm install                         # installs puppeteer-core (needs Google Chrome at /usr/bin/google-chrome; change it at the top of a script if yours is elsewhere)
node audit.mjs                      # fridge statuses, sorting, dates (Arabic + English)
node add-food-validation.mjs        # add-food form: inline errors, accepted and rejected names
node review-fixes.mjs               # undo, empty filter, check-in button, bad localStorage, yesterday's date
node layout-and-quantity.mjs        # navigation at different widths, quantity preview
node recipe-flow.mjs                # recipes page: empty state, picking ingredients, fallback recipe
node recipe-matching.mjs            # how a recipe is matched to the fridge
node donation-country.mjs           # donation page by country
node nearby-charities.mjs           # nearby charity search (fake location)
node streak.mjs                     # 7-day challenge streak
node measure-rescue.mjs              # waste dashboard numbers + donate-instead flow (Arbiter Hacks increment)
node accessibility.mjs              # headings, fonts, buttons
node ui-basics.mjs                  # search box focus, bell, language, theme, saved data
node proxy-worker.mjs               # the proxy (proxy/worker.js): origin check, rate limit, schema pass-through (no key needed)
node ai-card-proxy.mjs              # the site talking to a fake proxy (no real key, no real network)
node ai-card-file-mode.mjs          # opening index.html as a file: key box + link to the online demo
node ai-card-mock.mjs               # the AI card with a simulated Gemini answer (no key needed)
node new-cards-screenshots.mjs      # screenshots of the new cards (Arabic/English, light/dark)
node empty-states-screenshots.mjs   # screenshots of empty and calm states
node mobile-screenshots.mjs         # phone-size screenshots
GEMINI_KEY=your_key node ai-live-key.mjs   # one real call to Gemini with your own key (optional)
```

Run one script at a time. Screenshots are saved in `/tmp/`.

## Limits (honest)

- Tested in headless Chrome only (not real phones / Safari).
- Nearby charities need internet + location permission (OpenStreetMap data can be incomplete).
- Fridge data is saved in the browser (localStorage) on this device only.
- **المساعد محتاج إنترنت.** النسخة المنشورة بتشغّله من غير ما المستخدم يحط مفتاح (عن طريق السيرفر الصغير)، ولو السيرفر مش متظبط لازم مفتاح Gemini بتاعك.
- **مش PWA:** مفيش manifest ولا service worker، يعني مفيش تثبيت كتطبيق ومفيش وضع أوفلاين.
- **التوقع بيتحسن مع الوقت:** أول أسبوع هتلاقيه بيقول "لسه محتاج بيانات" لحد ما تسجل ٣ قرارات.
- **الأسعار تقديرية** وماخوذة من نومبيو في ديسمبر ٢٠٢٦، والأسعار بتتغير. لو كتبت سعر الصنف بنفسك يبقى أدق.
- **أرقام الكربون متوسطات عالمية** لكل فئة، مش حساب دقيق لصنف معين.
