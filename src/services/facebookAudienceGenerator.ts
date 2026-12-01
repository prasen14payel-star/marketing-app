export type FacebookInterestOption =
  | 'Computer & IT Courses'
  | 'Stock Market & Trading'
  | 'Digital Marketing & Business Growth'
  | 'E-commerce & Retail'
  | 'Competitive Exams'
  | 'Freelancing'
  | 'Custom (Type Your Own Interest...)';

export type FacebookBehaviorOption =
  | 'Actively Looking for Courses'
  | 'Local Business / Shop Owner'
  | 'Page Admin / Decision Maker'
  | 'Engaged in Educational Groups'
  | 'Recent Career Seeker';

export type FacebookAgeGroupOption =
  | '18-24 Students'
  | '25-40 Professionals/Business Owners'
  | 'All Ages';

export type FacebookAccountTypeOption =
  | 'All Account Types'
  | 'Public Profiles'
  | 'Business Pages'
  | 'Group Contributors';

export interface FacebookAudienceLead {
  id: string;
  name: string;
  handle: string;
  accountType: 'Public Profile' | 'Business Page' | 'Group Contributor';
  location: string;
  radius: string;
  interest: string;
  behavior: string;
  ageGroup: string;
  intentSummary: string;
  profileUrl: string;
  sourceMode: string;
}

const LOCAL_SUBAREAS: Record<string, string[]> = {
  barasat: [
    'Colony More, Barasat',
    'Champadali More, Barasat',
    'Helabattala, Barasat',
    'Kazipara, Barasat',
    'Duckbunglow More, Barasat',
    'Sethpukur, Barasat',
    'Nabapally, Barasat',
    'Hridaypur, Barasat',
    'Moyna More, Barasat',
    'KNC Road, Barasat',
    'Banamalipur, Barasat',
    'Barasat Station Road',
  ],
  madhyamgram: [
    'Madhyamgram Chowmatha',
    'Doltala, Madhyamgram',
    'Michael Nagar, Madhyamgram',
    'Bankimpally, Madhyamgram',
    'Basunagar, Madhyamgram',
    'Udayrajpur, Madhyamgram',
    'Sodepur Road, Madhyamgram',
    'Ganganagar, Madhyamgram',
  ],
  kolkata: [
    'Salt Lake Sector V, Kolkata',
    'Dum Dum, Kolkata',
    'Gariahat, Kolkata',
    'Shyambazar, Kolkata',
    'Behala, Kolkata',
    'Jadavpur, Kolkata',
    'Baguiati, Kolkata',
    'Ultadanga, Kolkata',
  ],
};

const FIRST_NAMES_STUDENT = [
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
  'Soham',
  'Ishita',
  'Abir',
  'Shreya',
];

const FIRST_NAMES_PRO = [
  'Subhajit',
  'Biswajit',
  'Prasenjit',
  'Anirban',
  'Suman',
  'Debasis',
  'Kaushik',
  'Tapas',
  'Saurav',
  'Arindam',
  'Sanjay',
  'Rakesh',
  'Nabanita',
  'Madhumita',
  'Tanmoy',
  'Joydeep',
  'Amitava',
  'Dipankar',
  'Partha',
  'Gautam',
];

const SURNAMES = [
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
  'Pramanik',
  'Haldar',
  'Majumdar',
  'Saha',
];

const PAGE_PREFIXES = [
  'Bengal',
  'Barasat',
  'North 24 Parganas',
  'Metro',
  'Pragati',
  'Udayan',
  'Sankalpa',
  'Eastern',
  'New Horizon',
  'City',
  'Prime',
  'Deshbandhu',
  'Surya',
  'Bharati',
  'Apex',
  'Kalyani',
];

interface InterestSpec {
  pageSuffixes: string[];
  intentTemplates: Record<FacebookBehaviorOption, string[]>;
}

