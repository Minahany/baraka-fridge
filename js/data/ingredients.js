// ingredients.js - the list of foods the site knows (about 70) and the matching of a typed name to them.
// ar / en = display names, cat = category, alias = other spellings we accept (Arabic and English).
// If a real food is rejected by the form, add it here.
const ingredients = {
  tomato: { ar: 'طماطم', en: 'Tomatoes', cat: 'veg', alias: ['طماطم', 'طماطه', 'قوطه', 'tomato'] },
  potato: { ar: 'بطاطس', en: 'Potatoes', cat: 'veg', alias: ['بطاطس', 'بطاطا', 'potato'] },
  onion: { ar: 'بصل', en: 'Onion', cat: 'veg', alias: ['بصل', 'onion'] },
  garlic: { ar: 'ثوم', en: 'Garlic', cat: 'veg', alias: ['ثوم', 'garlic'] },
  pepper: { ar: 'فلفل', en: 'Peppers', cat: 'veg', alias: ['فلفل', 'pepper', 'capsicum'] },
  chili: { ar: 'فلفل حار', en: 'Chili', cat: 'veg', alias: ['حار', 'شطه', 'chili', 'chilli', 'hot pepper'] },
  zucchini: { ar: 'كوسة', en: 'Zucchini', cat: 'veg', alias: ['كوسه', 'zucchini', 'courgette'] },
  eggplant: { ar: 'باذنجان', en: 'Eggplant', cat: 'veg', alias: ['باذنجان', 'eggplant', 'aubergine'] },
  carrot: { ar: 'جزر', en: 'Carrots', cat: 'veg', alias: ['جزر', 'carrot'] },
  cucumber: { ar: 'خيار', en: 'Cucumber', cat: 'veg', alias: ['خيار', 'cucumber'] },
  lettuce: { ar: 'خس', en: 'Lettuce', cat: 'veg', alias: ['خس', 'lettuce'] },
  okra: { ar: 'بامية', en: 'Okra', cat: 'veg', alias: ['بامي', 'okra'] },
  spinach: { ar: 'سبانخ', en: 'Spinach', cat: 'veg', alias: ['سبانخ', 'spinach'] },
  molokhia: { ar: 'ملوخية', en: 'Molokhia', cat: 'veg', alias: ['ملوخي', 'molokhia', 'jute'] },
  cabbage: { ar: 'كرنب', en: 'Cabbage', cat: 'veg', alias: ['كرنب', 'ملفوف', 'cabbage'] },
  cauliflower: { ar: 'قرنبيط', en: 'Cauliflower', cat: 'veg', alias: ['قرنبيط', 'cauliflower'] },
  peas: { ar: 'بسلة', en: 'Peas', cat: 'veg', alias: ['بسله', 'peas'] },
  beans: { ar: 'فاصوليا خضراء', en: 'Green beans', cat: 'veg', alias: ['فاصوليا', 'green bean'] },
  broccoli: { ar: 'بروكلي', en: 'Broccoli', cat: 'veg', alias: ['بروكلي', 'broccoli'] },
  lemon: { ar: 'ليمون', en: 'Lemon', cat: 'fruit', alias: ['ليمون', 'lemon', 'lime'] },
  parsley: { ar: 'بقدونس', en: 'Parsley', cat: 'veg', alias: ['بقدونس', 'parsley'] },
  coriander: { ar: 'كزبرة', en: 'Coriander', cat: 'veg', alias: ['كزبره', 'coriander', 'cilantro'] },
  mint: { ar: 'نعناع', en: 'Mint', cat: 'veg', alias: ['نعناع', 'mint'] },
  dill: { ar: 'شبت', en: 'Dill', cat: 'veg', alias: ['شبت', 'dill'] },
  beet: { ar: 'بنجر', en: 'Beetroot', cat: 'veg', alias: ['بنجر', 'beet'] },
  rocket: { ar: 'جرجير', en: 'Arugula', cat: 'veg', alias: ['جرجير', 'arugula', 'rocket'] },
  pumpkin: { ar: 'قرع', en: 'Pumpkin', cat: 'veg', alias: ['قرع', 'pumpkin'] },
  rice: { ar: 'أرز', en: 'Rice', cat: 'grain', alias: ['ارز', 'رز', 'rice'] },
  pasta: { ar: 'مكرونة', en: 'Pasta', cat: 'grain', alias: ['مكرون', 'باستا', 'pasta', 'macaroni', 'spaghetti'] },
  bread: { ar: 'عيش', en: 'Bread', cat: 'grain', alias: ['عيش', 'خبز', 'توست', 'رغيف', 'bread', 'toast', 'pita'] },
  flour: { ar: 'دقيق', en: 'Flour', cat: 'grain', alias: ['دقيق', 'طحين', 'flour'] },
  vermicelli: { ar: 'شعرية', en: 'Vermicelli', cat: 'grain', alias: ['شعري', 'vermicelli'] },
  freekeh: { ar: 'فريك', en: 'Freekeh', cat: 'grain', alias: ['فريك', 'freekeh'] },
  semolina: { ar: 'سميد', en: 'Semolina', cat: 'grain', alias: ['سميد', 'semolina'] },
  oats: { ar: 'شوفان', en: 'Oats', cat: 'grain', alias: ['شوفان', 'oat'] },
  lentils: { ar: 'عدس', en: 'Lentils', cat: 'legume', alias: ['عدس', 'lentil'] },
  fava: { ar: 'فول', en: 'Fava beans', cat: 'legume', alias: ['فول', 'fava', 'ful'] },
  chickpeas: { ar: 'حمص', en: 'Chickpeas', cat: 'legume', alias: ['حمص', 'chickpea', 'hummus'] },
  whitebeans: { ar: 'فاصوليا بيضاء', en: 'White beans', cat: 'legume', alias: ['فاصوليا بيضاء', 'white bean'] },
  chicken: { ar: 'فراخ', en: 'Chicken', cat: 'chicken', alias: ['فراخ', 'دجاج', 'فرخه', 'صدور', 'chicken'] },
  beef: { ar: 'لحمة', en: 'Beef', cat: 'meat', alias: ['لحم', 'beef', 'meat', 'steak'] },
  lamb: { ar: 'ضاني', en: 'Lamb', cat: 'meat', alias: ['ضاني', 'خروف', 'lamb', 'mutton'] },
  yeast: { ar: 'خميرة', en: 'Yeast', cat: 'grain', alias: ['خميره', 'yeast'] },
  bulgur: { ar: 'برغل', en: 'Bulgur', cat: 'grain', alias: ['برغل', 'bulgur'] },
  mince: { ar: 'لحمة مفرومة', en: 'Minced meat', cat: 'meat', alias: ['مفروم', 'كفته', 'mince', 'ground'] },
  liver: { ar: 'كبدة', en: 'Liver', cat: 'meat', alias: ['كبد', 'liver'] },
  sausage: { ar: 'سجق', en: 'Sausage', cat: 'meat', alias: ['سجق', 'sausage'] },
  fish: { ar: 'سمك', en: 'Fish', cat: 'fish', alias: ['سمك', 'fish', 'bolti', 'tilapia'] },
  shrimp: { ar: 'جمبري', en: 'Shrimp', cat: 'fish', alias: ['جمبري', 'shrimp', 'prawn'] },
  tuna: { ar: 'تونة', en: 'Tuna', cat: 'fish', alias: ['تونه', 'tuna'] },
  egg: { ar: 'بيض', en: 'Eggs', cat: 'egg', alias: ['بيض', 'egg'] },
  milk: { ar: 'لبن', en: 'Milk', cat: 'dairy', alias: ['لبن', 'حليب', 'milk'] },
  yogurt: { ar: 'زبادي', en: 'Yogurt', cat: 'dairy', alias: ['زبادي', 'رايب', 'yogurt', 'yoghurt'] },
  cheese: { ar: 'جبنة', en: 'Cheese', cat: 'dairy', alias: ['جبن', 'cheese', 'feta', 'cottage'] },
  butter: { ar: 'زبدة', en: 'Butter', cat: 'dairy', alias: ['زبد', 'سمن', 'butter', 'ghee'] },
  cream: { ar: 'قشطة', en: 'Cream', cat: 'dairy', alias: ['قشطه', 'كريمه', 'cream'] },
  tahini: { ar: 'طحينة', en: 'Tahini', cat: 'other', alias: ['طحينه', 'tahini'] },
  sugar: { ar: 'سكر', en: 'Sugar', cat: 'other', alias: ['سكر', 'sugar'] },
  honey: { ar: 'عسل', en: 'Honey', cat: 'other', alias: ['عسل', 'honey'] },
  dates: { ar: 'بلح', en: 'Dates', cat: 'fruit', alias: ['بلح', 'تمر', 'date'] },
  banana: { ar: 'موز', en: 'Bananas', cat: 'fruit', alias: ['موز', 'banana'] },
  apple: { ar: 'تفاح', en: 'Apples', cat: 'fruit', alias: ['تفاح', 'apple'] },
  orange: { ar: 'برتقال', en: 'Oranges', cat: 'fruit', alias: ['برتقال', 'orange'] },
  mango: { ar: 'مانجو', en: 'Mango', cat: 'fruit', alias: ['مانجو', 'mango'] },
  strawberry: { ar: 'فراولة', en: 'Strawberries', cat: 'fruit', alias: ['فراول', 'strawberr'] },
  nuts: { ar: 'مكسرات', en: 'Nuts', cat: 'other', alias: ['مكسرات', 'لوز', 'فول سوداني', 'nut', 'almond', 'peanut'] },
  // اتضافوا ٢١ ديسمبر ٢٠٢٦: حاجات الفاتورة المصرية العادية اللي كانت ناقصة
  oil: { ar: 'زيت', en: 'Cooking oil', cat: 'other', alias: ['زيت', 'زيت عافية', 'زيت ذرة', 'زيت دوار الشمس', 'oil', 'sunflower oil'] },
  oliveoil: { ar: 'زيت زيتون', en: 'Olive oil', cat: 'other', alias: ['زيت زيتون', 'زيتون زيت', 'olive oil'] },
  ghee: { ar: 'سمنة', en: 'Ghee', cat: 'dairy', alias: ['سمنه', 'سمن بلدي', 'ghee'] },
  biscuits: { ar: 'بسكويت', en: 'Biscuits', cat: 'other', alias: ['بسكوت', 'بسكويت', 'بسكوته', 'biscuit', 'cookie', 'cracker'] },
  simit: { ar: 'سميط', en: 'Simit bread', cat: 'grain', alias: ['سميط', 'سميت', 'simit'] },
  sugar: { ar: 'سكر', en: 'Sugar', cat: 'other', alias: ['سكر', 'sugar'] },
  salt: { ar: 'ملح', en: 'Salt', cat: 'other', alias: ['ملح', 'salt'] },
  tea: { ar: 'شاي', en: 'Tea', cat: 'other', alias: ['شاي', 'شاى', 'tea'] },
  coffee: { ar: 'قهوة', en: 'Coffee', cat: 'other', alias: ['قهوه', 'بن', 'نسكافيه', 'coffee', 'nescafe'] },
  honey: { ar: 'عسل', en: 'Honey', cat: 'other', alias: ['عسل', 'عسل نحل', 'honey'] },
  jam: { ar: 'مربى', en: 'Jam', cat: 'other', alias: ['مربي', 'جام', 'jam'] },
  juice: { ar: 'عصير', en: 'Juice', cat: 'fruit', alias: ['عصير', 'جوافه', 'مانجا', 'juice'] },
  tomato_paste: { ar: 'صلصة', en: 'Tomato paste', cat: 'veg', alias: ['صلصه', 'معجون طماطم', 'tomato paste', 'paste'] },
  tuna_can: { ar: 'تونة معلبة', en: 'Canned tuna', cat: 'fish', alias: ['تونة معلبة', 'canned tuna'] },
  powder_milk: { ar: 'لبن بودرة', en: 'Milk powder', cat: 'dairy', alias: ['لبن بودره', 'حليب بودرة', 'milk powder'] },
  rice_pack: { ar: 'أرز معبأ', en: 'Packed rice', cat: 'grain', alias: ['ارز معبا', 'rice pack'] },
  water: { ar: 'مياه', en: 'Bottled water', cat: 'other', alias: ['مياه', 'ميه', 'مياه معدنية', 'water'] },
}
const catNames = {
  veg: ['خضار', 'Vegetables'], grain: ['أرز ومكرونة وعيش', 'Rice, pasta & bread'], legume: ['بقوليات', 'Legumes'], meat: ['لحوم', 'Meat'], chicken: ['فراخ', 'Chicken'], fish: ['سمك', 'Fish'], egg: ['بيض', 'Eggs'], dairy: ['ألبان', 'Dairy'], fruit: ['فاكهة', 'Fruit'], other: ['أخرى', 'Other'],
}
const norm = (s) => s.toLowerCase().replace(/[\u064B-\u065F\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim()
// Match a typed name to ingredient keys. Whole words only (after removing the Arabic "ال"), so a nonsense word
// that merely contains a short alias (like "كرز" containing "رز") does not match.
function keysForName(name) {
  const n = norm(name).trim()
  if (n.length < 2) return []
  const tokens = n.split(/[\s,،.+/-]+/).filter(Boolean).map((t) => (t.startsWith('ال') && t.length > 3 ? t.slice(2) : t))
  return Object.entries(ingredients)
    .filter(([, v]) => v.alias.some((a) => {
      const x = norm(a)
      if (x.includes(' ')) return n.includes(x)
      return tokens.some((t) => t === x || (x.length >= 3 && t.startsWith(x)) || (t.length >= 3 && x.startsWith(t) && t.length >= x.length - 2))
    }))
    .map(([k]) => k)
}
