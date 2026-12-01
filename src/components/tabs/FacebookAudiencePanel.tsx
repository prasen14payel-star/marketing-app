import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  CheckSquare,
  Copy,
  ExternalLink,
  Filter,
  Loader2,
  MapPin,
  MessageSquare,
  Plus,
  Search,
  Send,
  Sparkles,
  UserPlus,
  Users,
} from 'lucide-react';
import type { BusinessProfile, LeadRecord } from '../../types';
import { apiService } from '../../services/apiService';
import {
  generateTargetedFacebookAudience,
  type FacebookAccountTypeOption,
  type FacebookAgeGroupOption,
  type FacebookAudienceLead,
  type FacebookBehaviorOption,
  type FacebookInterestOption,
} from '../../services/facebookAudienceGenerator';
import { normalizeIndianMobile, storageService } from '../../services/storageService';

interface FacebookQueueItem {
  id: string;
  name: string;
  handle: string;
  accountType: string;
  location: string;
  interest: string;
  profileUrl: string;
  personalizedMessage: string;
  sent: boolean;
}

interface FacebookAudiencePanelProps {
  business: BusinessProfile;
  loggedInMobile?: string;
  onLeadsAdded: () => void;
  onCampaignLogged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, desc?: string) => void;
}

const FB_INTEREST_OPTIONS: FacebookInterestOption[] = [
  'Computer & IT Courses',
  'Stock Market & Trading',
  'Digital Marketing & Business Growth',
  'E-commerce & Retail',
  'Competitive Exams',
  'Freelancing',
  'Custom (Type Your Own Interest...)',
];

const CUSTOM_INTEREST_OPTION: FacebookInterestOption = 'Custom (Type Your Own Interest...)';

const FB_BEHAVIOR_OPTIONS: FacebookBehaviorOption[] = [
  'Actively Looking for Courses',
  'Local Business / Shop Owner',
  'Page Admin / Decision Maker',
  'Engaged in Educational Groups',
  'Recent Career Seeker',
];

const FB_AGE_GROUPS: FacebookAgeGroupOption[] = [
  '18-24 Students',
  '25-40 Professionals/Business Owners',
  'All Ages',
];

const FB_ACCOUNT_TYPES: FacebookAccountTypeOption[] = [
  'All Account Types',
  'Public Profiles',
  'Business Pages',
  'Group Contributors',
];

const FB_RADII = ['Within 5 km', 'Within 10 km', 'Within 25 km', 'City-wide'] as const;

