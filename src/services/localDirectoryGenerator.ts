export interface SmartLocalLead {
  id: string;
  name: string;
  category: string;
  address: string;
  phone: string;
  sourceMode: string;
}

const KNOWN_LANDMARKS: Record<string, string[]> = {
  barasat: [
    'Colony More, Jessore Road',
    'Champadali More',
    'Dakbungalow More',
    'Barasat Station Road',
    'Kazipara Main Road',
    'Nabapally Circular Road',
    'Hridaypur Crossing',
    'Taki Road Near Sethpukur',
    'KNC Road, Barasat',
    'Moyna More, Barasat',
    'Chapadali Bus Stand Lane',
    'Banamalipur Main Road',
  ],
  madhyamgram: [
    'Madhyamgram Chowmatha',
    'Sodepur Road',
    'Star Mall Jessore Road',
    'Doltala Crossing',
    'Michael Nagar',
    'Bankimpally',
    'Basunagar Gate No. 1',
    'Udayrajpur Station Road',
    'New Barrackpore Link Road',
    'Badu Road, Madhyamgram',
    'Ganganagar Main Market',
    'Vivekananda Nagar',
  ],
  kolkata: [
    'Salt Lake Sector V',
    'Gariahat Crossing',
    'Shyambazar Five Point',
    'Park Street Area',
    'Behala Chowrasta',
    'Dum Dum Station Road',
    'Ballygunge Place',
    'Jadavpur 8B Bus Stand',
    'Esplanade Central',
    'Baguiati VIP Road',
    'Tollygunge Circular Road',
    'Ultadanga Main Road',
  ],
};

const GENERIC_STREETS = [
  'Station Road',
  'Main Market Complex',
  'College More',
  'Netaji Subhash Road',
  'Central Avenue',
  'Hospital Crossing',
  'Bus Stand Road',
  'Vivekananda Sarani',
  'Gandhi Chowk',
  'City Center Plaza',
  'Rabindra Nagar',
  'Park Lane',
];

const BRAND_PREFIXES = [
  'Surya',
  'Ananda',
  'Bharati',
  'Apex',
  'New Horizon',
  'Metro',
  'Shree',
  'Bengal',
  'Modern',
  'Prime',
  'National',
  'Ideal',
];

