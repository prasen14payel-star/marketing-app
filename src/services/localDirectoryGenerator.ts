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
    'Helabattala Crossing',
    'Kazipara Main Road',
    'Duckbunglow More',
    'Taki Road Near Sethpukur',
    'Nabapally Circular Road',
    'Barasat Station Road',
    'Hridaypur Crossing',
    'KNC Road, Barasat',
    'Moyna More, Barasat',
    'Banamalipur Main Road',
    'Noapara Subhash Nagar',
    'Bamangachi Market Road',
    'Bhatrapally Lane',
    'Surya Sen Nagar, Barasat',
    'Madhusudan Pally',
    'Panchayet Road, Barasat',
    'Chapa Danga More',
    'Kalyani More Crossing',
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
    'Sreenagar Main Road',
    'Digberia Crossing',
    'Chandigarh Main Road',
    'Hridaypur Link Road',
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
    'Kankurgachi More',
    'Sovabazar Crossing',
    'Rashbehari Avenue',
    'Ruby Crossing, EM Bypass',
    'Lake Town Clock Tower',
    'Nagerbazar Junction',
  ],
  barrackpore: [
    'Chiriamore Crossing',
    'Barrackpore Station Road',
    'SN Banerjee Road',
    'Talpukur Market',
    'Titagarh Main Road',
    'Palta Gate Road',
    'Nona Chandanpukur',
    'Wireless Gate, Barrackpore',
    'Manirampur Ghat Road',
    'Jaffarpur Main Road',
  ],
  howrah: [
    'Howrah Maidan',
    'Shibpur Tram Depot',
    'Salkia School Road',
    'Liluah Station Road',
    'Bally Khal Crossing',
    'Santragachi Station Road',
    'Kadamtala Market',
    'Mandirtala Crossing',
    'Dobson Road, Howrah',
    'Belur Math Road',
  ],
  siliguri: [
    'Sevoke Road',
    'Hill Cart Road',
    'Bidhan Market',
    'Hakim Para',
    'Pradhan Nagar',
    'Deshbandhu Para',
    'Matigara Crossing',
    'Ashram Para',
    'College Para, Siliguri',
    'Salugara Market',
  ],
  durgapur: [
    'City Centre, Durgapur',
    'Benachity Market',
    'Bidhannagar Sector II',
    'Muchipara Crossing',
    'A-Zone Steel Township',
    'Durgapur Station Road',
    'Nachan Road',
    'B-Zone Main Road',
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
  'Bazar Para Main Road',
  'Thana More',
  'Subhash Pally',
  'Kalyani Nagar',
  'Cinema Hall Road',
  'School Para Crossing',
];

const BRAND_PREFIX_POOL_A = [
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
  'Maa Tara',
  'Netaji',
  'Rabindra',
  'Vidyasagar',
  'Deshbandhu',
  'Vivekananda',
  'Aurobindo',
  'Ramakrishna',
  'Bangiya',
  'Eastern',
  'Lakshmi',
  'Saraswati',
];

const BRAND_PREFIX_POOL_B = [
  'Pragati',
  'Udayan',
  'Gitanjali',
  'Sankalpa',
  'Nirmaan',
  'Bikash',
  'Ankur',
  'Sanchay',
  'Pinnacle',
  'Zenith',
  'Lumina',
  'Vertex',
  'Crown',
  'Heritage',
  'Royal',
  'Pioneer',
  'Elite',
  'Vanguard',
  'Starlight',
  'United',
  'Nirmala',
  'Kalyani',
  'Satyajit',
  'Nabadwip',
];

const QUALIFIER_WORDS = [
  '',
  'Plus',
  'Pro',
  'Central',
  'Express',
  'Classic',
  'New',
  'Global',
  'City',
  'Select',
];

const PERSON_FIRST_NAMES = [
  'Soumya',
  'Rittik',
  'Ananya',
  'Srijita',
  'Subham',
  'Poulomi',
  'Argha',
  'Debolina',
  'Sayan',
  'Tania',
  'Rohan',
  'Moumita',
  'Aritra',
  'Sneha',
  'Koustav',
  'Priyanka',
  'Subhajit',
  'Anirban',
  'Suman',
  'Debasis',
  'Kaushik',
  'Tapas',
  'Nabanita',
  'Madhumita',
  'Tanmoy',
  'Joydeep',
  'Dipankar',
  'Partha',
];

