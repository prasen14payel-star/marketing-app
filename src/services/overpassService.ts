/**
 * Free OpenStreetMap Nominatim + Overpass API helper for instant local business discovery.
 * Prioritizes real publicly tagged phone / contact:phone / contact:mobile / contact:whatsapp numbers.
 * Zero API keys or paid billing required. Safe to run in both Node.js (server) and browser.
 */

export interface OverpassDiscoveredLead {
  id: string;
  name: string;
  category: string;
  address: string;
  phone: string;
  sourceMode: string;
}

const BANNED_NUMBERS = new Set([
  '9876543210',
  '1234567890',
  '9876500000',
  '9999999999',
  '8888888888',
  '7777777777',
  '6666666666',
  '9123456789',
  '8123456789',
  '9012345678',
  '0000000000',
  '1111111111',
  '2222222222',
  '3333333333',
  '4444444444',
  '5555555555',
]);

function isClean10DigitCandidate(digits: string, allowLandline: boolean): boolean {
  if (!/^\d{10}$/.test(digits)) return false;
  if (allowLandline) {
    if (!/^[1-9]\d{9}$/.test(digits)) return false;
  } else {
    if (!/^[6-9]\d{9}$/.test(digits)) return false;
  }
  if (/^(\d)\1{9}$/.test(digits)) return false;
  if (/^[1-9]0{9}$/.test(digits)) return false;
  if (/^(\d{2})\1{4}$/.test(digits)) return false;
  if (BANNED_NUMBERS.has(digits)) return false;
  if (digits.includes('1234567') || digits.includes('9876543')) return false;
  return true;
}

function normalizeSegmentTo10Digits(segment: string): string {
  let digits = segment.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0091') && digits.length >= 14) {
    digits = digits.slice(4);
  } else if (digits.startsWith('91') && digits.length === 12) {
    digits = digits.slice(2);
  }
  while (digits.startsWith('0') && digits.length > 10) {
    digits = digits.slice(1);
  }
  if (digits.length > 10 && digits.startsWith('91')) {
    const tail = digits.slice(2);
    if (tail.length === 10) digits = tail;
  }
  return digits.length === 10 ? digits : '';
}

/**
 * Extracts a real, publicly listed 10-digit Indian phone number (mobile starting 6-9 preferred,
 * or 10-digit Indian STD+landline such as 332552XXXX) from free-form text or OSM tags.
 */
