// calc.js - the formulas of the site: how much a food weighs, and the impact numbers.
// Weights typed by the user (kg or g) are EXACT. "I don't know" uses a typical piece weight = an ESTIMATE.

// أرقام تقديرية (مش منشورة): بنستخدمها بس لما المستخدم يقول "مش عارف الكمية".
// مكتوب جنبها في الصفحات إنها تقدير، ومفيش مصدر علمي ليها.
const PIECE_KG = 0.25; // تقدير: وزن القطعة الواحدة لما منعرفش نوعها
const MEAL_KG = 0.5;   // تقدير: الوجبة الواحدة حوالي ٠٫٥ كجم أكل

// The units a person can pick, in the order they are offered (the add form and every scan row use this list)
const MANUAL_UNITS = ['kg', 'g', 'liter', 'ml', 'pcs', 'pack'];

// How many kg one unit counts as. kg and g are exact. A litre counts as a kilo (an approximation,
// said plainly next to the field). A piece uses the weight of that food below; a pack uses the
// rough per-item estimate, because a pack of rice and a pack of cheese are not the same weight.
const UNIT_KG = { kg: 1, g: 0.001, liter: 1, ml: 0.001, pcs: PIECE_KG, pack: PIECE_KG, auto: PIECE_KG };
const UNIT_NAMES = {
  kg: ['كجم', 'kg'], g: ['جم', 'g'], liter: ['لتر', 'L'], ml: ['مل', 'ml'],
  pcs: ['حبات', 'pcs'], pack: ['علب/عبوات', 'packs'], auto: ['مش عارف الكمية', "I don't know"],
};

// Typical weight (kg) of ONE piece, by ingredient key. Used only for "I don't know".
const PIECE_BY_KEY = { tomato: 0.12, potato: 0.2, onion: 0.15, garlic: 0.05, pepper: 0.15, zucchini: 0.2, eggplant: 0.3, carrot: 0.08, cucumber: 0.15, lemon: 0.1, beet: 0.2, lettuce: 0.4, cabbage: 1, cauliflower: 0.8, pumpkin: 1.5,
  // sold by the piece, so "5 pieces" has to come out as a believable weight
  simit: 0.09, bread: 0.5, egg: 0.06, apple: 0.18, orange: 0.15, banana: 0.12, mango: 0.3 };
// ... and by category when the key is not in the table above
const PIECE_BY_CAT = { egg: 0.06, fruit: 0.15, veg: 0.15, chicken: 0.9, fish: 0.4 };

// Returns [kg of one piece, true if the weight comes from our table (still an estimate)]
function pieceKg(name) {
  const keys = keysForName(name);
  for (const k of keys) if (PIECE_BY_KEY[k]) return [PIECE_BY_KEY[k], true];
  for (const k of keys) {
    const cat = ingredients[k] && ingredients[k].cat;
    if (cat && PIECE_BY_CAT[cat]) return [PIECE_BY_CAT[cat], true];
  }
  return [PIECE_KG, false];
}

// وزن العلبة/الكرتونة/الباكيت: المستخدم يقدر يقول وزن العلبة الواحدة بالكجم.
// علبة لبن وعلبة رز مش نفس الوزن، فالسكوت مش خيار. لو مكتبهاش، بنستخدم تقدير
// ٠٫٢٥ كجم للعلبة، والواجهة بتقول إنه تقدير — زي تواريخ التقدير بالظبط.
const PACK_DEFAULT_KG = PIECE_KG;
const packKgOf = (food) => {
  const v = Number(food && food.packKg);
  return Number.isFinite(v) && v > 0 ? v : null; // null = مفيش وزن مكتوب، يبقى تقدير
};

// Weight of a fridge item in kg.  food.qty = [amount, unit]
function foodKg(food) {
  if (!food.qty) return PIECE_KG;
  const [amount, unit] = food.qty;
  if (unit === 'pcs' || unit === 'auto') return round3(amount * pieceKg(food.name)[0]);
  if (unit === 'pack') return round3(amount * (packKgOf(food) || PACK_DEFAULT_KG));
  return round3(amount * (UNIT_KG[unit] ?? PIECE_KG));
}

// Names of the 4 starter-era foods (old saved data may use a key instead of a name)
const FOOD_NAMES = { tomato: ['طماطم', 'Tomatoes'], milk: ['لبن', 'Milk'], pepper: ['فلفل أخضر', 'Green pepper'], cheese: ['جبنة بيضاء', 'White cheese'] };
const displayName = (food) => (food.key && FOOD_NAMES[food.key] ? FOOD_NAMES[food.key][state.lang === 'ar' ? 0 : 1] : food.name);

// Text shown for the amount: "2 كجم" or "≈ 0.25 كجم (تقدير)"
function quantityText(food) {
  if (!food.qty) return food.quantity;
  if (food.qty[1] === 'auto') return `≈ ${n(foodKg(food), 2)} ${l('كجم (تقدير)', 'kg (estimate)')}`;
  const amount = food.qty[0];
  return `${n(amount, Number.isInteger(amount) ? 0 : 2)} ${UNIT_NAMES[food.qty[1]][state.lang === 'ar' ? 0 : 1]}`;
}

// Colour + label of the status pill: red (<= 1 day), yellow (<= 3 days), green
// لون + نص + أيقونة: الحالة عمرها ما بتوصل باللون لوحده (مهم لعمى الألوان وللقارئ الشاشي)
function statusFor(food) {
  const days = daysLeft(food.expiry);
  if (days <= 1) {
    return {
      color: 'red',
      icon: 'bell',
      label: days < 0 ? l('انتهت الصلاحية', 'Expired') : days === 0 ? l('هيبوظ النهارده', 'Spoils today') : l('هيبوظ بكرة', 'Spoils tomorrow'),
    };
  }
  const label = state.lang === 'ar' ? `فاضل ${dayWord(days)}` : `${dayWord(days)} left`;
  return { color: days <= 3 ? 'yellow' : 'green', icon: days <= 3 ? 'clock' : 'check', label };
}