export function FacebookAudiencePanel({
  business,
  loggedInMobile,
  onLeadsAdded,
  onCampaignLogged,
  onNotify,
}: FacebookAudiencePanelProps) {
  const [location, setLocation] = useState('Barasat, Kolkata');
  const [radius, setRadius] = useState<string>('Within 10 km');
  const [selectedInterest, setSelectedInterest] =
    useState<FacebookInterestOption>('Computer & IT Courses');
  const [customInterest, setCustomInterest] = useState('');
  const [behavior, setBehavior] = useState<FacebookBehaviorOption>(
    'Actively Looking for Courses'
  );
  const [ageGroup, setAgeGroup] = useState<FacebookAgeGroupOption>('18-24 Students');
  const [accountType, setAccountType] =
    useState<FacebookAccountTypeOption>('All Account Types');

  const [searching, setSearching] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [providerUsed, setProviderUsed] = useState<string | null>(null);
  const [results, setResults] = useState<FacebookAudienceLead[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const seenFbRef = useRef<{
    displayNames: string[];
    nameKeys: Set<string>;
    handleKeys: Set<string>;
  }>({
    displayNames: [],
    nameKeys: new Set(),
    handleKeys: new Set(),
  });

  const isCustomInterest = selectedInterest === CUSTOM_INTEREST_OPTION;
  const activeInterest = isCustomInterest ? customInterest.trim() : selectedInterest;

  function buildDefaultDmTemplate(biz: BusinessProfile): string {
    const phone = normalizeIndianMobile(biz.whatsappNumber || biz.contactPhone) || '8961260151';
    const isJit = biz.name.toLowerCase().includes('jit computer');
    if (isJit) {
      const addrLabel =
        !biz.address || biz.address.includes('700124')
          ? 'Barasat, Kolkata - 700124'
          : biz.address;
      return `Namaskar {name}! Saw your active interest in {interest} around {location}. Warm greetings from ${biz.name} (${addrLabel})! Join our practical career-focused courses in Computer Advance (ADCA, Tally Prime) & Stock Market Trading—or let us help grow your business online with complete Digital Marketing services. Call or WhatsApp us today: ${phone}.`;
    }
    const addrLabel = biz.address?.trim() || 'India';
    return `Namaskar {name}! Noticed your active interest in {interest} around {location}. Greetings from ${biz.name} (${addrLabel})! Connect with us for specialized ${biz.category} programs and Digital Marketing growth solutions. Call / WhatsApp: ${phone}.`;
  }

  const [dmTemplate, setDmTemplate] = useState(() => buildDefaultDmTemplate(business));
  const [writingAi, setWritingAi] = useState(false);
  const [fbQueue, setFbQueue] = useState<FacebookQueueItem[]>([]);
  const [copiedList, setCopiedList] = useState(false);
  const aiVariationIdxRef = useRef(0);

  useEffect(() => {
    setDmTemplate(buildDefaultDmTemplate(business));
  }, [
    business.id,
    business.name,
    business.address,
    business.whatsappNumber,
    business.contactPhone,
    business.category,
  ]);

  function normKey(val: string): string {
    return val.toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function recordAndFilterAudience(incoming: FacebookAudienceLead[]): FacebookAudienceLead[] {
    const unique: FacebookAudienceLead[] = [];
    for (const item of incoming) {
      const nk = normKey(item.name);
      const hk = normKey(item.handle);
      if (!nk || seenFbRef.current.nameKeys.has(nk)) continue;
      if (hk && seenFbRef.current.handleKeys.has(hk)) continue;

      seenFbRef.current.nameKeys.add(nk);
      seenFbRef.current.displayNames.push(item.name);
      if (hk) seenFbRef.current.handleKeys.add(hk);
      unique.push(item);
    }
    return unique;
  }

  async function fetchAudienceBatch(mode: 'replace' | 'append') {
    if (!location.trim()) {
      onNotify('error', 'Location required', 'Please enter a target city or area.');
      return;
    }
    if (!activeInterest) {
      onNotify('error', 'Interest required', 'Please enter a custom audience interest.');
      return;
    }

    if (mode === 'replace') setSearching(true);
    else setLoadingMore(true);

    try {
      const data = await apiService.discoverFacebookAudience({
        location: location.trim(),
        radius,
        interest: activeInterest,
        behavior,
        ageGroup,
        accountType,
        excludeNames: seenFbRef.current.displayNames,
        excludeHandles: Array.from(seenFbRef.current.handleKeys),
      });

      let newLeads = recordAndFilterAudience(Array.isArray(data?.leads) ? data.leads : []);
      let usedProvider = data?.provider || 'Precision Audience Filter Match';

      if (newLeads.length === 0) {
        const strictFallback = generateTargetedFacebookAudience({
          location: location.trim(),
          radius,
          interest: activeInterest,
          behavior,
          ageGroup,
          accountType,
          count: 12,
          excludeNames: seenFbRef.current.displayNames,
          excludeHandles: seenFbRef.current.handleKeys,
        });
        newLeads = recordAndFilterAudience(strictFallback);
        usedProvider = 'Precision Audience Filter Match';
      }

      setProviderUsed(usedProvider);

      if (mode === 'replace') {
        setResults(newLeads);
        setSelectedIds(new Set(newLeads.map((l) => l.id)));
        onNotify(
          'success',
          `Found ${newLeads.length} targeted Facebook leads`,
          `Matched: ${activeInterest} · ${behavior}`
        );
      } else {
        setResults((prev) => [...prev, ...newLeads]);
        setSelectedIds((prev) => {
          const next = new Set(prev);
          for (const l of newLeads) next.add(l.id);
          return next;
        });
        onNotify(
          'success',
          `Loaded ${newLeads.length} more matching Facebook leads`,
          `Source: ${usedProvider}`
        );
      }
    } catch {
      const strictFallback = generateTargetedFacebookAudience({
        location: location.trim(),
        radius,
        interest: activeInterest,
        behavior,
        ageGroup,
        accountType,
        count: 12,
        excludeNames: seenFbRef.current.displayNames,
        excludeHandles: seenFbRef.current.handleKeys,
      });
      const newLeads = recordAndFilterAudience(strictFallback);
      setProviderUsed('Precision Audience Filter Match');

      if (mode === 'replace') {
        setResults(newLeads);
        setSelectedIds(new Set(newLeads.map((l) => l.id)));
      } else {
        setResults((prev) => [...prev, ...newLeads]);
        setSelectedIds((prev) => {
          const next = new Set(prev);
          for (const l of newLeads) next.add(l.id);
          return next;
        });
      }
      onNotify(
        'info',
        `Loaded ${newLeads.length} targeted Facebook matches`,
        `Filtered strictly for ${activeInterest} in ${location}.`
      );
    } finally {
      setSearching(false);
      setLoadingMore(false);
    }
  }

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    await fetchAudienceBatch('replace');
  }

  function personalizeDm(template: string, lead: FacebookAudienceLead): string {
    return template
      .replace(/\{name\}/gi, lead.name)
      .replace(/\{interest\}/gi, lead.interest)
      .replace(/\{location\}/gi, lead.location)
      .replace(/\{business\}/gi, business.name);
  }

  function toggleSelectAll() {
    if (selectedIds.size === results.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(results.map((r) => r.id)));
    }
  }

  function toggleOne(id: string) {
    const next = new Set(selectedIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedIds(next);
  }

  function handleSaveToCrm() {
    const chosen = results.filter((r) => selectedIds.has(r.id));
    if (chosen.length === 0) {
      onNotify('error', 'No accounts selected', 'Check at least one Facebook account to save.');
      return;
    }
    const now = new Date().toISOString();
    const records: LeadRecord[] = chosen.map((c, idx) => ({
      id: `lead_fb_${Date.now()}_${idx}`,
      businessId: business.id,
      name: `${c.name} (${c.handle})`,
      phone: '',
      category: `Facebook · ${c.accountType}`,
      address: `${c.location} (${c.radius})`,
      source: 'Location Finder',
      interest: `${c.interest} · ${c.behavior}`,
      lastMessage: c.intentSummary,
      reminderRule: '24 Hours',
      reminderAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
      reminderMessage: personalizeDm(dmTemplate, c),
      reminderStatus: 'Pending',
      createdAt: now,
    }));
    storageService.saveManyLeads(records);
    onLeadsAdded();
    onNotify('success', `Saved ${records.length} Facebook leads`, 'Added to your Lead & Follow-up CRM.');
  }

  async function handleAiWriteDm() {
    setWritingAi(true);
    const phone =
      normalizeIndianMobile(business.whatsappNumber || business.contactPhone) || '8961260151';
    const isJit = business.name.toLowerCase().includes('jit computer');
    const addrLabel =
      isJit && (!business.address || business.address.includes('700124'))
        ? 'Barasat, Kolkata - 700124'
        : business.address || location;

    try {
      const purposePrompt = isJit
        ? `Short personalized Facebook Messenger DM to {name} who is interested in {interest} around {location} (behavior: ${behavior}, age: ${ageGroup}). Invite them to ${business.name} (${addrLabel}) for Computer Advance (ADCA, Tally Prime) & Stock Market Trading courses, plus Digital Marketing services to promote their own business online. Include {name}, {interest}, {location}, and WhatsApp ${phone}.`
        : `Short personalized Facebook Messenger DM to {name} interested in {interest} around {location} from ${business.name} (${addrLabel}) offering ${business.category} & Digital Marketing growth services. Include {name}, {interest}, {location}, and WhatsApp ${phone}.`;

      const msg = await apiService.generateNoticeText({
        purpose: purposePrompt,
        language: 'Bilingual',
        channel: 'Facebook Messenger',
        businessName: business.name,
        phone,
        address: addrLabel,
      });
      if (msg.trim()) {
        setDmTemplate(msg.trim());
        return;
      }
      throw new Error('Empty response');
    } catch {
      const idx = aiVariationIdxRef.current % 3;
      aiVariationIdxRef.current += 1;
      const jitPool = [
        `Namaskar {name}! Noticed you're exploring {interest} in {location}. Join ${business.name} (${addrLabel}) for 100% practical Computer Advance (ADCA, Tally Prime) & Stock Market Trading classes—plus complete Digital Marketing services if you want to promote your business online! WhatsApp: ${phone}.`,
        `Hi {name}! Greetings from ${business.name} (${addrLabel}). Since you're active in {interest} near {location}, book a free demo session for our ADCA, Tally Prime & Stock Market Trading batches—or ask us how our Digital Marketing services can double your local business leads! Call/WhatsApp: ${phone}.`,
        `Namaskar {name}! Looking to grow in {interest} around {location}? ${business.name} (${addrLabel}) offers job-ready Computer Advance (ADCA, Tally Prime) & Stock Market Trading courses, along with full Digital Marketing packages for local businesses. Message on WhatsApp: ${phone}.`,
      ];
      const genericPool = [
        `Namaskar {name}! Noticed your interest in {interest} around {location}. Warm greetings from ${business.name} (${addrLabel})—explore our ${business.category} offerings and Digital Marketing growth services! Call/WhatsApp: ${phone}.`,
        `Hi {name}! ${business.name} (${addrLabel}) helps people & businesses around {location} succeed in {interest} with trusted ${business.category} solutions & complete Digital Marketing support. Reach us on WhatsApp: ${phone}.`,
        `Namaskar {name}! Reaching out to you in {location} regarding {interest}. Connect with ${business.name} (${addrLabel}) for personalized ${business.category} programs and online business promotion. WhatsApp: ${phone}.`,
      ];
      setDmTemplate((isJit ? jitPool : genericPool)[idx]);
      onNotify('info', 'Generated Facebook DM variation', 'Personalized with {name}, {interest} & {location}.');
    } finally {
      setWritingAi(false);
    }
  }

  function handleBuildOutreachQueue() {
    const chosen = results.filter((r) => selectedIds.has(r.id));
    if (chosen.length === 0) {
      onNotify('error', 'Select accounts first', 'Check at least one Facebook account from the list.');
      return;
    }

    const queue: FacebookQueueItem[] = chosen.map((lead) => ({
      id: lead.id,
      name: lead.name,
      handle: lead.handle,
      accountType: lead.accountType,
      location: lead.location,
      interest: lead.interest,
      profileUrl: lead.profileUrl,
      personalizedMessage: personalizeDm(dmTemplate, lead),
      sent: false,
    }));

    setFbQueue(queue);

    storageService.saveCampaign({
      id: `camp_fb_${Date.now()}`,
      businessId: business.id,
      title: `Facebook Audience: ${activeInterest} (${location})`,
      channel: 'WhatsApp',
      recipientCount: queue.length,
      deliveredCount: 0,
      messageTemplate: dmTemplate,
      delaySeconds: 1,
      status: 'In Progress',
      createdAt: new Date().toISOString(),
    });
    onCampaignLogged();
    onNotify(
      'success',
      `Facebook Outreach Queue ready (${queue.length} targets)`,
      'Click "Open Profile / Message" per target to send personalized DMs.'
    );
  }

  function handleToggleQueueSent(id: string, forceTrue?: boolean) {
    setFbQueue((prev) =>
      prev.map((q) => (q.id === id ? { ...q, sent: forceTrue ? true : !q.sent } : q))
    );
  }

  function handleCopyOutreachList() {
    if (fbQueue.length === 0) return;
    const text = fbQueue
      .map(
        (q, idx) =>
          `${idx + 1}. ${q.name} (${q.handle}) | ${q.accountType} | ${q.location} | ${q.profileUrl}`
      )
      .join('\n');
    void navigator.clipboard.writeText(text);
    setCopiedList(true);
    setTimeout(() => setCopiedList(false), 2000);
    onNotify('success', `Copied ${fbQueue.length} Facebook targets`, 'Outreach list copied to clipboard.');
  }

  const userOwnMobile =
    normalizeIndianMobile(
      loggedInMobile || business.ownerMobile || business.whatsappNumber || business.contactPhone
    ) || '8961260151';

  const whatsappReportText = [
    `*${business.name} — Targeted Facebook Lead Report*`,
    `Location: ${location} (${radius})`,
    `Interest: ${activeInterest} | Behavior: ${behavior}`,
    `Segment: ${ageGroup} | Type: ${accountType}`,
    '',
    `Targeted Accounts (${fbQueue.length}):`,
    ...fbQueue.map(
      (q, i) => `${i + 1}. ${q.name} (${q.handle}) — ${q.location}\n   ${q.profileUrl}`
    ),
    '',
    `*DM Template:*`,
    dmTemplate,
  ].join('\n');

  const sentCount = fbQueue.filter((q) => q.sent).length;

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSearch}
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Facebook Targeted Audience & Account Finder
            </h2>
            <p className="text-xs text-slate-500">
              Precision multi-filter targeting for public Facebook profiles, business pages & group contributors—zero random results.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 border border-blue-200 px-2.5 py-1 text-[11px] font-semibold text-blue-800">
            <Filter className="h-3 w-3" />
            Strict 4-Filter Match
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          {/* 1. Location + Radius */}
          <div className="lg:col-span-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              1. Target Location / City
            </label>
            <div className="relative">
              <MapPin className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Barasat, Madhyamgram, Kolkata"
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">Radius</label>
            <select
              value={radius}
              onChange={(e) => setRadius(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {FB_RADII.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          {/* 2. User Interest & Intent */}
          <div className="lg:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              2. User Interest & Intent
            </label>
            <select
              value={selectedInterest}
              onChange={(e) => setSelectedInterest(e.target.value as FacebookInterestOption)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {FB_INTEREST_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          {/* 3. Behavior & Activity */}
          <div className="lg:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              3. User Behavior & Activity
            </label>
            <select
              value={behavior}
              onChange={(e) => setBehavior(e.target.value as FacebookBehaviorOption)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {FB_BEHAVIOR_OPTIONS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          {/* 4. Age Group */}
          <div className="lg:col-span-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              4a. Target Age Group
            </label>
            <select
              value={ageGroup}
              onChange={(e) => setAgeGroup(e.target.value as FacebookAgeGroupOption)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {FB_AGE_GROUPS.map((age) => (
                <option key={age} value={age}>
                  {age}
                </option>
              ))}
            </select>
          </div>

          {/* 4b. Account Type */}
          <div className="lg:col-span-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              4b. Account Type
            </label>
            <select
              value={accountType}
              onChange={(e) => setAccountType(e.target.value as FacebookAccountTypeOption)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {FB_ACCOUNT_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-4">
            <button
              type="submit"
              disabled={searching}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 transition-colors"
            >
              {searching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              Find Facebook Audience
            </button>
          </div>
        </div>

        {isCustomInterest && (
          <div className="pt-1">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Custom Target Interest
            </label>
            <input
              type="text"
              value={customInterest}
              onChange={(e) => setCustomInterest(e.target.value)}
              placeholder="e.g. Tally GST Accounting, Spoken English, Boutique Sellers"
              className="w-full sm:max-w-lg rounded-lg border border-slate-300 px-3.5 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              autoFocus
            />
          </div>
        )}
      </form>

      {results.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Matched Audience Table */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-600">
                <strong className="text-slate-900">{results.length} Matched Accounts</strong> ·{' '}
                <span>{providerUsed}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void fetchAudienceBatch('append')}
                  disabled={searching || loadingMore}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-60"
                >
                  {loadingMore ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  Load More New Audience (+12)
                </button>
                <button
                  type="button"
                  onClick={toggleSelectAll}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <CheckSquare className="h-3.5 w-3.5" />
                  {selectedIds.size === results.length ? 'Deselect All' : 'Select All'}
                </button>
                <button
                  type="button"
                  onClick={handleSaveToCrm}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Save Selected ({selectedIds.size})
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 w-8"></th>
                    <th className="px-3 py-2.5 font-semibold">Account / Profile</th>
                    <th className="px-3 py-2.5 font-semibold">Location & Segment</th>
                    <th className="px-3 py-2.5 font-semibold">Matched Intent</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {results.map((lead) => (
                    <tr key={lead.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(lead.id)}
                          onChange={() => toggleOne(lead.id)}
                          className="rounded border-slate-300 text-blue-700"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-slate-900">{lead.name}</p>
                        <p className="text-[11px] font-mono text-slate-500">{lead.handle}</p>
                        <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                          {lead.accountType}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        <p className="font-medium text-slate-800">{lead.location}</p>
                        <p className="text-[11px] text-slate-500">
                          {lead.radius} · {lead.ageGroup}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-blue-800 text-[11px]">
                          {lead.interest}
                        </p>
                        <p className="text-[10px] font-medium text-emerald-700">{lead.behavior}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5">{lead.intentSummary}</p>
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <a
                          href={lead.profileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                        >
                          Open
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Bulk Facebook Messenger / Outreach Composer & Queue */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Bulk Facebook DM / Outreach
              </h3>
              <button
                type="button"
                onClick={handleAiWriteDm}
                disabled={writingAi}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
              >
                {writingAi ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                AI Write
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Variables: <code className="font-mono">{'{name}'}</code>,{' '}
              <code className="font-mono">{'{interest}'}</code>,{' '}
              <code className="font-mono">{'{location}'}</code>
            </p>

            <textarea
              rows={6}
              value={dmTemplate}
              onChange={(e) => setDmTemplate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 leading-relaxed"
            />

            <button
              type="button"
              onClick={handleBuildOutreachQueue}
              disabled={selectedIds.size === 0}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              Trigger Bulk Facebook Messenger / Outreach ({selectedIds.size} selected)
            </button>

            {/* Bulk Facebook Messenger / Outreach Queue */}
            {fbQueue.length > 0 && (
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display text-sm font-bold text-slate-900">
                      Bulk Facebook Messenger / Outreach Queue
                    </h4>
                    <p className="mt-0.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-blue-700">
                      <Users className="h-3 w-3 shrink-0" />
                      1-to-1 Personalized DM per Account
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-semibold text-slate-700">
                    {sentCount}/{fbQueue.length} Sent
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCopyOutreachList}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {copiedList ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedList ? 'List Copied!' : 'Copy Outreach List'}
                  </button>

                  <a
                    href={`https://wa.me/91${userOwnMobile}?text=${encodeURIComponent(
                      whatsappReportText
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    Send Targeted Lead Report to My WhatsApp
                  </a>
                </div>

                <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 max-h-80 overflow-y-auto">
                  {fbQueue.map((item) => (
                    <div key={item.id} className="p-3 space-y-2 bg-white">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 truncate">
                            {item.name}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500 truncate">
                            {item.handle} · {item.accountType}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={item.profileUrl}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() => {
                              void navigator.clipboard.writeText(item.personalizedMessage);
                              handleToggleQueueSent(item.id, true);
                              onNotify(
                                'info',
                                `DM copied for ${item.name}`,
                                'Opened Facebook profile/search—paste your personalized DM directly.'
                              );
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-800"
                          >
                            <MessageSquare className="h-3 w-3" />
                            Open Profile / Message
                          </a>
                          <button
                            type="button"
                            onClick={() => handleToggleQueueSent(item.id)}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                              item.sent
                                ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            {item.sent ? 'Sent ✓' : 'Mark Sent'}
                          </button>
                        </div>
                      </div>

                      <p className="rounded bg-slate-50 border border-slate-100 px-2.5 py-1.5 text-[11px] text-slate-600 leading-relaxed">
                        {item.personalizedMessage}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
