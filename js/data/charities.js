// charities.js - charity lists and the code that finds charities near the user.
// We only connect the donor to the charity. Nothing about the user's location is stored.

// Well-known Egyptian charities (official donation pages)
const charities = [
  { ar: 'بنك الطعام المصري', en: 'Egyptian Food Bank', url: 'https://www.efb.eg/ar/donate-now', descAr: 'تبرّع من صفحة التبرع الرسمية.', descEn: 'Donate from the official donation page.' },
  { ar: 'جمعية رسالة', en: 'Resala Charity', url: 'https://resala.org/donations/', descAr: 'تبرّع من صفحة التبرعات الرسمية.', descEn: 'Donate from the official donations page.' },
  { ar: 'جمعية الأورمان', en: 'Dar Al-Orman', url: 'https://www.dar-alorman.com/donate', descAr: 'تبرّع من صفحة التبرع الرسمية.', descEn: 'Donate from the official donation page.' },
  { ar: 'مؤسسة مصر الخير', en: 'Misr El Kheir Foundation', url: 'https://mekeg.org/ar/donations/products', descAr: 'تبرّع من صفحة التبرعات الرسمية.', descEn: 'Donate from the official donations page.' },
];

// Well-known Saudi charities
const saudiCharities = [
  { ar: 'جمعية بنك الطعام السعودي (إطعام)', en: 'Saudi Food Bank (Etaam)', url: 'https://etaam.org.sa/', descAr: 'بنك الطعام الرسمي في السعودية.', descEn: 'The official food bank of Saudi Arabia.' },
  { ar: 'منصة إحسان', en: 'Ehsan Platform', url: 'https://ehsan.sa/', descAr: 'المنصة الوطنية للعمل الخيري.', descEn: 'The national platform for charitable work.' },
  { ar: 'منصة سهم - مركز الملك سلمان للإغاثة', en: 'Sahem - KSrelief', url: 'https://sahem.ksrelief.org/', descAr: 'منصة التبرع الرسمية لمركز الملك سلمان.', descEn: 'The official donation platform of King Salman Relief Center.' },
];

// Free OpenStreetMap (Overpass) servers. We ask all of them at the same time and keep
// the first one that answers with real JSON, so one slow server no longer holds up the page.
// Each server is dropped after 12 seconds, so one radius costs at most 12 s.
// Tested Dec 5 2026: overpass-api.de is the one that answers most often for Egypt.
// The two mirrors still reply, but with an error page instead of JSON while their
// database is down, so an answer that is not Overpass JSON is skipped.
const OVERPASS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
const OVERPASS_TIMEOUT = 12000; // a single server gets 12 s, then we stop waiting for it

// Distance in km between two points on the earth (haversine formula)
function distKm(lat1, lon1, lat2, lon2) {
  const rad = (x) => (x * Math.PI) / 180;
  const h = Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2 - lon1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

// Ask one server. It fails when it is too slow, when it answers with an error code,
// or when the answer is not Overpass JSON (that is what the two mirrors send while their database is down).
async function askOverpass(host, query) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), OVERPASS_TIMEOUT);
  try {
    const res = await fetch(host, {
      method: 'POST',
      body: 'data=' + encodeURIComponent(query),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (!data || !Array.isArray(data.elements)) throw new Error('not an Overpass answer');
    return data;
  } finally {
    clearTimeout(timer);
  }
}

// Ask every server at the same time and take the first usable answer.
// The slowest server no longer decides how long the user waits: the search costs
// at most OVERPASS_TIMEOUT per radius instead of 25 s per server in turn.
function askAllOverpass(query) {
  return new Promise((resolve, reject) => {
    let left = OVERPASS.length;
    let lastError = null;
    let settled = false;
    OVERPASS.forEach((host) => {
      askOverpass(host, query).then((data) => {
        if (settled) return;
        settled = true;
        resolve(data);
      }, (err) => {
        lastError = err;
        left -= 1;
        if (!settled && left === 0) {
          settled = true;
          reject(lastError);
        }
      });
    });
  });
}

// Ask OpenStreetMap for charities / food banks around (lat, lon) inside radius meters.
// Returns a list of places sorted by distance (nearest first).
async function fetchCharities(lat, lon, radius) {
  const around = `(around:${radius},${lat},${lon})`;
  // The tags charities are actually mapped with on OpenStreetMap: social facilities,
  // charity / NGO / association offices, and charity shops.
  // (amenity=charity is not a real OSM tag, so it was dropped.)
  const query = `[out:json][timeout:12];(nwr${around}[amenity=social_facility];nwr${around}[office~"^(charity|ngo|association)$"];nwr${around}[shop=charity];);out center tags 120;`;
  const data = await askAllOverpass(query);
  const seen = new Set();
  const out = [];
  for (const e of data.elements || []) {
    const t = e.tags || {};
    const name = t['name:ar'] || t.name || t['name:en'];
    const plat = e.lat ?? (e.center && e.center.lat);
    const plon = e.lon ?? (e.center && e.center.lon);
    if (!name || plat == null || plon == null) continue; // skip places without a name or position
    const key = name + Math.round(plat * 1000) + Math.round(plon * 1000);
    if (seen.has(key)) continue; // skip duplicates
    seen.add(key);
    // website of the place if it has one, otherwise a link to its page on the map
    let site = t.website || t['contact:website'] || t.url || '';
    if (site && !/^https?:\/\//i.test(site)) site = 'https://' + site;
    if (site && !/^https?:\/\/[^\s]+\.[^\s]+/i.test(site)) site = '';
    const mapUrl = `https://www.openstreetmap.org/${e.type}/${e.id}`;
    out.push({
      id: `${e.type}${e.id}`,
      name: t['name:ar'] && t.name && t.name !== t['name:ar'] ? `${t['name:ar']} - ${t.name}` : name,
      kind: t.social_facility === 'food_bank' || t.social_facility === 'soup_kitchen' ? 'food' : 'charity',
      dist: distKm(lat, lon, plat, plon),
      url: site || mapUrl,
      hasSite: !!site,
      addr: [t['addr:street'], t['addr:city']].filter(Boolean).join('، '),
    });
  }
  return out.sort((a, b) => a.dist - b.dist).slice(0, 24);
}

// ---- Which country is the user in? (done inside the browser, nothing is sent) ----
// Rough outlines of Egypt and Saudi Arabia as [lat, lon] points. Good for cities, not exact at borders.
const POLY = {
  EG: [[31.7, 25.0], [31.3, 34.3], [29.55, 34.95], [28.0, 34.7], [25.0, 35.3], [22.0, 36.95], [22.0, 25.0]],
  SA: [[32.15, 39.25], [31.0, 37.2], [29.3, 36.0], [29.3, 34.9], [27.5, 35.0], [25.0, 37.0], [22.0, 38.6], [21.0, 39.4], [16.4, 42.6], [17.4, 43.9], [17.7, 46.0], [19.0, 47.0], [17.5, 49.0], [18.2, 51.5], [19.0, 52.0], [22.6, 55.2], [24.1, 51.6], [24.7, 51.0], [26.2, 50.45], [27.0, 50.0], [28.6, 48.8], [29.1, 48.1], [29.1, 44.7], [31.0, 39.2]],
};

// Is the point inside the polygon? (ray casting: count how many edges a line from the point crosses)
function inPoly(lat, lon, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [yi, xi] = poly[i];
    const [yj, xj] = poly[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Returns 'EG', 'SA' or 'other'
function countryOf(lat, lon) {
  if (inPoly(lat, lon, POLY.EG)) return 'EG';
  if (inPoly(lat, lon, POLY.SA)) return 'SA';
  return 'other';
}
