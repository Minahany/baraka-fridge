// pages/recipes.js - recipes from the fridge items.
// 1) the user ticks ingredients  2) we find the library recipes that use them  3) we show the best one
// + a searchable library of all recipes. The recipes are stored in data/recipes.js, so no server is needed for them.

// Library categories (for the filter buttons): [ar, en]
const RECIPE_CATS = {
  veg: ['خضار', 'Vegetables'], rice: ['أرز', 'Rice'], pasta: ['مكرونة', 'Pasta'], meat: ['لحوم', 'Meat'], chicken: ['فراخ', 'Chicken'],
  fish: ['سمك', 'Fish'], egg: ['بيض', 'Eggs'], legume: ['بقوليات', 'Legumes'], soup: ['شوربة', 'Soups'], bread: ['عيش وساندوتشات', 'Bread & sandwiches'],
  dairy: ['ألبان', 'Dairy'], dessert: ['حلويات ومشروبات', 'Desserts & drinks'], other: ['سلطات وأخرى', 'Salads & more'],
};

// Step 1 + 2: from the ticked fridge items to ingredient keys, then score every recipe by how many of its ingredients we have
function matchRecipes() {
  const r = state.recipe;
  const chosen = state.foods.filter((food) => r.selected.includes(food.id));
  const keys = new Set();
  chosen.forEach((food) => {
    keysForName(food.name).forEach((k) => keys.add(k));
    if (food.key && FOOD_NAMES[food.key]) FOOD_NAMES[food.key].forEach((nm) => keysForName(nm).forEach((k) => keys.add(k)));
  });
  const matches = recipes
    .map((rec, i) => { const hit = rec.keys.filter((k) => keys.has(k)).length; return { i, hit, ratio: hit / rec.keys.length }; })
    .filter((x) => x.hit > 0)                                   // at least one ingredient in common
    .sort((a, b) => b.hit - a.hit || b.ratio - a.ratio);        // most matches first
  // most common category among the ingredients (used only for the flexible fallback recipe)
  const count = {};
  keys.forEach((k) => { const c = ingredients[k].cat; count[c] = (count[c] || 0) + 1; });
  const top = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
  return { userKeys: keys, matches, fallbackCat: top ? top[0] : 'veg' };
}

// The recipe card on the right side
function recipeCardHtml(m) {
  const r = state.recipe;
  const hasSelection = r.selected.length > 0;
  const current = r.pick !== null ? recipes[r.pick] : m.matches.length ? recipes[m.matches[0].i] : null;
  // Flexible fallback recipe: ONLY when at least one ingredient is recognized and no library recipe matched.
  // Nonsense words never reach this (they have no keys), so they never produce a recipe.
  const fb = fallbacks[m.fallbackCat] || fallbacks.veg;
  const isFallback = hasSelection && m.userKeys.size > 0 && !current;
  const view = current || (isFallback ? { ...fb, cat: 'fallback', keys: [] } : null);

  if (!view) {
    return `<div class="recipe-placeholder"><div>${icon('utensils', 48)}</div><h2>${l('وصفتك هتظهر هنا', 'Your recipe will appear here')}</h2><p>${l('اختار مكوّن واحد على الأقل وهتظهر الوصفة', 'Select at least one ingredient and the recipe shows up')}</p></div>`;
  }
  const ar = state.lang === 'ar';
  const badge = isFallback ? l('وصفة مرنة حسب نوع مكوناتك', 'Flexible recipe for your ingredient type') : r.pick !== null ? l('من مكتبة الوصفات', 'From the library') : l('أنسب وصفة لتلاجتك', 'Best match for your fridge');
  const chips = view.keys.length > 0 ? `<div class="ing-chips" aria-label="${l('المكونات الأساسية', 'Main ingredients')}"><small>${l('المكونات الأساسية:', 'Main ingredients:')}</small>${view.keys.map((k) => `<span class="${m.userKeys.has(k) ? 'have' : ''}">${m.userKeys.has(k) ? '✓ ' : ''}${ar ? ingredients[k].ar : ingredients[k].en}</span>`).join('')}</div>` : '';
  const ing = (ar ? view.ingAr : view.ingEn).map((it) => `<li>${esc(recipeDigits(it))}</li>`).join('');
  const steps = (ar ? view.stepsAr : view.stepsEn).map((s, i) => `<li><b>${n(i + 1)}</b>${esc(recipeDigits(s))}</li>`).join('');
  const others = r.pick === null && m.matches.length > 1
    ? `<div class="more-matches"><h4>${l('وصفات تانية مناسبة', 'Other matches')}</h4><div>${m.matches.slice(1, 7).map((x) => `<button data-act="open-recipe" data-i="${x.i}">${ar ? recipes[x.i].ar : recipes[x.i].en}</button>`).join('')}</div></div>` : '';
  const back = r.pick !== null ? `<button class="link-button" data-act="recipe-back">${l('ارجع لأنسب وصفة', 'Back to best match')}</button>` : '';
  return card('generated-recipe', `
    <div class="recipe-body">
      <span class="recipe-badge">${icon('utensils', 14)} ${badge}</span>${view.country ? `<span class="recipe-badge country-badge">${COUNTRIES[view.country][ar ? 0 : 1]}</span>` : ''}
      <h2>${ar ? view.ar : view.en}</h2>
      <p class="sub-title" dir="${ar ? 'ltr' : 'rtl'}">${ar ? view.en : view.ar}</p>
      <div class="recipe-meta"><span>${icon('clock', 16)}${l(`${n(view.mins)} دقيقة`, `${view.mins} minutes`)}</span><span>${icon('utensils', 16)}${l(`تكفي ${n(view.serves)}`, `Serves ${view.serves}`)}</span></div>
      ${chips}
      <h4 class="rec-h">${l('المكونات', 'Ingredients')}</h4>
      <ul class="ing-list">${ing}</ul>
      <h4 class="rec-h">${l('طريقة التحضير', 'Method')}</h4>
      ${isFallback ? `<p class="muted fb-note">${l('مفيش وصفة بنفس المكونات، فده اقتراح عام تقدر تغيّر فيه حسب الموجود.', 'No recipe uses exactly these, so here is a general idea you can adapt.')}</p>` : ''}
      <ol>${steps}</ol>
      ${others}${back}
    </div>`);
}