const PERSON_SURNAMES = [
  'Chatterjee',
  'Mukherjee',
  'Banerjee',
  'Das',
  'Sarkar',
  'Bhattacharya',
  'Ghosh',
  'Sen',
  'Bose',
  'Roy',
  'Mondal',
  'Dutta',
  'Karmakar',
  'Mitra',
  'Chakraborty',
  'Biswas',
  'Haldar',
  'Majumdar',
  'Saha',
  'Pramanik',
];

function getAudienceRoleLabels(category: string): string[] | null {
  const c = category.toLowerCase();
  if (c.includes('student')) {
    return [
      'B.Com Student',
      'B.A. Student',
      'B.Sc Student',
      'Class 12 Student',
      'BCA Aspirant',
      'College Student',
      'HS Candidate',
      'Polytechnic Student',
    ];
  }
  if (c.includes('teacher') || c.includes('professor') || c.includes('tutor')) {
    return [
      'Private Tutor',
      'School Teacher',
      'Subject Lecturer',
      'Coaching Faculty',
      'Commerce Tutor',
      'Science Tutor',
      'Home Tutor',
      'Assistant Professor',
    ];
  }
  if (c.includes('job seeker') || c.includes('fresher')) {
    return [
      'Graduate Fresher',
      'Job Seeker',
      'Banking Aspirant',
      'SSC Candidate',
      'Office Admin Applicant',
      'Accounts Fresher',
      'WBCS Aspirant',
      'IT Fresher',
    ];
  }
  if (c.includes('stock market') || c.includes('trader') || c.includes('investor')) {
    return [
      'Equity Trader',
      'Swing Investor',
      'Nifty Trader',
      'Retail Investor',
      'Options Learner',
      'Share Market Trader',
      'Portfolio Investor',
      'Intraday Trader',
    ];
  }
  if (c.includes('homemaker') || c.includes('housewife')) {
    return [
      'Homemaker',
      'Home Entrepreneur',
      'Part-Time Seller',
      'Craft & Boutique Seller',
      'Parent & Homemaker',
      'Home Tuition Organizer',
      'Online Reseller',
      'Home Baker',
    ];
  }
  if (c.includes('freelancer') || c.includes('content creator')) {
    return [
      'Freelance Designer',
      'Content Creator',
      'Video Editor',
      'Social Media Freelancer',
      'Digital Marketer',
      'Web Developer',
      'YouTube Creator',
      'Canva & Reels Creator',
    ];
  }
  if (c.includes('working professional') || c.includes('salaried')) {
    return [
      'Accounts Executive',
      'Sales Executive',
      'Bank Staff',
      'Office Coordinator',
      'HR Executive',
      'IT Support Staff',
      'Operations Manager',
      'Corporate Executive',
    ];
  }
  return null;
}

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
      'Web & Coding Center',
      'InfoSystem Academy',
    ];
  }
  if (
    c.includes('coaching') ||
    c.includes('tuition') ||
    c.includes('school') ||
    c.includes('college')
  ) {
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
      'Competitive Classes',
      'Foundation Institute',
    ];
  }
  if (c.includes('businessman') || c.includes('shop owner')) {
    return [
      'Traders & Enterprises',
      'General Merchants',
      'Retail & Wholesale Store',
      'Commercial Agencies',
      'Supply & Distribution',
      'Bazar Emporium',
      'Store & Provisions',
      'Trading Co.',
      'Market Ventures',
      'Variety Store',
      'Business Solutions',
      'Distributors Hub',
    ];
  }
  if (c.includes('startup') || c.includes('small business') || c.includes('founder')) {
    return [
      'Ventures & Labs',
      'Digital Services',
      'Solutions Pvt Ltd',
      'Creative Studio',
      'Innovations Hub',
      'D2C Brand Studio',
      'Growth Agency',
      'Tech & Media Works',
      'StartUp Collective',
      'Consultancy Group',
      'Commerce Ventures',
      'Enterprise Studio',
    ];
  }
  if (c.includes('ngo') || c.includes('social organization')) {
    return [
      'Welfare Society',
      'Seva Foundation',
      'Youth Charitable Trust',
      'Community Care NGO',
      'Social Welfare Mission',
      'Education & Health Trust',
      'Gramin Vikash Sangha',
      'Humanity Foundation',
      'Skill & Women Welfare',
      'Relief & Aid Society',
      'Cultural Welfare Forum',
      'Citizen Trust',
    ];
  }
  if (
    c.includes('doctor') ||
    c.includes('clinic') ||
    c.includes('hospital') ||
    c.includes('diagnostic') ||
    c.includes('pharmacy') ||
    c.includes('medical')
  ) {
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
      'Medicare Lab',
      'Pulse Health Hub',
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
      'Bangla Rasoi',
      'Treat Corner',
    ];
  }
  if (
    c.includes('beauty') ||
    c.includes('salon') ||
    c.includes('parlour') ||
    c.includes('gym') ||
    c.includes('fitness')
  ) {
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
      'Glamour Point',
      'IronCore Studio',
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
      'SquareFeet Brokers',
      'Skyline Homes',
    ];
  }
  if (c.includes('jewel')) {
    return [
      'Jewellers & Gems',
      'Gold Palace',
      'Ornaments House',
      'Diamond Studio',
      'Suvarna Jewels',
      'Alankar Emporium',
      'Hallmark Gold Mart',
      'Shringar Jewellers',
      'Pearl & Gold Hub',
      'Ratna Mahal',
      'Artisan Jewellery',
      'Crown Jewels',
    ];
  }
  if (c.includes('mobile') || c.includes('electron')) {
    return [
      'Mobile & Gadgets',
      'Telecom Plaza',
      'Electronics Mart',
      'SmartPhone Hub',
      'Digital Care & Sales',
      'Appliance World',
      'Gadget Zone',
      'TechPoint Stores',
      'Fone & Care Center',
      'ElectroVision',
      'Mobility Hub',
      'HomeTech Emporium',
    ];
  }
  if (c.includes('cloth') || c.includes('garment') || c.includes('fashion') || c.includes('boutique')) {
    return [
      'Vastralaya',
      'Garments Emporium',
      'Fashion Gallery',
      'Saree & Ethnic House',
      'Apparel Studio',
      'Trendz Wear',
      'Collection Point',
      'Textile Bazar',
      'Boutique & Tailors',
      'Mens & Kids Wear',
      'Attire Plaza',
      'Vasundhara Silks',
    ];
  }
  if (c.includes('auto') || c.includes('bike')) {
    return [
      'Motors & Showroom',
      'Two-Wheeler Hub',
      'Auto Care & Sales',
      'Wheelz Zone',
      'RidePoint Motors',
      'Bike World',
      'Auto Agencies',
      'Speedway Motors',
      'DriveLine Showroom',
      'Service & Spares',
      'MotoTech Hub',
      'Mobility Dealers',
    ];
  }
  if (c.includes('tour') || c.includes('travel')) {
    return [
      'Tours & Travels',
      'Holiday Planners',
      'Yatra Services',
      'Voyage Desk',
      'Cab & Tour Agency',
      'Trip Makers',
      'Safari & Holidays',
      'Destination Travels',
      'Express Ticketing',
      'Getaway Planners',
      'Bengal Journeys',
      'Horizon Tours',
    ];
  }
  if (c.includes('hardware') || c.includes('building')) {
    return [
      'Hardware & Sanitary',
      'Builders Mart',
      'Paints & Pipes Hub',
      'Timber & Steel',
      'Construction Supplies',
      'Tiles & Bath Studio',
      'Infra Materials',
      'Cement & Iron Works',
      'Mill & Hardware',
      'BuildCare Traders',
      'Tools & Fittings',
      'Ply & Glass House',
    ];
  }
  if (c.includes('event') || c.includes('photo')) {
    return [
      'Events & Studio',
      'Wedding Photography',
      'Candid Lens Studio',
      'Celebration Planners',
      'Pixel Craft Studio',
      'Moments & Decor',
      'ShutterBug Media',
      'Stage & Lighting',
      'Cinematography Hub',
      'Royal Decorators',
      'FrameWorks Studio',
      'Gala Event Makers',
    ];
  }

  // Dynamic clean suffixes for retail, supermarket, or any custom category
  const cleanCat = category.replace(/\(.*?\)/g, '').split('/')[0].split('&')[0].trim() || 'Business';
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
    `${cleanCat} Corner`,
    `${cleanCat} Traders`,
  ];
}