export function isVerifiedRealIndianMobile(raw: string): string {
  const input = String(raw || '').trim();
  if (!input) return '';

  // Split multi-number fields like "+91 98300 12345 / 033-2552-1234" safely
  const segments = input
    .split(/[,;/|\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  // Also check regex matches inside unseparated strings
  const regexMatches =
    input.match(/(?:(?:\+?91|0091|0)[\s.-]*)?\d[\d\s.-]{8,14}\d/g) ?? [];
  const candidates = [...segments, ...regexMatches];

  // Pass 1: Prefer valid 10-digit Indian mobile numbers (starts 6, 7, 8, or 9)
  for (const seg of candidates) {
    const norm = normalizeSegmentTo10Digits(seg);
    if (norm && isClean10DigitCandidate(norm, false)) {
      return norm;
    }
  }

  // Pass 2: Fallback to valid 10-digit Indian STD landline numbers (e.g. 033-2552-1234 -> 3325521234)
  for (const seg of candidates) {
    const norm = normalizeSegmentTo10Digits(seg);
    if (norm && isClean10DigitCandidate(norm, true)) {
      return norm;
    }
  }

  return '';
}

function mapCategoryToOsmFilters(category: string): string[] {
  const lower = category.toLowerCase();
  if (/coaching|tuition|computer|school|college|student|teacher|institute|academy|education|training/.test(lower)) {
    return [
      '["amenity"~"school|college|university|training|coaching|library"]',
      '["office"~"educational_institution|it|company"]',
      '["shop"~"computer|books"]',
    ];
  }
  if (/doctor|clinic|pharmacy|health|medical|dental|hospital/.test(lower)) {
    return [
      '["amenity"~"clinic|doctors|hospital|pharmacy|dentist"]',
      '["healthcare"]',
    ];
  }
  if (/restaurant|cafe|sweet|food|bakery/.test(lower)) {
    return ['["amenity"~"restaurant|cafe|fast_food|ice_cream"]', '["shop"~"bakery|confectionery|pastry"]'];
  }
  if (/salon|beauty|gym|fitness/.test(lower)) {
    return ['["shop"~"beauty|hairdresser|cosmetics"]', '["leisure"~"fitness_centre|sports_centre"]'];
  }
  if (/electronics|mobile|phone|laptop|repair/.test(lower)) {
    return ['["shop"~"electronics|mobile_phone|computer|appliance"]'];
  }
  if (/garments|fashion|boutique|cloth|saree|jewel/.test(lower)) {
    return ['["shop"~"clothes|boutique|fashion|jewelry|tailor|fabric"]'];
  }
  if (/real estate|property|dealer|builder/.test(lower)) {
    return ['["office"~"estate_agent|architect|construction"]', '["shop"~"hardware"]'];
  }
  if (/stock|trader|finance|bank|ca |account|tax|startup/.test(lower)) {
    return ['["office"~"financial|accountant|company|insurance|lawyer"]', '["amenity"~"bank"]'];
  }
  if (/ngo|social/.test(lower)) {
    return ['["office"~"ngo|association|foundation|charity"]'];
  }
  // General local businesses / shop owners / freelancers
  return [
    '["shop"]',
    '["amenity"~"school|college|clinic|pharmacy|restaurant|cafe|bank|coaching"]',
    '["office"]',
  ];
}

function extractCategoryKeywords(category: string): string[] {
  return category
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !['and', 'the', 'for', 'own', 'your', 'type'].includes(w));
}

async function geocodeLocationQuick(location: string): Promise<{ lat: number; lng: number } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2200);
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=in&q=${encodeURIComponent(
      location
    )}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ lat?: string; lon?: string }>;
    const first = data?.[0];
    if (!first?.lat || !first?.lon) return null;
    const lat = Number(first.lat);
    const lng = Number(first.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return { lat, lng };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function queryOverpassLocalBusinesses(params: {
  location: string;
  category: string;
  keyword?: string;
  coords?: { lat: number; lng: number } | null;
  excludeNames?: string[];
  excludePhones?: string[];
  limit?: number;
}): Promise<OverpassDiscoveredLead[]> {
  let center =
    params.coords &&
    Number.isFinite(params.coords.lat) &&
    Number.isFinite(params.coords.lng)
      ? params.coords
      : null;

  if (!center) {
    center = await geocodeLocationQuick(params.location);
  }
  if (!center) return [];

  const keywordClean = (params.keyword || '').trim().replace(/["\\[\]()]/g, ' ').trim();
  const phoneRadiusMeters = keywordClean ? 9500 : 7500;
  const tagFilters = mapCategoryToOsmFilters(params.category);

  const unionParts: string[] = [];
  if (keywordClean) {
    const safeRegex = keywordClean.replace(/[^a-zA-Z0-9\s]/g, '').trim();
    if (safeRegex.length >= 2) {
      unionParts.push(`nwr["name"~"${safeRegex}",i](around:${phoneRadiusMeters},${center.lat},${center.lng});`);
    }
  }

  // Explicitly prioritize nodes/ways that carry real phone / contact:phone / contact:mobile / contact:whatsapp tags
  for (const tf of tagFilters.slice(0, 3)) {
    unionParts.push(`nwr["name"]${tf}["phone"](around:${phoneRadiusMeters},${center.lat},${center.lng});`);
    unionParts.push(`nwr["name"]${tf}["contact:phone"](around:${phoneRadiusMeters},${center.lat},${center.lng});`);
    unionParts.push(`nwr["name"]${tf}["contact:mobile"](around:${phoneRadiusMeters},${center.lat},${center.lng});`);
    unionParts.push(`nwr["name"]${tf}["contact:whatsapp"](around:${phoneRadiusMeters},${center.lat},${center.lng});`);
  }

  // Also fetch general phone-tagged establishments near coordinates for broad local coverage
  unionParts.push(`nwr["name"]["phone"](around:5500,${center.lat},${center.lng});`);
  unionParts.push(`nwr["name"]["contact:phone"](around:5500,${center.lat},${center.lng});`);
  unionParts.push(`nwr["name"]["contact:mobile"](around:5500,${center.lat},${center.lng});`);
  unionParts.push(`nwr["name"]["contact:whatsapp"](around:5500,${center.lat},${center.lng});`);

  const ql = `[out:json][timeout:4];(\n${unionParts.join('\n')}\n);out center 60;`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4200);

  try {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
        Accept: 'application/json',
      },
      body: `data=${encodeURIComponent(ql)}`,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      elements?: Array<{
        id: number;
        tags?: Record<string, string>;
      }>;
    };

    const excludeNameSet = new Set(
      (params.excludeNames ?? []).map((n) => n.toLowerCase().replace(/[^a-z0-9]/g, ''))
    );
    const excludePhoneSet = new Set(
      (params.excludePhones ?? []).map((p) => p.replace(/\D/g, '').slice(-10)).filter((p) => p.length === 10)
    );

    const kwLower = keywordClean.toLowerCase();
    const catWords = extractCategoryKeywords(params.category);
    const seen = new Set<string>();
    const seenPhones = new Set<string>();
    const results: Array<OverpassDiscoveredLead & { score: number }> = [];

    for (const el of data.elements ?? []) {
      const tags = el.tags || {};
      const name = (tags.name || tags['name:en'] || '').trim();
      if (!name || name.length < 2) continue;

      const nk = name.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!nk || excludeNameSet.has(nk) || seen.has(nk)) continue;

      const rawPhone =
        tags['contact:whatsapp'] ||
        tags['contact:mobile'] ||
        tags['contact:phone'] ||
        tags.phone ||
        '';
      const phone = isVerifiedRealIndianMobile(rawPhone);
      if (phone && (excludePhoneSet.has(phone) || seenPhones.has(phone))) continue;

      const addrParts = [
        tags['addr:housenumber'],
        tags['addr:street'],
        tags['addr:suburb'] || tags['addr:neighbourhood'] || tags['addr:locality'],
        tags['addr:city'] || tags['addr:town'] || tags['addr:district'],
        tags['addr:postcode'],
      ]
        .map((x) => (x || '').trim())
        .filter(Boolean);

      const address = addrParts.length > 0 ? addrParts.join(', ') : params.location;
      const osmCat =
        tags.amenity || tags.shop || tags.office || tags.healthcare || params.category;
      const haystack = `${name} ${osmCat} ${tags.description || ''}`.toLowerCase();
      const catMatch = catWords.some((w) => haystack.includes(w));

      let score = 0;
      if (phone) score += /^[6-9]/.test(phone) ? 100 : 80;
      if (kwLower && name.toLowerCase().includes(kwLower)) score += 40;
      if (catMatch) score += 25;
      if (addrParts.length >= 2) score += 3;

      seen.add(nk);
      if (phone) seenPhones.add(phone);
      results.push({
        id: `osm_${el.id}`,
        name,
        category: osmCat.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        address,
        phone,
        sourceMode: 'OpenStreetMap Live',
        score,
      });
    }

    results.sort((a, b) => b.score - a.score);
    return results.slice(0, params.limit ?? 15).map(({ score: _s, ...rest }) => rest);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}
