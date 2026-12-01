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
  | 'Business Pages'
  | 'Public Groups';

export interface FacebookAudienceLead {
  id: string;
  name: string;
  handle: string;
  accountType: 'Business Page' | 'Public Group' | 'Public Profile';
  location: string;
  radius: string;
  interest: string;
  behavior: string;
  ageGroup: string;
  intentSummary: string;
  profileUrl: string;
  sourceMode: string;
}

export function sanitizeFacebookQuery(text: string): string {
  return text
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildCleanFacebookSearchUrl(lead: {
  name: string;
  location: string;
  accountType?: string;
}): string {
  const cleanName = sanitizeFacebookQuery(lead.name);
  const rawCity = (lead.location || '').split(',')[0] || lead.location || '';
  const cleanCity = sanitizeFacebookQuery(rawCity);
  const cleanQuery = [cleanName, cleanCity].filter(Boolean).join(' ').trim() || 'Kolkata';

  const typeLower = (lead.accountType || '').toLowerCase();
  const isGroup =
    typeLower.includes('group') || /\b(group|forum|community|circle|club)\b/i.test(lead.name);

  return isGroup
    ? `https://www.facebook.com/search/groups/?q=${encodeURIComponent(cleanQuery)}`
    : `https://www.facebook.com/search/pages/?q=${encodeURIComponent(cleanQuery)}`;
}

export function normalizeFacebookUrl(
  rawUrl: string | undefined,
  lead: { name: string; location: string; accountType?: string }
): string {
  const trimmed = (rawUrl || '').trim();
  const normalizedProtocol = trimmed.replace(/^https?:\/\/(m\.|web\.|mobile\.)?facebook\.com\//i, 'https://www.facebook.com/');
  if (
    normalizedProtocol.startsWith('https://www.facebook.com/') &&
    !normalizedProtocol.includes('/search/top')
  ) {
    return normalizedProtocol;
  }
  return buildCleanFacebookSearchUrl(lead);
}

export function getFacebookMessageUrl(_profileUrl?: string): string {
  return 'https://www.facebook.com/messages/new';
}
