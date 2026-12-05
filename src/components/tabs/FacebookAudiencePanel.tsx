import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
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
import { formatFriendlyGeminiError } from '../../utils/errorFormatter';
import {
  getFacebookMessageUrl,
  normalizeFacebookUrl,
  sanitizeFacebookQuery,
  type FacebookAccountTypeOption,
  type FacebookAgeGroupOption,
  type FacebookAudienceLead,
  type FacebookBehaviorOption,
  type FacebookInterestOption,
} from '../../services/facebookAudienceGenerator';
import { normalizeIndianMobile, storageService } from '../../services/storageService';

import type { PickedCoordinates } from '../MapPinPickerModal';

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
  location: string;
  onLocationChange: (nextLocation: string) => void;
  pickedCoords: PickedCoordinates | null;
  onClearCoords: () => void;
  onOpenMapPicker: () => void;
  onLeadsAdded: () => void;
  onCampaignLogged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, desc?: string) => void;
}

const FB_INTEREST_OPTIONS: FacebookInterestOption[] = [
  'Student (School / College)',
  'Businessman / Shop Owner',
  'Teacher / Professor / Tutor',
  'Job Seeker / Fresher',
  'Stock Market Trader / Investor',
  'Homemaker / Housewife',
  'Freelancer / Content Creator',
  'Working Professional / Salaried Employee',
  'Coaching Center & Tuition',
  'Doctor / Clinic / Pharmacy',
  'Real Estate / Property Dealer',
  'Startup / Small Business Founder',
  'NGO / Social Organization',
  'Restaurant / Cafe / Sweet Shop',
  'Salon / Beauty Parlour / Gym',
  'Electronics / Mobile Store',
  'Garments / Fashion Boutique',
  'Custom (Type Your Own Category...)',
];

const CUSTOM_INTEREST_OPTION: FacebookInterestOption = 'Custom (Type Your Own Category...)';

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
  'Business Pages',
  'Public Groups',
];

const FB_RADII = ['Within 5 km', 'Within 10 km', 'Within 25 km', 'City-wide'] as const;

