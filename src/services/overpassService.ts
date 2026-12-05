/**
 * Free OpenStreetMap Nominatim + Overpass API helper for instant local business discovery.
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

export function isVerifiedRealIndianMobile(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '').slice(-10);
  if (!/^[6-9]\d{9}$/.test(digits)) return '';
  if (/^(\d)\1{9}$/.test(digits)) return '';
  if (/^[6-9]0{9}$/.test(digits)) return '';
  if (/^(\d{2})\1{4}$/.test(digits)) return '';
  const banned = new Set([
    '9876543210',
    '1234567890',
    '9876543211',
    '9876500000',
    '9999999999',
    '8888888888',
    '7777777777',
    '6666666666',
    '9123456789',
    '8123456789',
    '9012345678',
  ]);
  if (banned.has(digits)) return '';
  return digits;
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

async function geocodeLocationQuick(location: string): Promise<{ lat: number; lng: number } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2800);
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
  const radiusMeters = keywordClean ? 6500 : 4500;
  const tagFilters = mapCategoryToOsmFilters(params.category);

  const unionParts: string[] = [];
  if (keywordClean) {
    const safeRegex = keywordClean.replace(/[^a-zA-Z0-9\s]/g, '').trim();
    if (safeRegex.length >= 2) {
      unionParts.push(`nwr["name"~"${safeRegex}",i](around:${radiusMeters},${center.lat},${center.lng});`);
    }
  }
  for (const tf of tagFilters.slice(0, 3)) {
    unionParts.push(`nwr["name"]${tf}(around:${radiusMeters},${center.lat},${center.lng});`);
  }

  const ql = `[out:json][timeout:5];(\n${unionParts.join('\n')}\n);out center 35;`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5200);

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
    const seen = new Set<string>();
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
      if (phone && excludePhoneSet.has(phone)) continue;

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

      let score = 0;
      if (phone) score += 10;
      if (kwLower && name.toLowerCase().includes(kwLower)) score += 20;
      if (kwLower && osmCat.toLowerCase().includes(kwLower)) score += 8;
      if (addrParts.length >= 2) score += 3;

      seen.add(nk);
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
    return results.slice(0, params.limit ?? 10).map(({ score: _s, ...rest }) => rest);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}