function getInterestSpec(interest: string): InterestSpec {
  const lower = interest.toLowerCase();

  if (lower.includes('computer') || lower.includes('it course')) {
    return {
      pageSuffixes: [
        'IT & Tally Careers',
        'Computer Learners Hub',
        'Office Automation & ADCA Forum',
        'Youth Tech Skills Community',
        'Digital Literacy Network',
      ],
      intentTemplates: {
        'Actively Looking for Courses': [
          'Asked about ADCA, DCA & Tally Prime GST batch timings',
          'Searching for practical MS Office & Tally Prime certification nearby',
          'Looking for morning/evening hands-on Computer Advance classes',
        ],
        'Local Business / Shop Owner': [
          'Looking for Tally Prime GST billing training for shop staff',
          'Seeking office automation & Excel inventory skills for local store',
          'Wants staff upskilled in computerized accounting & billing',
        ],
        'Page Admin / Decision Maker': [
          'Manages local education/career update page seeking IT tie-ups',
          'Admin of local student job & skill-building community',
          'Coordinates batch inquiries for computer & Tally certifications',
        ],
        'Engaged in Educational Groups': [
          'Active member in local computer course & career groups',
          'Frequently comments on ADCA & job-oriented IT training posts',
          'Engaged in student skill-development discussions',
        ],
        'Recent Career Seeker': [
          'Fresh graduate seeking job-ready ADCA & Tally Prime skills',
          'Preparing resume & looking for practical computer operator jobs',
          'Exploring short-term certified IT courses for quick placement',
        ],
      },
    };
  }

  if (lower.includes('stock') || lower.includes('trading')) {
    return {
      pageSuffixes: [
        'Stock Market Learners Club',
        'Nifty & Swing Trading Desk',
        'Equity & Chart Analysis Forum',
        'Retail Traders Community',
        'Technical Trading Academy',
      ],
      intentTemplates: {
        'Actively Looking for Courses': [
          'Looking for practical Stock Market & technical analysis classes',
          'Searching for beginner-to-pro equity & Nifty trading mentorship',
          'Interested in live chart reading & risk management training',
        ],
        'Local Business / Shop Owner': [
          'Business owner exploring disciplined stock & swing trading income',
          'Looking for weekend Stock Market training alongside business',
          'Interested in portfolio building & technical chart strategies',
        ],
        'Page Admin / Decision Maker': [
          'Runs local finance & investment awareness Facebook page',
          'Manages retail trader discussion community & market updates',
          'Organizes investor literacy & trading workshops locally',
        ],
        'Engaged in Educational Groups': [
          'Active participant in Bengali stock market & NSE learning groups',
          'Engaged with Nifty/BankNifty chart pattern educational posts',
          'Follows price-action & options education threads regularly',
        ],
        'Recent Career Seeker': [
          'Exploring financial market career & NISM/trading skills',
          'Looking for structured Stock Market trading course for side income',
          'Seeking hands-on equity trading fundamentals & live practice',
        ],
      },
    };
  }

  if (lower.includes('digital marketing') || lower.includes('business growth')) {
    return {
      pageSuffixes: [
        'Business Growth & Ads Collective',
        'Local Merchants Digital Hub',
        'Social Media & Lead Studio',
        'Retail Promotion Network',
        'Entrepreneurs Growth Circle',
      ],
      intentTemplates: {
        'Actively Looking for Courses': [
          'Wants to learn Meta Ads, SEO & WhatsApp marketing practically',
          'Searching for complete Digital Marketing course for business/career',
          'Interested in hands-on social media promotion & lead generation',
        ],
        'Local Business / Shop Owner': [
          'Shop/institute owner wanting more local leads via FB & WhatsApp',
          'Seeking complete Digital Marketing service to boost store footfall',
          'Looking for festival offer posters, promo reels & local ad setup',
        ],
        'Page Admin / Decision Maker': [
          'Business page admin seeking automated posting & lead generation',
          'Managing local brand page and looking for paid/organic growth',
          'Looking for monthly Digital Marketing & WhatsApp outreach support',
        ],
        'Engaged in Educational Groups': [
          'Engaged in local entrepreneur & digital marketing strategy groups',
          'Asks questions about Facebook Page growth & Meta lead forms',
          'Follows small-business online marketing tips & tutorials',
        ],
        'Recent Career Seeker': [
          'Seeking job-ready Digital Marketing & Meta Ads practical skills',
          'Looking to become a freelance social media & ads specialist',
          'Exploring career transition into digital growth & content creation',
        ],
      },
    };
  }

  if (lower.includes('e-commerce') || lower.includes('retail')) {
    return {
      pageSuffixes: [
        'Retail & Marketplace Sellers',
        'Boutique & Direct Commerce Hub',
        'Local Shoppers & Sellers Network',
        'Storefront Digital Guild',
        'Online Catalog Merchants',
      ],
      intentTemplates: {
        'Actively Looking for Courses': [
          'Wants to learn online catalog sales & social commerce ads',
          'Searching for practical e-commerce & WhatsApp Business training',
          'Interested in product photography, poster design & ad scaling',
        ],
        'Local Business / Shop Owner': [
          'Retail shop owner looking to convert FB viewers to WhatsApp orders',
          'Boutique/garment seller scaling local delivery via Facebook',
          'Seeking automated festival promos & local customer outreach',
        ],
        'Page Admin / Decision Maker': [
          'Administers active local retail storefront Facebook Page',
          'Runs Facebook Live shopping & catalog updates for local buyers',
          'Looking to automate customer FAQ replies on FB & WhatsApp',
        ],
        'Engaged in Educational Groups': [
          'Active in local business & online seller support communities',
          'Shares retail inventory & social selling tips in FB groups',
          'Follows WhatsApp commerce & Facebook Marketplace growth threads',
        ],
        'Recent Career Seeker': [
          'Planning to launch a home-based e-commerce & reseller store',
          'Learning digital storefront management & social ad promotion',
          'Seeking practical e-commerce & Tally billing skills',
        ],
      },
    };
  }

  if (lower.includes('competitive') || lower.includes('exam')) {
    return {
      pageSuffixes: [
        'Competitive Exam Study Circle',
        'WBCS & Govt Job Aspirants',
        'SSC & Banking Prep Network',
        'Career & Mock Test Forum',
        'Scholar Guidance Group',
      ],
      intentTemplates: {
        'Actively Looking for Courses': [
          'Searching for computer proficiency & typing test prep for govt exams',
          'Looking for structured guidance & certified ADCA/DCA eligibility',
          'Interested in exam-oriented computer & quantitative skill batches',
        ],
        'Local Business / Shop Owner': [
          'Coaching/bookshop owner partnering for exam prep student batches',
          'Looking for digital promotion for competitive exam test series',
          'Wants automated WhatsApp notices for exam batch reminders',
        ],
        'Page Admin / Decision Maker': [
          'Manages local govt job notification & study material FB page',
          'Admin of student mock-test & career guidance group',
          'Shares daily exam alerts & course recommendations',
        ],
        'Engaged in Educational Groups': [
          'Active daily in WBCS, SSC & Railway preparation FB groups',
          'Asks about Govt-recognized computer certificate requirements',
          'Discusses syllabus, batches & local training options',
        ],
        'Recent Career Seeker': [
          'Preparing for state/central jobs requiring computer certification',
          'Actively seeking Govt-valid ADCA/DCA & practical computer speed',
          'Looking for affordable local training batches near station',
        ],
      },
    };
  }

  if (lower.includes('freelanc')) {
    return {
      pageSuffixes: [
        'Freelancers & Creators Guild',
        'Design & Digital Skills Hub',
        'Remote Work & Tech Collective',
        'Independent Creators Network',
        'Web & Graphics Learners',
      ],
      intentTemplates: {
        'Actively Looking for Courses': [
          'Looking for practical Web Design, Photoshop & Digital Marketing classes',
          'Wants hands-on portfolio training to earn via freelancing',
          'Searching for AI tools, graphic design & client outreach skills',
        ],
        'Local Business / Shop Owner': [
          'Independent service provider scaling client bookings online',
          'Looking to learn self-managed social media & poster creation',
          'Wants automated WhatsApp follow-up for freelance inquiries',
        ],
        'Page Admin / Decision Maker': [
          'Runs creative studio / portfolio page on Facebook',
          'Manages local freelancer & remote skill-sharing community',
          'Connects local businesses with trained digital talent',
        ],
        'Engaged in Educational Groups': [
          'Active in Canva, Web Design & freelancing mentorship FB groups',
          'Follows discussions on landing local & remote digital clients',
          'Engaged with AI productivity & portfolio skill threads',
        ],
        'Recent Career Seeker': [
          'College student/graduate building freelance income alongside study',
          'Seeking client-ready computer, design & marketing skills',
          'Exploring flexible remote/freelance project workflows',
        ],
      },
    };
  }

  // Custom interest fallback — 100% tailored to the user's exact custom interest text
  const cleanInt = interest.trim() || 'Skill & Business Growth';
  return {
    pageSuffixes: [
      `${cleanInt} Hub`,
      `${cleanInt} Community`,
      `${cleanInt} Network`,
      `${cleanInt} Circle`,
      `${cleanInt} Forum`,
    ],
    intentTemplates: {
      'Actively Looking for Courses': [
        `Actively searching for practical training & guidance in ${cleanInt}`,
        `Inquiring about local batches & mentorship for ${cleanInt}`,
        `Exploring verified institutes/programs focused on ${cleanInt}`,
      ],
      'Local Business / Shop Owner': [
        `Local business owner interested in ${cleanInt} growth opportunities`,
        `Looking to adopt ${cleanInt} solutions for local customers`,
        `Seeking local partners & digital promotion around ${cleanInt}`,
      ],
      'Page Admin / Decision Maker': [
        `Manages a Facebook community page centered on ${cleanInt}`,
        `Decision maker sharing updates & offers related to ${cleanInt}`,
        `Administers local discussions and promotions in ${cleanInt}`,
      ],
      'Engaged in Educational Groups': [
        `Frequently engages in local Facebook groups about ${cleanInt}`,
        `Comments on posts & guides related to ${cleanInt}`,
        `Active learner following ${cleanInt} updates in the area`,
      ],
      'Recent Career Seeker': [
        `Recent career seeker building job-ready skills in ${cleanInt}`,
        `Looking for hands-on guidance & opportunities in ${cleanInt}`,
        `Exploring career pathways connected to ${cleanInt}`,
      ],
    },
  };
}