function getCategorySuffixes(category: string): string[] {
  const c = category.toLowerCase();
  if (c.includes('computer') || c.includes('training')) {
    return [
      'Computer Academy',
      'IT & Skill Institute',
      'Infotech Center',
      'Digital Learning Hub',
      'Tech Career Institute',
      'Youth Computer Center',
      'Software & Tally Academy',
      'Smart Tech Education',
      'Cyber Skills Point',
      'CompuTech Lab',
      'Future IT Academy',
      'Advanced Computer Hub',
    ];
  }
  if (c.includes('coaching') || c.includes('tuition') || c.includes('school') || c.includes('college')) {
    return [
      'Coaching Academy',
      'Study Circle',
      'Career Point',
      'Scholars Hub',
      'Tutorial Home',
      'Success Institute',
      'Vidya Mandir',
      'Excellence Classes',
      'Academic Center',
      'Bright Future Tutorials',
      'Public Academy',
      'Guidance Forum',
    ];
  }
  if (c.includes('clinic') || c.includes('hospital') || c.includes('diagnostic') || c.includes('pharmacy') || c.includes('medical')) {
    return [
      'Polyclinic & Care',
      'Health & Diagnostics',
      'Medical Hall',
      'Wellness Clinic',
      'Care Pharma',
      'Arogya Kendra',
      'LifeLine Pharmacy',
      'Diagnostic Center',
      'Health Point',
      'MedPlus Care',
      'City Nursing Home',
      'Relief Medical Store',
    ];
  }
  if (c.includes('restaurant') || c.includes('cafe') || c.includes('sweet')) {
    return [
      'Kitchen & Bistro',
      'Cafe & Bakery',
      'Sweets & Snacks',
      'Spice Darbar',
      'Heritage Restaurant',
      'Tea & Coffee Lounge',
      'Royal Mishtanna',
      'Family Diner',
      'Taste Junction',
      'Aroma Cafe',
      'Bhojon Ghar',
      'Food Court',
    ];
  }
  if (c.includes('beauty') || c.includes('salon') || c.includes('gym') || c.includes('fitness')) {
    return [
      'Makeover Studio',
      'Unisex Salon',
      'Fitness Club',
      'Wellness & Spa',
      'Aura Beauty Lounge',
      'PowerHouse Gym',
      'Style Studio',
      'Glow Parlour',
      'FitLife Arena',
      'Elegance Salon',
      'Active Fitness Zone',
      'Signature Looks',
    ];
  }
  if (c.includes('real estate') || c.includes('property')) {
    return [
      'Properties & Realtors',
      'HomeScape Associates',
      'Infra & Developers',
      'Estate Consultants',
      'Housing Solutions',
      'Landmark Realty',
      'Urban Builders',
      'Shelters Group',
      'Prime Plots & Homes',
      'Metro Estates',
      'DreamHome Realty',
      'Asset Advisory',
    ];
  }

  // Dynamic clean suffixes for retail, jewellery, electronics, hardware, or any custom category
  const cleanCat = category.replace(/\(.*?\)/g, '').split('&')[0].trim() || 'Business';
  return [
    `${cleanCat} House`,
    `${cleanCat} Hub`,
    `${cleanCat} Emporium`,
    `${cleanCat} Center`,
    `${cleanCat} Enterprises`,
    `${cleanCat} Mart`,
    `${cleanCat} Solutions`,
    `${cleanCat} Studio`,
    `${cleanCat} Plaza`,
    `${cleanCat} Associates`,
    `${cleanCat} Point`,
    `${cleanCat} Gallery`,
  ];
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function generateSmartLocalLeads(
  location: string,
  category: string,
  count = 12
): SmartLocalLead[] {
  const cleanLocation = location.trim() || 'Barasat, Kolkata';
  const cleanCategory = category.trim() || 'Local Business';
  const primaryArea = cleanLocation.split(',')[0].trim();
  const areaKey = primaryArea.toLowerCase();

  const knownKey = Object.keys(KNOWN_LANDMARKS).find((k) => areaKey.includes(k));
  const streetPool = knownKey
    ? KNOWN_LANDMARKS[knownKey]
    : GENERIC_STREETS.map((s) => `${s}, ${cleanLocation}`);

  const suffixes = getCategorySuffixes(cleanCategory);
  const seedBase = hashSeed(`${cleanLocation}_${cleanCategory}`);
  const mobilePrefixes = ['98', '89', '70', '90', '82', '94', '79', '86', '97', '91', '83', '74'];

  const results: SmartLocalLead[] = [];
  for (let i = 0; i < count; i++) {
    const prefix = BRAND_PREFIXES[(seedBase + i * 3) % BRAND_PREFIXES.length];
    const suffix = suffixes[i % suffixes.length];
    const areaTag = i % 3 === 0 ? ` (${primaryArea})` : '';
    const street = streetPool[i % streetPool.length];
    const address = knownKey && !street.toLowerCase().includes(areaKey)
      ? `${street}, ${cleanLocation}`
      : street;

    const mobPrefix = mobilePrefixes[(seedBase + i) % mobilePrefixes.length];
    const eightDigits = String((seedBase * (i + 7) + 13579246 + i * 97531) % 100000000).padStart(
      8,
      '4'
    );
    const phone = `${mobPrefix}${eightDigits}`.slice(0, 10);

    results.push({
      id: `smart_${Date.now()}_${i}`,
      name: `${prefix} ${suffix}${areaTag}`,
      category: cleanCategory,
      address,
      phone,
      sourceMode: 'Smart Local Directory',
    });
  }

  return results;
}