// The library grid under the page (changes when the user searches / filters / presses "show more")
const idx0 = () => (state.lang === 'ar' ? 0 : 1); // 0 = Arabic name, 1 = English name
function libraryHtml() {
  const r = state.recipe;
  const q = norm(r.query);
  const ar = state.lang === 'ar';
  const list = recipes.map((rec, i) => ({ rec, i })).filter(({ rec }) => (r.libCat === 'all' || rec.cat === r.libCat) && (r.country === 'all' || rec.country === r.country) && (!q || norm(rec.ar).includes(q) || rec.en.toLowerCase().includes(q)));
  const cards = list.slice(0, r.shown).map(({ rec, i }) => `<button class="lib-card" data-act="open-recipe" data-i="${i}"><b>${ar ? rec.ar : rec.en}</b><small>${ar ? rec.en : rec.ar}</small><em class="lib-country">${COUNTRIES[rec.country][idx0()]}</em><span>${icon('clock', 14)}${l(`${n(rec.mins)} دقيقة`, `${rec.mins} min`)}</span></button>`).join('');
  return `<div class="lib-grid">${cards}</div>
    ${list.length ? '' : `<p class="muted">${l('مفيش نتايج.', 'No results.')}</p>`}
    ${list.length > r.shown ? `<button class="secondary-button lib-more" data-act="lib-more">${l('اعرض أكتر', 'Show more')}</button>` : ''}`;
}