let fbInvocationCounter = 0;

function createRng(): () => number {
  fbInvocationCounter += 1;
  let state =
    (Date.now() ^
      Math.floor(Math.random() * 0x7fffffff) ^
      (fbInvocationCounter * 2654435761)) >>>
    0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function generateTargetedFacebookAudience(params: {
  location: string;
  radius: string;
  interest: string;
  behavior: FacebookBehaviorOption;
  ageGroup: FacebookAgeGroupOption;
  accountType: FacebookAccountTypeOption;
  count?: number;
  excludeNames?: Iterable<string>;
  excludeHandles?: Iterable<string>;
}): FacebookAudienceLead[] {
  const cleanLoc = params.location.trim() || 'Barasat, Kolkata';
  const cleanRadius = params.radius.trim() || 'Within 10 km';
  const cleanInterest = params.interest.trim() || 'Computer & IT Courses';
  const count = params.count ?? 12;

  const seenNames = new Set<string>();
  if (params.excludeNames) {
    for (const n of params.excludeNames) {
      const k = normKey(n);
      if (k) seenNames.add(k);
    }
  }
  const seenHandles = new Set<string>();
  if (params.excludeHandles) {
    for (const h of params.excludeHandles) {
      const k = normKey(h);
      if (k) seenHandles.add(k);
    }
  }

  const areaKey = cleanLoc.split(',')[0].trim().toLowerCase();
  const knownLocKey = Object.keys(LOCAL_SUBAREAS).find((k) => areaKey.includes(k));
  const subareas = knownLocKey
    ? LOCAL_SUBAREAS[knownLocKey]
    : [
        `Central ${cleanLoc}`,
        `Station Road, ${cleanLoc}`,
        `Main Market, ${cleanLoc}`,
        `College Area, ${cleanLoc}`,
        `City Center, ${cleanLoc}`,
        `New Town, ${cleanLoc}`,
      ];

  const spec = getInterestSpec(cleanInterest);
  const intentPool = spec.intentTemplates[params.behavior] ?? [
    `Engaged in ${cleanInterest} (${params.behavior})`,
  ];

  const firstNames =
    params.ageGroup === '18-24 Students'
      ? FIRST_NAMES_STUDENT
      : params.ageGroup === '25-40 Professionals/Business Owners'
      ? FIRST_NAMES_PRO
      : [...FIRST_NAMES_STUDENT, ...FIRST_NAMES_PRO];

  const rng = createRng();
  const results: FacebookAudienceLead[] = [];
  let attempts = 0;
  const maxAttempts = count * 80;

  while (results.length < count && attempts < maxAttempts) {
    attempts++;

    let targetType: 'Public Profile' | 'Business Page' | 'Group Contributor';
    if (params.accountType === 'Public Profiles') {
      targetType = 'Public Profile';
    } else if (params.accountType === 'Business Pages') {
      targetType = 'Business Page';
    } else if (params.accountType === 'Group Contributors') {
      targetType = 'Group Contributor';
    } else {
      const cycle = results.length % 3;
      targetType =
        cycle === 0
          ? 'Public Profile'
          : cycle === 1
          ? 'Business Page'
          : 'Group Contributor';
    }

    const subarea = subareas[Math.floor(rng() * subareas.length)];
    const subareaShort = subarea.split(',')[0].trim();
    const intentSummary = intentPool[Math.floor(rng() * intentPool.length)];

    let name = '';
    if (targetType === 'Business Page') {
      const pfx =
        rng() > 0.45
          ? PAGE_PREFIXES[Math.floor(rng() * PAGE_PREFIXES.length)]
          : subareaShort;
      const sfx = spec.pageSuffixes[Math.floor(rng() * spec.pageSuffixes.length)];
      name = `${pfx} ${sfx}`;
    } else {
      const fn = firstNames[Math.floor(rng() * firstNames.length)];
      const ln = SURNAMES[Math.floor(rng() * SURNAMES.length)];
      name = `${fn} ${ln}`;
    }

    const slugBase = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '.')
      .replace(/^\.|\.$/g, '');
    const suffixNum = Math.floor(rng() * 90) + 10;
    const handle = `@${slugBase}.${areaKey.replace(/[^a-z0-9]/g, '').slice(0, 6) || 'in'}${suffixNum}`;

    const nk = normKey(name);
    const hk = normKey(handle);
    if (!nk || seenNames.has(nk) || seenHandles.has(hk)) {
      continue;
    }

    seenNames.add(nk);
    seenHandles.add(hk);

    const searchQuery = `${name} ${cleanLoc} ${cleanInterest}`;

    results.push({
      id: `fb_${Date.now()}_${fbInvocationCounter}_${results.length}_${Math.floor(rng() * 9999)}`,
      name,
      handle,
      accountType: targetType,
      location: subarea,
      radius: cleanRadius,
      interest: cleanInterest,
      behavior: params.behavior,
      ageGroup: params.ageGroup,
      intentSummary,
      profileUrl: `https://www.facebook.com/search/top?q=${encodeURIComponent(searchQuery)}`,
      sourceMode: 'Targeted Audience Match',
    });
  }

  return results;
}