export function FacebookAudiencePanel({
  business,
  loggedInMobile,
  location,
  onLocationChange,
  pickedCoords,
  onClearCoords,
  onOpenMapPicker,
  onLeadsAdded,
  onCampaignLogged,
  onNotify,
}: FacebookAudiencePanelProps) {
  const [radius, setRadius] = useState<string>('Within 10 km');
  const [selectedInterest, setSelectedInterest] =
    useState<FacebookInterestOption>('Student (School / College)');
  const [customInterest, setCustomInterest] = useState('');
  const [searchKeyword, setSearchKeyword] = useState('');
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
  const [messagedIds, setMessagedIds] = useState<Set<string>>(new Set());
  const [copiedBanner, setCopiedBanner] = useState<{ name: string; searchUrl: string } | null>(
    null
  );
  const [liveError, setLiveError] = useState<string | null>(null);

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
      onNotify('error', 'Category required', 'Please enter a custom target category or audience segment.');
      return;
    }

    setLiveError(null);
    if (mode === 'replace') setSearching(true);
    else setLoadingMore(true);

    try {
      const data = await apiService.discoverFacebookAudience({
        location: location.trim(),
        radius,
        interest: activeInterest,
        keyword: searchKeyword.trim(),
        behavior,
        ageGroup,
        accountType,
        coords: pickedCoords,
        excludeNames: seenFbRef.current.displayNames,
        excludeHandles: Array.from(seenFbRef.current.handleKeys),
      });

      const newLeads = recordAndFilterAudience(Array.isArray(data?.leads) ? data.leads : []);
      const usedProvider = data?.provider || 'Facebook Live Search (gemini-3.5-flash-lite)';

      if (newLeads.length === 0) {
        if (mode === 'replace') {
          setResults([]);
          setSelectedIds(new Set());
        }
        const emptyMsg =
          'No new verified Facebook Pages or Public Groups matched this query right now. Try adjusting your location/category or open live Facebook & Google Maps search below.';
        setLiveError(emptyMsg);
        onNotify('info', 'No new live Facebook Pages found', emptyMsg);
        return;
      }

      setProviderUsed(usedProvider);

      if (mode === 'replace') {
        setResults(newLeads);
        setSelectedIds(new Set(newLeads.map((l) => l.id)));
        onNotify(
          'success',
          `Found ${newLeads.length} live Facebook Pages & Groups`,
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
          `Loaded ${newLeads.length} more real Facebook Pages & Groups`,
          `Source: ${usedProvider}`
        );
      }
    } catch (err) {
      const errMsg = formatFriendlyGeminiError(err);
      if (mode === 'replace') {
        setResults([]);
        setSelectedIds(new Set());
      }
      setLiveError(errMsg);
      onNotify('error', 'Live Facebook search unavailable', errMsg);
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

  function copyMessageText(message: string) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      void navigator.clipboard.writeText(message).catch(() => {});
    }
  }

  function markLeadMessaged(id: string) {
    setMessagedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    setFbQueue((prev) => prev.map((q) => (q.id === id ? { ...q, sent: true } : q)));
  }

  function handleSendDirectMessage(lead: FacebookAudienceLead) {
    const personalized = personalizeDm(dmTemplate, lead);
    const cleanOpenUrl = normalizeFacebookUrl(lead.profileUrl, lead);
    copyMessageText(personalized);
    markLeadMessaged(lead.id);
    setCopiedBanner({ name: lead.name, searchUrl: cleanOpenUrl });
    onNotify(
      'success',
      'Message copied! Paste & send in Messenger / Facebook',
      `Personalized message ready for ${lead.name}`
    );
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
      sent: messagedIds.has(lead.id),
    }));

    setFbQueue(queue);

    storageService.saveCampaign({
      id: `camp_fb_${Date.now()}`,
      businessId: business.id,
      title: `Facebook Audience: ${activeInterest} (${location})`,
      channel: 'WhatsApp',
      recipientCount: queue.length,
      deliveredCount: queue.filter((q) => q.sent).length,
      messageTemplate: dmTemplate,
      delaySeconds: 1,
      status: 'In Progress',
      createdAt: new Date().toISOString(),
    });
    onCampaignLogged();
    onNotify(
      'success',
      `Direct Message Queue ready (${queue.length} targets)`,
      'Click "Send Message" per target to copy the personalized DM and open Messenger/Facebook.'
    );
  }

  function handleToggleQueueSent(id: string, forceTrue?: boolean) {
    setFbQueue((prev) =>
      prev.map((q) => {
        if (q.id !== id) return q;
        const nextSent = forceTrue ? true : !q.sent;
        setMessagedIds((prevSet) => {
          const nextSet = new Set(prevSet);
          if (nextSent) nextSet.add(id);
          else nextSet.delete(id);
          return nextSet;
        });
        return { ...q, sent: nextSent };
      })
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
    copyMessageText(text);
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
    `Segment: ${activeInterest} | Behavior: ${behavior}`,
    `Age: ${ageGroup} | Type: ${accountType}`,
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
        className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Facebook Live Pages, Business Accounts &amp; Groups Finder
            </h2>
            <p className="text-xs text-slate-500">
              Real-time Google Search extraction of live Facebook Pages, Business Accounts &amp; Public Groups—zero invented person names.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 border border-blue-200 px-2.5 py-1 text-[11px] font-semibold text-blue-800 shrink-0">
            <Filter className="h-3 w-3" />
            100% Live Web Grounded
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          {/* 1. Location + Pick on Map + Radius */}
          <div className="sm:col-span-2 lg:col-span-5">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              1. Target Location / Area / Crossing / PIN
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1 min-w-0">
                <MapPin className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={location}
                  onChange={(e) => onLocationChange(e.target.value)}
                  placeholder="e.g. Champadali More, Barasat, or 700124"
                  className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={onOpenMapPicker}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100 whitespace-nowrap shrink-0"
              >
                <span aria-hidden="true">📍</span>
                Pick on Map
              </button>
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

          {/* 2. Category / Target Audience Segment */}
          <div className="lg:col-span-3">
            <label
              htmlFor="fb-category-select"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              2. Category / Target Audience Segment
            </label>
            <select
              id="fb-category-select"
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
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              3. Behavior &amp; Activity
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

        {pickedCoords && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5">
            <MapPin className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            <span className="font-medium">
              Map Pin Active:{' '}
              <span className="font-mono tabular-nums">
                {pickedCoords.lat.toFixed(5)}, {pickedCoords.lng.toFixed(5)}
              </span>
            </span>
            <button
              type="button"
              onClick={onClearCoords}
              className="ml-auto text-[11px] font-semibold text-emerald-700 hover:underline"
            >
              Clear pin
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          {/* 4a. Specific Name / Keyword */}
          <div className="sm:col-span-2 lg:col-span-4">
            <label
              htmlFor="fb-keyword-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              🔍 Business / Page / Person Name or Keyword (Optional)
            </label>
            <input
              id="fb-keyword-input"
              type="text"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              placeholder='e.g. "Computer", "Coaching", "Academy", "Sharma"'
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          {/* 4b. Age Group */}
          <div className="lg:col-span-3">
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

          {/* 4c. Account Type */}
          <div className="lg:col-span-2">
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

          <div className="sm:col-span-2 lg:col-span-3">
            <button
              type="submit"
              disabled={searching}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap"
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
              Custom Target Category / Audience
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

      {liveError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 sm:p-5 space-y-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="min-w-0 space-y-1">
              <h3 className="font-display text-sm font-bold text-amber-950">
                {liveError.toLowerCase().includes('quota') ||
                liveError.toLowerCase().includes('rate limit') ||
                liveError.toLowerCase().includes('busy')
                  ? 'Live Facebook Search Free-Tier Quota Temporarily Busy'
                  : 'Live Facebook Search Notice'}
              </h3>
              <p className="text-xs text-amber-900 break-words">{liveError}</p>
              <p className="text-xs text-amber-800">
                You can also search live Facebook Pages &amp; Groups or Google Maps directly below:
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pl-8">
            <a
              href={`https://www.facebook.com/search/top/?q=${encodeURIComponent(
                sanitizeFacebookQuery(
                  `${searchKeyword.trim() || activeInterest || 'Business'} ${location.split(',')[0] || location}`
                )
              )}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
            >
              Search Live Facebook Pages
              <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href={`https://www.facebook.com/search/groups/?q=${encodeURIComponent(
                sanitizeFacebookQuery(
                  `${searchKeyword.trim() || activeInterest || 'Community'} ${location.split(',')[0] || location}`
                )
              )}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
            >
              Search Live Facebook Groups
              <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href={`https://www.google.com/maps/search/${encodeURIComponent(
                `${searchKeyword.trim() || activeInterest || 'Local Business'} ${location.trim()}`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <MapPin className="h-3.5 w-3.5" />
              Search Google Maps
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      )}

      {results.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Responsive Matched Audience Cards (Zero Horizontal Overflow on Any Screen) */}
          <div className="lg:col-span-7 min-w-0 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-600 min-w-0">
                <strong className="text-slate-900">{results.length} Matched Accounts</strong> ·{' '}
                <span className="break-words">{providerUsed}</span>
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
                <a
                  href={getFacebookMessageUrl()}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Open Messenger
                </a>
              </div>
            </div>

            {copiedBanner && (
              <div className="mx-4 mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-emerald-900">
                    Message copied! Paste &amp; send in Messenger / Facebook
                  </p>
                  <p className="text-[11px] text-emerald-700 break-words">
                    Ready for {copiedBanner.name}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href={getFacebookMessageUrl()}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-md bg-blue-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-800"
                  >
                    <MessageSquare className="h-3 w-3" />
                    Open Messenger
                  </a>
                  <a
                    href={copiedBanner.searchUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    Find Profile
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            )}

            <div className="divide-y divide-slate-200">
              {results.map((lead) => {
                const isMessaged = messagedIds.has(lead.id);
                const openUrl = normalizeFacebookUrl(lead.profileUrl, lead);
                const messageUrl = getFacebookMessageUrl(openUrl);

                return (
                  <div
                    key={lead.id}
                    className="p-4 hover:bg-slate-50/70 transition-colors flex flex-col gap-3"
                  >
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(lead.id)}
                          onChange={() => toggleOne(lead.id)}
                          aria-label={`Select ${lead.name}`}
                          className="mt-1 rounded border-slate-300 text-blue-700 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-semibold text-sm text-slate-900 break-words">
                              {lead.name}
                            </p>
                            {isMessaged && (
                              <span className="inline-flex items-center gap-1 rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 shrink-0">
                                Messaged ✓
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] font-mono text-slate-500 break-all">
                            {lead.handle}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                              {lead.accountType}
                            </span>
                            <span className="text-[11px] text-slate-600 break-words">
                              {lead.location} ({lead.radius}) · {lead.ageGroup}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:justify-end pl-7 sm:pl-0 shrink-0">
                        <a
                          href={openUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Open
                          <ExternalLink className="h-3 w-3" />
                        </a>
                        <a
                          href={messageUrl}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => handleSendDirectMessage(lead)}
                          className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                            isMessaged
                              ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-blue-700 text-white hover:bg-blue-800'
                          }`}
                        >
                          <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                          {isMessaged ? 'Messaged ✓' : 'Send Message'}
                        </a>
                      </div>
                    </div>

                    <div className="pl-7 rounded-lg bg-slate-50 border border-slate-100 px-3 py-2 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                        <span className="font-semibold text-blue-800 break-words">
                          {lead.interest}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="font-medium text-emerald-700 break-words">
                          {lead.behavior}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 leading-relaxed break-words">
                        {lead.intentSummary}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bulk Facebook Messenger / Outreach Composer & Queue */}
          <div className="lg:col-span-5 min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Bulk Facebook DM / Outreach
              </h3>
              <button
                type="button"
                onClick={handleAiWriteDm}
                disabled={writingAi}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-50 shrink-0"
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
              <Send className="h-3.5 w-3.5 shrink-0" />
              <span>Send Direct Messages ({selectedIds.size} selected)</span>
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
                    {sentCount}/{fbQueue.length} Messaged ✓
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
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 text-center"
                  >
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    Send Targeted Lead Report to My WhatsApp
                  </a>
                </div>

                <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 max-h-80 overflow-y-auto">
                  {fbQueue.map((item) => (
                    <div key={item.id} className="p-3 space-y-2 bg-white">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 break-words">
                            {item.name}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500 break-all">
                            {item.handle} · {item.accountType}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <a
                            href={normalizeFacebookUrl(item.profileUrl, item)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Open
                            <ExternalLink className="h-3 w-3" />
                          </a>
                          <a
                            href={getFacebookMessageUrl(item.profileUrl)}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() => {
                              const cleanOpenUrl = normalizeFacebookUrl(item.profileUrl, item);
                              copyMessageText(item.personalizedMessage);
                              handleToggleQueueSent(item.id, true);
                              setCopiedBanner({ name: item.name, searchUrl: cleanOpenUrl });
                              onNotify(
                                'success',
                                'Message copied! Paste & send in Messenger / Facebook',
                                `Personalized message ready for ${item.name}`
                              );
                            }}
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                              item.sent
                                ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                : 'bg-blue-700 text-white hover:bg-blue-800'
                            }`}
                          >
                            <MessageSquare className="h-3 w-3" />
                            {item.sent ? 'Messaged ✓' : 'Send Message'}
                          </a>
                          <button
                            type="button"
                            onClick={() => handleToggleQueueSent(item.id)}
                            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                              item.sent
                                ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                            }`}
                            title="Toggle Messaged status"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      <p className="rounded bg-slate-50 border border-slate-100 px-2.5 py-1.5 text-[11px] text-slate-600 leading-relaxed break-words">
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