function pageRecipes() {
  const r = state.recipe;
  const m = matchRecipes();
  const idx = state.lang === 'ar' ? 0 : 1;
  const foods = sortedFoods();
  const ingredientRows = foods.length ? foods.map((food) => {
    const status = statusFor(food);
    const on = r.selected.includes(food.id);
    return `<label class="${on ? 'checked' : ''}"><input type="checkbox" data-change="toggle-ing" data-id="${food.id}" ${on ? 'checked' : ''}><span class="custom-check">${icon('check', 14)}</span><span><b>${esc(displayName(food))}</b><small>${quantityText(food)}</small></span><em class="${status.color}">${status.label}</em></label>`;
  }).join('') : `<p class="muted">${l('ضيف أكل لتلاجتك الأول.', 'Add food to your fridge first.')} <button class="link-button" data-act="go" data-page="fridge">${l('روح للتلاجة', 'Go to fridge')}</button></p>`;
  const catButtons = Object.entries(RECIPE_CATS).map(([k, v]) => `<button class="${r.libCat === k ? 'on' : ''}" data-act="lib-cat" data-v="${k}">${v[idx]}</button>`).join('');

  const countryButtons = Object.entries(COUNTRIES).map(([k, v]) => `<button class="${r.country === k ? 'on' : ''}" data-act="lib-country" data-v="${k}">${v[idx]} <small>${n(recipes.filter((x) => x.country === k).length)}</small></button>`).join('');

  return `
  <div class="page">
    ${pageHead(l('اطبخ بالموجود', 'Cook with what you have'), l('وصفات جاهزة من تلاجتك', 'Ready recipes from your fridge'), l(`اختار المكونات، وهنعرض لك أنسب وصفة من ${n(recipes.length)} وصفة من ${n(Object.keys(COUNTRIES).length)} مطبخ حول العالم، من غير إنترنت.`, `Pick your ingredients and we show the best match from ${recipes.length} recipes from ${Object.keys(COUNTRIES).length} cuisines, no internet needed.`))}
    ${aiCardHtml()}
    <div class="recipe-layout">
      ${card('ingredient-panel', `
        <div class="panel-title"><span>${icon('utensils')}</span><div><h2>${l('اختار مكوناتك', 'Pick your ingredients')}</h2><p>${l('مرتبة حسب تاريخ الصلاحية', 'Sorted by expiry date')}</p></div></div>
        <div class="ingredient-list">${ingredientRows}</div>
        <button class="primary-button full" data-act="show-recipe" ${foods.length ? '' : 'disabled'}>${icon('utensils')} ${l('اعرض الوصفة المناسبة', 'Show matching recipe')}</button>
        <small class="recipe-note">${l('كل الوصفات محفوظة داخل الموقع نفسه', 'All recipes are stored inside the site itself')}</small>`)}
      <div class="recipe-result" id="recipe-result">${recipeCardHtml(m)}</div>
    </div>
    <div class="backup-section">
      <div class="section-title inline"><div><span>${l('من مكتبة بركة', 'From the Baraka library')}</span><h2>${l('مكتبة الوصفات', 'Recipe library')}</h2></div><small>${l(`${n(recipes.length)} وصفة`, `${recipes.length} recipes`)}</small></div>
      <div class="lib-tools">
        <input class="lib-search" data-input="lib-search" value="${esc(r.query)}" placeholder="${l('ابحث عن أكلة...', 'Search for a dish...')}" aria-label="${l('بحث', 'Search')}">
        <div class="lib-cats">
          <button class="${r.libCat === 'all' ? 'on' : ''}" data-act="lib-cat" data-v="all">${l('الكل', 'All')}</button>${catButtons}
        </div>
      </div>
      <div class="lib-cats lib-countries" aria-label="${l('الدولة', 'Country')}"><button class="${r.country === 'all' ? 'on' : ''}" data-act="lib-country" data-v="all">${l('كل الدول', 'All countries')}</button>${countryButtons}</div>
      <div id="lib-results">${libraryHtml()}</div>
    </div>
  </div>`;
}

const scrollToRecipe = () => { const el = document.getElementById('recipe-result'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

// ticking / unticking an ingredient (also goes back to the best match)
CHANGES['toggle-ing'] = (el) => {
  const id = Number(el.dataset.id);
  const r = state.recipe;
  r.selected = r.selected.includes(id) ? r.selected.filter((x) => x !== id) : [...r.selected, id];
  r.pick = null;
  renderApp();
};
ACTIONS['show-recipe'] = () => {
  if (!state.recipe.selected.length) return notify(l('اختار مكوّن واحد على الأقل', 'Pick at least one ingredient'));
  state.recipe.pick = null;
  renderApp();
  scrollToRecipe();
};
ACTIONS['open-recipe'] = (el) => { state.recipe.pick = Number(el.dataset.i); renderApp(); setTimeout(scrollToRecipe, 30); };
ACTIONS['recipe-back'] = () => { state.recipe.pick = null; renderApp(); };
ACTIONS['lib-cat'] = (el) => { state.recipe.libCat = el.dataset.v; state.recipe.shown = 12; renderApp(); };
ACTIONS['lib-country'] = (el) => { state.recipe.country = el.dataset.v; state.recipe.shown = 12; renderApp(); };
ACTIONS['lib-more'] = () => { state.recipe.shown += 12; renderApp(); };
// typing in the search box: only the grid is redrawn, so the cursor stays in the box
INPUTS['lib-search'] = (el) => {
  state.recipe.query = el.value;
  state.recipe.shown = 12;
  document.getElementById('lib-results').innerHTML = libraryHtml();
};