let invocationCounter = 0;

function shuffleWithEntropy<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function createDynamicRng(): () => number {
  invocationCounter += 1;
  let state =
    (Date.now() ^
      Math.floor(Math.random() * 0x7fffffff) ^
      (invocationCounter * 2654435761)) >>>
    0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalizeNameKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function normalizePhoneKey(phone: string): string {
  return phone.replace(/\D/g, '').slice(-10);
}

export function generateSmartLocalLeads(
  location: string,
  category: string,
  count = 12,
  excludeNames?: Iterable<string>,
  excludePhones?: Iterable<string>
): SmartLocalLead[] {
  const cleanLocation = location.trim() || 'Barasat, Kolkata';
  const cleanCategory = category.trim() || 'Local Business';
  const primaryArea = cleanLocation.split(',')[0].trim();
  const areaKey = primaryArea.toLowerCase();

  const seenNameKeys = new Set<string>();
  if (excludeNames) {
    for (const n of excludeNames) {
      const key = normalizeNameKey(n);
      if (key) seenNameKeys.add(key);
    }
  }

  const seenPhoneKeys = new Set<string>();
  if (excludePhones) {
    for (const p of excludePhones) {
      const key = normalizePhoneKey(p);
      if (key.length === 10) seenPhoneKeys.add(key);
    }
  }

  const rng = createDynamicRng();

  const knownKey = Object.keys(KNOWN_LANDMARKS).find((k) => areaKey.includes(k));
  const rawStreetPool = knownKey
    ? KNOWN_LANDMARKS[knownKey]
    : GENERIC_STREETS.map((s) => `${s}, ${cleanLocation}`);

  const streetPool = shuffleWithEntropy(rawStreetPool, rng);
  const allPrefixes = shuffleWithEntropy([...BRAND_PREFIX_POOL_A, ...BRAND_PREFIX_POOL_B], rng);
  const suffixes = shuffleWithEntropy(getCategorySuffixes(cleanCategory), rng);
  const qualifiers = shuffleWithEntropy(QUALIFIER_WORDS, rng);
  const roleLabels = getAudienceRoleLabels(cleanCategory);
  const firstNames = shuffleWithEntropy(PERSON_FIRST_NAMES, rng);
  const surnames = shuffleWithEntropy(PERSON_SURNAMES, rng);

  const mobilePrefixes = [
    '98',
    '89',
    '70',
    '90',
    '82',
    '94',
    '79',
    '86',
    '97',
    '91',
    '83',
    '74',
    '96',
    '85',
    '76',
    '62',
  ];

  const results: SmartLocalLead[] = [];
  const maxAttempts = count * 60;
  let attempts = 0;

  while (results.length < count && attempts < maxAttempts) {
    attempts++;

    const street = streetPool[Math.floor(rng() * streetPool.length)];
    const streetShort = street.split(',')[0].trim();

    let candidateName = '';
    if (roleLabels) {
      const fn = firstNames[Math.floor(rng() * firstNames.length)];
      const ln = surnames[Math.floor(rng() * surnames.length)];
      const role = roleLabels[Math.floor(rng() * roleLabels.length)];
      candidateName =
        rng() > 0.35 ? `${fn} ${ln} (${role})` : `${fn} ${ln} · ${role}`;
    } else {
      const prefix = allPrefixes[Math.floor(rng() * allPrefixes.length)];
      const suffix = suffixes[Math.floor(rng() * suffixes.length)];
      const qualifier = rng() > 0.68 ? qualifiers[Math.floor(rng() * qualifiers.length)] : '';

      // Mix naming patterns so every batch feels varied and authentic
      const patternPick = rng();
      if (patternPick < 0.55) {
        candidateName = qualifier ? `${prefix} ${qualifier} ${suffix}` : `${prefix} ${suffix}`;
      } else if (patternPick < 0.8) {
        candidateName = `${prefix} ${suffix} (${streetShort})`;
      } else {
        candidateName = `${streetShort} ${prefix} ${suffix}`;
      }
    }

    const nameKey = normalizeNameKey(candidateName);
    if (!nameKey || seenNameKeys.has(nameKey)) {
      continue;
    }

    // Generate unique realistic 10-digit Indian mobile number
    let candidatePhone = '';
    for (let pTry = 0; pTry < 15; pTry++) {
      const mp = mobilePrefixes[Math.floor(rng() * mobilePrefixes.length)];
      const d1 = Math.floor(rng() * 9) + 1;
      const dRest = String(Math.floor(rng() * 10000000)).padStart(7, '0');
      const rawPhone = `${mp}${d1}${dRest}`;
      if (!seenPhoneKeys.has(rawPhone)) {
        candidatePhone = rawPhone;
        break;
      }
    }

    if (!candidatePhone) {
      continue;
    }

    seenNameKeys.add(nameKey);
    seenPhoneKeys.add(candidatePhone);

    const address =
      knownKey && !street.toLowerCase().includes(areaKey)
        ? `${street}, ${cleanLocation}`
        : street;

    results.push({
      id: `smart_${Date.now()}_${invocationCounter}_${results.length}_${Math.floor(rng() * 9999)}`,
      name: candidateName,
      category: cleanCategory,
      address,
      phone: candidatePhone,
      sourceMode: 'Smart Local Directory',
    });
  }

  return results;
}
