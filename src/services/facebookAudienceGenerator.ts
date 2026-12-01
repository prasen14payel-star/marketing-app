export type FacebookInterestOption =
  | 'Student (School / College)'
  | 'Businessman / Shop Owner'
  | 'Teacher / Professor / Tutor'
  | 'Job Seeker / Fresher'
  | 'Stock Market Trader / Investor'
  | 'Homemaker / Housewife'
  | 'Freelancer / Content Creator'
  | 'Working Professional / Salaried Employee'
  | 'Coaching Center & Tuition'
  | 'Doctor / Clinic / Pharmacy'
  | 'Real Estate / Property Dealer'
  | 'Startup / Small Business Founder'
  | 'NGO / Social Organization'
  | 'Restaurant / Cafe / Sweet Shop'
  | 'Salon / Beauty Parlour / Gym'
  | 'Electronics / Mobile Store'
  | 'Garments / Fashion Boutique'
  | 'Custom (Type Your Own Category...)'
  | (string & {});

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

export function getFacebookMessageUrl(profileUrl: string): string {
  try {
    const parsed = new URL(profileUrl);
    if (parsed.hostname.includes('facebook.com')) {
      const cleanedPath = parsed.pathname.replace(/^\/+|\/+$/g, '');
      const isDirectSlug =
        cleanedPath &&
        !cleanedPath.includes('/') &&
        !cleanedPath.startsWith('search') &&
        !cleanedPath.startsWith('groups') &&
        !cleanedPath.startsWith('pages') &&
        !cleanedPath.startsWith('profile.php');
      if (isDirectSlug) {
        return `https://m.me/${cleanedPath}`;
      }
    }
  } catch {
    // Fallback to original URL
  }
  return profileUrl;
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

  if (lower.includes('student')) {
    return {
      pageSuffixes: [
        'College & School Students Hub',
        'Youth Career & IT Learners',
        'Campus & Skill Forum',
        'ADCA & Computer Student Circle',
        'NextGen Scholars Network',
      ],
      intentTemplates: {
        'Actively Looking for Courses': [
          'College/school student asking about ADCA, Tally Prime & practical IT batches',
          'Searching for weekend & evening computer certification near campus',
          'Interested in job-oriented computer & stock market basics after exams',
        ],
        'Local Business / Shop Owner': [
          'Student assisting family shop & learning Tally GST billing',
          'Exploring side-hustle digital marketing & campus promotion skills',
          'Learning practical accounting & spreadsheet skills for family business',
        ],
        'Page Admin / Decision Maker': [
          'Manages local college student community & admission updates page',
          'Coordinates campus batch info & career workshops for peers',
          'Runs local student helpdesk & study notes Facebook group',
        ],
        'Engaged in Educational Groups': [
          'Active daily in local college notice, scholarship & skill groups',
          'Comments on computer course demo & placement posts',
          'Engaged in career-ready certification discussions',
        ],
        'Recent Career Seeker': [
          'Final-year student preparing for placements with practical computer skills',
          'Looking for affordable certified ADCA/DCA training right away',
          'Exploring internships & digital marketing skills alongside college',
        ],
      },
    };
  }

  if (lower.includes('businessman') || lower.includes('shop owner')) {
    return {
      pageSuffixes: [
        'Local Merchants & Traders Forum',
        'Vyapar & Shop Growth Hub',
        'Retail Owners Digital Circle',
        'Market Business Collective',
        'Store Owners & Billing Network',
      ],
      intentTemplates: {
        'Actively Looking for Courses': [
          'Shop owner looking for Tally Prime GST training for billing staff',
          'Interested in learning WhatsApp & Facebook marketing for local shop',
          'Wants practical Excel inventory & computerized billing skills',
        ],
        'Local Business / Shop Owner': [
          'Active local business owner seeking more daily walk-in & WhatsApp leads',
          'Looking for complete Digital Marketing, promo posters & Meta ad setup',
          'Wants automated WhatsApp customer offers & festival greetings',
        ],
        'Page Admin / Decision Maker': [
          'Admin of local storefront business page looking to scale online orders',
          'Managing local trader association updates & vendor offers',
          'Decision maker exploring cost-effective social media promotion',
        ],
        'Engaged in Educational Groups': [
          'Asks questions in local entrepreneur & GST billing FB groups',
          'Engages with retail lead-generation & business growth tips',
          'Follows small-business online marketing threads',
        ],
        'Recent Career Seeker': [
          'Expanding family business with modern digital storefront & billing',
          'Seeking fast digital transformation for local retail shop',
          'Learning online lead automation to grow store revenue',
        ],
      },
    };
  }

  if (lower.includes('teacher') || lower.includes('professor') || lower.includes('tutor')) {
    return {
      pageSuffixes: [
        'Educators & Tutors Network',
        'Academic Mentors Guild',
        'Teachers Digital Classroom Hub',
        'Private Tutors Collective',
        'Faculty & Pedagogy Circle',
      ],
      intentTemplates: {
        'Actively Looking for Courses': [
          'Tutor looking to upgrade digital presentation, Excel & online teaching tools',
          'Interested in stock market wealth management & computer productivity',
          'Searching for smart classroom & AI content creation skills',
        ],
        'Local Business / Shop Owner': [
          'Runs private tuition batches & wants more student admissions online',
          'Looking for Digital Marketing & WhatsApp parent-broadcast promotion',
          'Wants branded admission posters & short promo reels for new batches',
        ],
        'Page Admin / Decision Maker': [
          'Administers active local study notes & teacher guidance FB page',
          'Manages batch announcements for school & competitive students',
          'Recommends trusted computer training & career institutes to students',
        ],
        'Engaged in Educational Groups': [
          'Mentors students regularly in local academic & exam prep FB groups',
          'Shares study resources & career skill advice with learners',
          'Active in educator communities across North 24 Parganas & Kolkata',
        ],
        'Recent Career Seeker': [
          'Young tutor building an independent online/offline coaching brand',
          'Exploring additional income streams via Stock Market & digital courses',
          'Seeking digital promotion support to fill upcoming tuition batches',
        ],
      },
    };
  }

  if (lower.includes('job seeker') || lower.includes('fresher')) {
    return {
      pageSuffixes: [
        'Freshers & Job Alerts Network',
        'Career & Placement Aspirants',
        'Office Jobs & Skill Circle',
        'WB Govt & Private Job Seekers',
        'Youth Employment Forum',
      ],
      intentTemplates: {
        'Actively Looking for Courses': [
          'Searching for job-ready ADCA, Advanced Excel & Tally Prime GST batches',
          'Needs valid computer certificate & practical typing/office skills',
          'Looking for fast-track career course with placement assistance',
        ],
        'Local Business / Shop Owner': [
          'Seeking part-time billing/back-office work at local shops & firms',
          'Exploring freelance digital marketing services to earn independently',
          'Learning practical accounting & office automation for immediate work',
        ],
        'Page Admin / Decision Maker': [
          'Shares daily walk-in interview & local job vacancy alerts on Facebook',
          'Coordinates local fresher guidance & resume-building threads',
          'Active contributor in regional recruitment & training pages',
        ],
        'Engaged in Educational Groups': [
          'Active daily in Kolkata/Barasat job vacancy & exam prep FB groups',
          'Asks about recognized ADCA certificates & Tally interview prep',
          'Engages with career-building & computer training posts',
        ],
        'Recent Career Seeker': [
          'Fresher actively applying for office executive, accounts & MIS roles',
          'Looking for hands-on computer & digital skill upgrade this month',
          'Ready to enroll in practical morning/evening training classes',
        ],
      },
    };
  }

  if (lower.includes('stock') || lower.includes('trader') || lower.includes('investor')) {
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

  if (lower.includes('homemaker') || lower.includes('housewife')) {
    return {
      pageSuffixes: [
        'Women Entrepreneurs & Homemakers Hub',
        'Home-Based Business Circle',
        'Smart Moms & Skills Community',
        'Boutique & Home Bakers Network',
        'Independent Women Guild',
      ],
      intentTemplates: {
        'Actively Looking for Courses': [
          'Interested in flexible daytime computer basics, Tally or Stock Market classes',
          'Looking to learn Digital Marketing to start a home-based venture',
          'Searching for beginner-friendly online earning & practical IT skills',
        ],
        'Local Business / Shop Owner': [
          'Runs home-based boutique, catering or craft business seeking FB customers',
          'Needs affordable Digital Marketing, offer posters & WhatsApp order setup',
          'Looking to grow local neighborhood repeat buyers via social media',
        ],
        'Page Admin / Decision Maker': [
          'Manages local women entrepreneurship & home-business showcase page',
          'Active seller in local ladies fashion & food Facebook groups',
          'Organizes neighborhood exhibitions & festive pop-up promotions',
        ],
        'Engaged in Educational Groups': [
          'Active in work-from-home skill, stock market & craft FB communities',
          'Asks about flexible afternoon batches & self-reliance courses',
          'Engages with social selling & online marketing tutorials',
        ],
        'Recent Career Seeker': [
          'Restarting career with practical MS Office, Tally Prime or digital skills',
          'Looking for flexible work-from-home / part-time income skills',
          'Exploring guided stock market investing & social media management',
        ],
      },
    };
  }

  if (lower.includes('freelanc') || lower.includes('content creator')) {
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
          'Independent creator/service provider scaling client bookings online',
          'Looking to learn self-managed social media & poster/reel automation',
          'Wants automated WhatsApp follow-up for freelance & brand inquiries',
        ],
        'Page Admin / Decision Maker': [
          'Runs creative studio / reels & portfolio page on Facebook',
          'Manages local freelancer & remote skill-sharing community',
          'Connects local businesses with trained digital media talent',
        ],
        'Engaged in Educational Groups': [
          'Active in Canva, Video Editing & freelancing mentorship FB groups',
          'Follows discussions on landing local & remote digital clients',
          'Engaged with AI productivity & creator monetization threads',
        ],
        'Recent Career Seeker': [
          'Building freelance/creator income alongside college or part-time work',
          'Seeking client-ready computer, design & Meta Ads skills',
          'Exploring flexible remote/freelance project workflows',
        ],
      },
    };
  }

  if (lower.includes('working professional') || lower.includes('salaried')) {
    return {
      pageSuffixes: [
        'Working Professionals Circle',
        'Weekend Upskilling Network',
        'Corporate & Accounts Guild',
        'Executive Career & Finance Hub',
        'Salaried Investors Forum',
      ],
      intentTemplates: {
        'Actively Looking for Courses': [
          'Looking for Sunday/evening batches in Advanced Excel, MIS & Tally Prime',
          'Interested in weekend Stock Market Trading & wealth-building classes',
          'Wants fast promotion through practical AI & Digital Marketing skills',
        ],
        'Local Business / Shop Owner': [
          'Planning a side business alongside job & exploring digital promotion',
          'Seeking part-time equity/swing trading mentorship for extra income',
          'Looking for automated social media tools for side hustle',
        ],
        'Page Admin / Decision Maker': [
          'Manages alumni or local office-commuter update page on Facebook',
          'Coordinates team skill upgrades & corporate training inquiries',
          'Shares finance, career growth & weekend workshop posts',
        ],
        'Engaged in Educational Groups': [
          'Active in Excel automation, GST compliance & personal finance groups',
          'Engages with weekend career advancement & stock market threads',
          'Follows practical upskilling posts after office hours',
        ],
        'Recent Career Seeker': [
          'Working executive aiming for senior accounts/MIS/marketing switch',
          'Upgrading resume with Tally GST & AI productivity certification',
          'Seeking weekend practical training near metro/railway station',
        ],
      },
    };
  }

  if (lower.includes('coaching') || lower.includes('tuition')) {
    return {
      pageSuffixes: [
        'Coaching & Tuition Network',
        'Academic & Exam Academy Hub',
        'Scholars & Batch Promoters',
        'Tutorial Centers Collective',
        'Admission Growth Circle',
      ],
      intentTemplates: {
        'Actively Looking for Courses': [
          'Coaching center exploring computer lab or skill-partner tie-ups',
          'Interested in training faculty on digital tools & smart marketing',
          'Looking for certified ADCA/Tally add-on modules for students',
        ],
        'Local Business / Shop Owner': [
          'Coaching/tuition owner wanting higher student admissions via Meta Ads',
          'Seeking branded admission posters, promo reels & WhatsApp follow-up',
          'Looking for complete Digital Marketing to fill new academic batches',
        ],
        'Page Admin / Decision Maker': [
          'Runs active coaching institute Facebook Page posting batch results',
          'Decision maker looking to automate student inquiry & fee reminders',
          'Manages local education community & competitive exam alerts',
        ],
        'Engaged in Educational Groups': [
          'Active in local tuition, WBCHSE & competitive prep Facebook groups',
          'Shares admission notices & seeks better local student reach',
          'Follows edtech marketing & admission funnel discussions',
        ],
        'Recent Career Seeker': [
          'Expanding tuition classes into full-scale local coaching academy',
          'Seeking digital branding & lead automation to attract parents/students',
          'Partnering with career institutes for value-added student courses',
        ],
      },
    };
  }

  if (lower.includes('doctor') || lower.includes('clinic') || lower.includes('pharmacy')) {
    return {
      pageSuffixes: [
        'Clinics & Healthcare Network',
        'Medical & Pharmacy Owners Hub',
        'Wellness & Diagnostics Forum',
        'Healthcare Digital Connect',
        'Local MedTech & Care Circle',
      ],
      intentTemplates: {
        'Actively Looking for Courses': [
          'Clinic/pharmacy looking for Tally billing & reception staff training',
          'Interested in healthcare digital presence & local patient trust',
          'Seeking Excel & computerized inventory training for pharmacy staff',
        ],
        'Local Business / Shop Owner': [
          'Clinic/diagnostic/pharmacy owner wanting local Google & FB visibility',
          'Seeking Digital Marketing for health checkup camps & patient bookings',
          'Needs automated WhatsApp appointment & medicine refill reminders',
        ],
        'Page Admin / Decision Maker': [
          'Administers local polyclinic or diagnostic center Facebook Page',
          'Decision maker looking for professional health awareness posters/reels',
          'Coordinates doctor chamber timings & patient inquiry desk',
        ],
        'Engaged in Educational Groups': [
          'Shares wellness tips & diagnostic camp updates in local city groups',
          'Engages with healthcare marketing & clinic management discussions',
          'Active in local medical & pharmacy association communities',
        ],
        'Recent Career Seeker': [
          'Opening new pharmacy/diagnostic center seeking fast local awareness',
          'Looking for patient lead generation & WhatsApp follow-up setup',
          'Hiring/training front-desk staff in computerized billing & CRM',
        ],
      },
    };
  }

  if (lower.includes('real estate') || lower.includes('property')) {
    return {
      pageSuffixes: [
        'Real Estate & Property Circle',
        'Home Buyers & Builders Hub',
        'Plots & Flats Advisors',
        'Realty Brokers Network',
        'Local Developers & Estates',
      ],
      intentTemplates: {
        'Actively Looking for Courses': [
          'Property agent learning Meta Lead Ads & digital property showcasing',
          'Looking for video reel editing & WhatsApp CRM automation training',
          'Interested in real estate marketing & investment fundamentals',
        ],
        'Local Business / Shop Owner': [
          'Property dealer/developer needing verified buyer leads in local area',
          'Seeking complete Digital Marketing for flat/plot site-visit bookings',
          'Needs automated WhatsApp property brochure & follow-up alerts',
        ],
        'Page Admin / Decision Maker': [
          'Manages active residential flats & land listings Facebook Page',
          'Decision maker running sponsored local property campaigns',
          'Admin of city home-buyers & rental housing FB group',
        ],
        'Engaged in Educational Groups': [
          'Posts flats, plots & commercial space listings in local FB groups',
          'Engages with property lead-gen & Facebook Ads optimization tips',
          'Active in regional realtors & housing society networks',
        ],
        'Recent Career Seeker': [
          'New real estate consultant building a local buyer/seller pipeline',
          'Looking for high-converting property posters, reels & lead follow-up',
          'Seeking digital marketing support to close faster site visits',
        ],
      },
    };
  }

  if (lower.includes('startup') || lower.includes('small business') || lower.includes('founder')) {
    return {
      pageSuffixes: [
        'Startups & Founders Collective',
        'MSME & New Ventures Hub',
        'Young Founders Growth Circle',
        'Local D2C & Service Brands',
        'Entrepreneurs Launchpad',
      ],
      intentTemplates: {
        'Actively Looking for Courses': [
          'Founder looking to master Digital Marketing, Meta Ads & Tally GST',
          'Upskilling early team in office automation, design & outreach',
          'Searching for practical business growth & AI marketing workflows',
        ],
        'Local Business / Shop Owner': [
          'Small business founder seeking consistent online leads on a budget',
          'Looking for full-stack Digital Marketing, branding & WhatsApp CRM',
          'Wants automated social media posting & local customer acquisition',
        ],
        'Page Admin / Decision Maker': [
          'Founder running startup brand page looking to scale regional reach',
          'Decision maker open to digital marketing & software partnerships',
          'Active in local MSME & young entrepreneur networks',
        ],
        'Engaged in Educational Groups': [
          'Participates in startup growth, Meta Ads & B2B lead-gen FB groups',
          'Shares early-stage scaling challenges & seeks marketing tools',
          'Follows AI automation & small-business digital playbooks',
        ],
        'Recent Career Seeker': [
          'Newly launched founder building initial 100 local clients online',
          'Looking for affordable branding posters, promo reels & outreach tools',
          'Exploring cost-effective lead discovery & WhatsApp automation',
        ],
      },
    };
  }

  if (lower.includes('ngo') || lower.includes('social organization')) {
    return {
      pageSuffixes: [
        'Social Welfare & NGO Network',
        'Community Impact Collective',
        'Youth & Education Trusts',
        'Volunteer & Seva Forum',
        'Civic & Skill Foundations',
      ],
      intentTemplates: {
        'Actively Looking for Courses': [
          'NGO coordinating subsidized computer & skill training for youth',
          'Looking for ADCA/DCA skill partners & digital literacy workshops',
          'Training volunteers in social media storytelling & Excel reporting',
        ],
        'Local Business / Shop Owner': [
          'Social trust seeking wider local visibility for charity & skill drives',
          'Needs outreach posters, event reels & volunteer WhatsApp broadcasts',
          'Looking for digital promotion support for community camps',
        ],
        'Page Admin / Decision Maker': [
          'Manages local NGO/foundation page sharing community impact stories',
          'Secretary/coordinator partnering with training centers for youth jobs',
          'Organizes free career counseling & blood/health camps locally',
        ],
        'Engaged in Educational Groups': [
          'Active in youth empowerment, free skill & education FB groups',
          'Connects underprivileged students with practical career institutes',
          'Follows community grant, CSR & volunteer outreach discussions',
        ],
        'Recent Career Seeker': [
          'Social worker/volunteer launching local youth skill initiative',
          'Looking for digital outreach & career-training collaborations',
          'Building volunteer & donor communication channels on WhatsApp/FB',
        ],
      },
    };
  }

  if (lower.includes('restaurant') || lower.includes('cafe') || lower.includes('sweet')) {
    return {
      pageSuffixes: [
        'Foodies, Cafes & Sweets Hub',
        'Local Dining & Kitchens Guild',
        'Bistro & Confectionery Circle',
        'Food Delivery & Dine-In Pages',
        'Culinary & Mishtanna Network',
      ],
      intentTemplates: {
        'Actively Looking for Courses': [
          'Cafe/restaurant owner training manager in Tally billing & social ads',
          'Interested in food reel creation & local Instagram/FB promotion',
          'Looking for staff upskilling in POS billing & customer service',
        ],
        'Local Business / Shop Owner': [
          'Restaurant/sweet shop wanting more local dine-in & party orders',
          'Needs mouth-watering combo offer posters, festival reels & Meta Ads',
          'Looking to build WhatsApp VIP menu & festive pre-order broadcasts',
        ],
        'Page Admin / Decision Maker': [
          'Administers popular local food joint or sweet shop Facebook Page',
          'Decision maker seeking weekly social creatives & local foodie reach',
          'Active in city food review & weekend dining recommendation groups',
        ],
        'Engaged in Educational Groups': [
          'Posts daily specials & festive sweet hampers in neighborhood groups',
          'Engages with restaurant marketing & Zomato/direct-order tips',
          'Active in local hospitality & catering owner communities',
        ],
        'Recent Career Seeker': [
          'Cloud kitchen or new cafe founder looking for rapid local awareness',
          'Seeking affordable Digital Marketing to drive weekend footfall',
          'Building direct WhatsApp repeat-order customer base',
        ],
      },
    };
  }

  if (lower.includes('salon') || lower.includes('beauty') || lower.includes('parlour') || lower.includes('gym')) {
    return {
      pageSuffixes: [
        'Beauty, Salon & Fitness Hub',
        'Makeover & Wellness Studios',
        'Unisex Parlours & Gyms Guild',
        'Bridal & Fitness Community',
        'Local Lifestyle & Grooming',
      ],
      intentTemplates: {
        'Actively Looking for Courses': [
          'Salon/gym owner learning Instagram Reels & Meta Ads for bookings',
          'Interested in staff CRM & WhatsApp appointment follow-up skills',
          'Looking for social media content design for seasonal offers',
        ],
        'Local Business / Shop Owner': [
          'Parlour/salon/gym wanting bridal bookings & monthly memberships',
          'Needs eye-catching festive discount posters, promo reels & local ads',
          'Seeking automated WhatsApp appointment reminders & renewal nudges',
        ],
        'Page Admin / Decision Maker': [
          'Manages local bridal studio, salon or fitness club Facebook Page',
          'Decision maker investing in geo-targeted Meta Ads within 5–10 km',
          'Active promoter of transformation reels & membership packages',
        ],
        'Engaged in Educational Groups': [
          'Shares grooming, bridal & fitness transformation tips in local groups',
          'Engages with salon/gym lead-generation & branding discussions',
          'Follows local lifestyle & wedding vendor collaboration posts',
        ],
        'Recent Career Seeker': [
          'Launching new boutique salon or fitness studio seeking founding members',
          'Looking for fast local lead generation & WhatsApp booking automation',
          'Building regular neighborhood clientele via Facebook & Instagram',
        ],
      },
    };
  }

  if (lower.includes('electronics') || lower.includes('mobile')) {
    return {
      pageSuffixes: [
        'Mobile & Electronics Dealers',
        'Gadgets & Telecom Plaza Hub',
        'Smartphones & Appliances Guild',
        'Tech Retail & EMI Circle',
        'Local Electronics Merchants',
      ],
      intentTemplates: {
        'Actively Looking for Courses': [
          'Store owner training staff in Tally Prime GST & serial inventory',
          'Interested in local Meta Ads & WhatsApp catalog marketing',
          'Looking for quick product-reel & festive offer poster tools',
        ],
        'Local Business / Shop Owner': [
          'Mobile/electronics store wanting local EMI & exchange inquiries',
          'Needs festival sale posters, gadget promo reels & WhatsApp follow-up',
          'Seeking complete Digital Marketing to compete with online portals',
        ],
        'Page Admin / Decision Maker': [
          'Runs local smartphone & home-appliance showroom Facebook Page',
          'Posts unboxing reels & zero-down-payment offers for nearby buyers',
          'Decision maker looking to automate customer stock & price replies',
        ],
        'Engaged in Educational Groups': [
          'Active in local gadget buy/sell & smartphone launch FB communities',
          'Follows electronics retail marketing & Tally GST accounting threads',
          'Shares showroom deals in neighborhood marketplace groups',
        ],
        'Recent Career Seeker': [
          'Mobile shop/repair studio expanding into full gadget accessories retail',
          'Seeking local customer acquisition via Facebook & WhatsApp',
          'Looking for computerized billing & automated buyer reminders',
        ],
      },
    };
  }

  if (lower.includes('garment') || lower.includes('fashion') || lower.includes('boutique')) {
    return {
      pageSuffixes: [
        'Boutiques & Garments Collective',
        'Saree & Fashion Sellers Hub',
        'Apparel & Ethnic Wear Network',
        'Local Designers & Tailors',
        'Trendy Fashion Showrooms',
      ],
      intentTemplates: {
        'Actively Looking for Courses': [
          'Boutique owner learning Facebook Live selling, Reels & Meta Ads',
          'Training showroom staff in Tally Prime billing & size inventory',
          'Interested in digital catalog creation & WhatsApp commerce',
        ],
        'Local Business / Shop Owner': [
          'Garment/boutique owner seeking festive & wedding season buyers',
          'Needs attractive collection posters, lookbook reels & local ads',
          'Wants automated WhatsApp broadcast alerts for new stock arrivals',
        ],
        'Page Admin / Decision Maker': [
          'Administers active saree/ethnic boutique Facebook Page & Live sales',
          'Decision maker seeking consistent local footfall & online orders',
          'Manages local fashion showcase & festive exhibition promotions',
        ],
        'Engaged in Educational Groups': [
          'Posts boutique collections & seasonal offers in women/city FB groups',
          'Engages with apparel e-commerce & Meta catalog ad strategies',
          'Active in local textile & fashion entrepreneur communities',
        ],
        'Recent Career Seeker': [
          'Growing home boutique into a branded retail & online fashion label',
          'Looking for affordable Digital Marketing & WhatsApp order automation',
          'Building loyal repeat buyers across Barasat & Kolkata neighborhoods',
        ],
      },
    };
  }

  // Custom category fallback — 100% tailored to the user's exact custom category/interest text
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
