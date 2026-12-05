import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  CheckSquare,
  Copy,
  ExternalLink,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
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
import { normalizeIndianMobile, storageService } from '../../services/storageService';
import { MapPinPickerModal, type PickedCoordinates } from '../MapPinPickerModal';
import { FacebookAudiencePanel } from './FacebookAudiencePanel';

interface DiscoveredLead {
  id: string;
  name: string;
  category: string;
  address: string;
  phone: string;
  sourceMode: string;
}

interface PrivateQueueItem {
  id: string;
  name: string;
  category: string;
  phone: string;
  personalizedMessage: string;
  sent: boolean;
}

interface LeadFinderTabProps {
  business: BusinessProfile;
  loggedInMobile?: string;
  onLeadsAdded: () => void;
  onCampaignLogged: () => void;
  onSendToTab4?: (
    contacts: Array<{ name: string; phone: string }>,
    messageTemplate: string
  ) => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, desc?: string) => void;
}

const LEAD_CATEGORIES = [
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
] as const;

const CUSTOM_CATEGORY_OPTION = 'Custom (Type Your Own Category...)';

export function LeadFinderTab({
  business,
  loggedInMobile,
  onLeadsAdded,
  onCampaignLogged,
  onSendToTab4,
  onNotify,
}: LeadFinderTabProps) {
  const [finderMode, setFinderMode] = useState<'whatsapp' | 'facebook'>('whatsapp');
  const [location, setLocation] = useState('Barasat, Kolkata');
  const [pickedCoords, setPickedCoords] = useState<PickedCoordinates | null>(null);
  const [mapPickerOpen, setMapPickerOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('Coaching Center & Tuition');
  const [customCategory, setCustomCategory] = useState('');
  const [searchKeyword, setSearchKeyword] = useState('');
  const [searching, setSearching] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [providerUsed, setProviderUsed] = useState<string | null>(null);
  const [results, setResults] = useState<DiscoveredLead[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [liveError, setLiveError] = useState<string | null>(null);

  // Session-wide memory of every shown business name & phone number so nothing repeats
  const seenLeadsRef = useRef<{
    displayNames: string[];
    nameKeys: Set<string>;
    phones: Set<string>;
  }>({
    displayNames: [],
    nameKeys: new Set(),
    phones: new Set(),
  });

  const isCustomSelected = selectedCategory === CUSTOM_CATEGORY_OPTION;
  const activeCategory = isCustomSelected ? customCategory.trim() : selectedCategory;

  function buildDefaultOutreachMessage(biz: BusinessProfile): string {
    const phone = normalizeIndianMobile(biz.whatsappNumber || biz.contactPhone) || '8961260151';
    const isJit = biz.name.toLowerCase().includes('jit computer');
    if (isJit) {
      const addrLabel =
        !biz.address || biz.address.includes('700124')
          ? 'Barasat, Kolkata - 700124'
          : biz.address;
      return `Namaskar {name}! Warm greetings from ${biz.name} (${addrLabel}). Join our practical career-focused courses in Computer Advance (ADCA, Tally Prime) & Stock Market Trading! Also, if you want to grow and promote your own business online, we provide complete Digital Marketing services. Call or WhatsApp us today: ${phone}.`;
    }
    const addrLabel = biz.address?.trim() || location || 'India';
    return `Namaskar {name}! Warm greetings from ${biz.name} (${addrLabel}). Discover our trusted ${biz.category} solutions and skill-building programs tailored for your success. Also, if you want to grow and promote your own business online, we provide complete Digital Marketing services. Call or WhatsApp us today: ${phone}.`;
  }

  const [outreachMsg, setOutreachMsg] = useState(() => buildDefaultOutreachMessage(business));
  const aiVariationIdxRef = useRef(0);

  useEffect(() => {
    setOutreachMsg(buildDefaultOutreachMessage(business));
  }, [business.id, business.name, business.address, business.whatsappNumber, business.contactPhone, business.category]);
  const [writingAi, setWritingAi] = useState(false);
  const [sendingBulk, setSendingBulk] = useState(false);
  const [bulkProgress, setBulkProgress] = useState(0);
  const [privateQueue, setPrivateQueue] = useState<PrivateQueueItem[]>([]);
  const [copiedNumbers, setCopiedNumbers] = useState(false);

  function normalizeNameKey(name: string): string {
    return name.toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function recordAndFilterUniqueLeads(incoming: DiscoveredLead[]): DiscoveredLead[] {
    const unique: DiscoveredLead[] = [];
    for (const lead of incoming) {
      const nk = normalizeNameKey(lead.name);
      const pk = normalizeIndianMobile(lead.phone);
      if (!nk || seenLeadsRef.current.nameKeys.has(nk)) continue;
      if (pk.length === 10 && seenLeadsRef.current.phones.has(pk)) continue;

      seenLeadsRef.current.nameKeys.add(nk);
      seenLeadsRef.current.displayNames.push(lead.name);
      if (pk.length === 10) seenLeadsRef.current.phones.add(pk);
      unique.push({ ...lead, phone: pk.length === 10 ? pk : lead.phone });
    }
    return unique;
  }

  async function fetchLeadsBatch(mode: 'replace' | 'append') {
    if (!location.trim()) {
      onNotify('error', 'Location required', 'Please enter a target location or city.');
      return;
    }
    if (!activeCategory) {
      onNotify(
        'error',
        'Custom category required',
        'Please type your custom business or audience category.'
      );
      return;
    }

    setLiveError(null);
    if (mode === 'replace') setSearching(true);
    else setLoadingMore(true);

    try {
      const excludeNames = seenLeadsRef.current.displayNames;
      const excludePhones = Array.from(seenLeadsRef.current.phones);

      const data = await apiService.discoverLeads({
        location: location.trim(),
        category: activeCategory,
        keyword: searchKeyword.trim(),
        coords: pickedCoords,
        excludeNames,
        excludePhones,
      });

      const newLeads = recordAndFilterUniqueLeads(Array.isArray(data?.leads) ? data.leads : []);
      const usedProvider = data?.provider || 'OpenStreetMap + Google Search (gemini-3.5-flash-lite)';

      if (newLeads.length === 0) {
        if (mode === 'replace') {
          setResults([]);
          setSelectedIds(new Set());
        }
        const emptyMsg =
          'No new verified businesses were returned from live search for this exact query. Try refining your location/category or use the live Google Maps & Facebook search links below.';
        setLiveError(emptyMsg);
        onNotify('info', 'No new live leads found', emptyMsg);
        return;
      }

      setProviderUsed(usedProvider);

      if (mode === 'replace') {
        setResults(newLeads);
        setSelectedIds(new Set(newLeads.map((l) => l.id)));
        onNotify(
          'success',
          `Found ${newLeads.length} real verified leads in ${location}`,
          `Source: ${usedProvider}`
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
          `Loaded ${newLeads.length} more verified leads`,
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
      onNotify('error', 'Live search unavailable', errMsg);
    } finally {
      setSearching(false);
      setLoadingMore(false);
    }
  }

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    await fetchLeadsBatch('replace');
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
      onNotify('error', 'No leads selected', 'Select at least one business listing to save.');
      return;
    }
    const now = new Date().toISOString();
    const records: LeadRecord[] = chosen.map((c, idx) => ({
      id: `lead_loc_${Date.now()}_${c.phone || idx}`,
      businessId: business.id,
      name: c.name,
      phone: c.phone ? c.phone.slice(-10) : '',
      category: c.category,
      address: c.address,
      source: 'Location Finder',
      interest: `${c.category} in ${location}`,
      reminderRule: '24 Hours',
      reminderAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
      reminderMessage: personalizeMessage(outreachMsg, {
        id: c.id,
        name: c.name,
        category: c.category,
        address: c.address,
        phone: c.phone,
        sourceMode: c.sourceMode,
      }),
      reminderStatus: 'Pending',
      createdAt: now,
    }));
    storageService.saveManyLeads(records);
    onLeadsAdded();
    onNotify('success', `Saved ${records.length} leads`, 'Added to your Lead & Reminder CRM.');
  }

  function handleSendSelectedToTab4() {
    const chosen = results.filter(
      (r) => selectedIds.has(r.id) && normalizeIndianMobile(r.phone).length === 10
    );
    if (chosen.length === 0) {
      onNotify(
        'error',
        'Select numbered leads first',
        'Check at least one lead with a 10-digit phone number to send in Tab 4.'
      );
      return;
    }

    const now = new Date().toISOString();
    const records: LeadRecord[] = chosen.map((c, idx) => ({
      id: `lead_loc_${Date.now()}_${c.phone || idx}`,
      businessId: business.id,
      name: c.name,
      phone: normalizeIndianMobile(c.phone),
      category: c.category,
      address: c.address,
      source: 'Location Finder',
      interest: `${c.category} in ${location}`,
      reminderRule: '24 Hours',
      reminderAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
      reminderMessage: personalizeMessage(outreachMsg, c),
      reminderStatus: 'Pending',
      createdAt: now,
    }));
    storageService.saveManyLeads(records);
    onLeadsAdded();

    if (onSendToTab4) {
      onSendToTab4(
        chosen.map((c) => ({
          name: c.name,
          phone: normalizeIndianMobile(c.phone),
        })),
        outreachMsg
      );
    }
  }

  async function handleGenerateOutreachAi() {
    setWritingAi(true);
    const phone =
      normalizeIndianMobile(business.whatsappNumber || business.contactPhone) || '8961260151';
    const isJit = business.name.toLowerCase().includes('jit computer');
    const addrLabel = isJit && (!business.address || business.address.includes('700124'))
      ? 'Barasat, Kolkata - 700124'
      : business.address || location;

    try {
      const purposePrompt = isJit
        ? `Outreach to ${activeCategory || 'local'} prospects in ${location} greeting {name} and inviting them for BOTH: (1) practical career-focused courses in Computer Advance (ADCA, Tally Prime) & Stock Market Trading at ${business.name}, AND (2) complete Digital Marketing services to grow and promote their own business online. Include {name} greeting and Call/WhatsApp ${phone}.`
        : `Outreach to ${activeCategory || 'local'} prospects in ${location} greeting {name} from {business} (${business.name}, ${addrLabel}) inviting them for ${business.category} services/courses as well as Digital Marketing & online business growth support. Include {name} greeting and Call/WhatsApp ${phone}.`;

      const msg = await apiService.generateNoticeText({
        purpose: purposePrompt,
        language: 'Bilingual',
        channel: 'WhatsApp',
        businessName: business.name,
        phone,
        address: addrLabel,
      });
      if (msg.trim()) {
        setOutreachMsg(msg.trim());
        return;
      }
      throw new Error('Empty AI response');
    } catch {
      const idx = aiVariationIdxRef.current % 3;
      aiVariationIdxRef.current += 1;
      const jitVariations = [
        `Namaskar {name}! Warm greetings from ${business.name} (${addrLabel}). Upgrade your skills with 100% practical courses in Computer Advance (ADCA, Tally Prime) & Stock Market Trading! Looking to expand your own business online? We also deliver complete Digital Marketing & Lead Automation services. Call or WhatsApp: ${phone}.`,
        `Hello {name}! Build a high-growth career or scale your business with ${business.name} (${addrLabel}). Admissions open for Computer Advance (ADCA, Tally Prime) & Stock Market Trading batches—plus complete Digital Marketing services to boost local customers for your business! Reach us on WhatsApp: ${phone}.`,
        `Namaskar {name}! ${business.name} (${addrLabel}) invites you & your team to join our career-oriented Computer Advance (ADCA, Tally Prime) & Stock Market Trading programs. Want more leads and visibility for your business online? Ask about our complete Digital Marketing packages. Call / WhatsApp: ${phone}.`,
      ];
      const genericVariations = [
        `Namaskar {name}! Warm greetings from {business} (${addrLabel}). Partner with us for trusted ${business.category} services & practical growth programs—plus complete Digital Marketing solutions to promote your business online. Call or WhatsApp today: ${phone}.`,
        `Hello {name}! Looking to scale up with ${business.name} (${addrLabel})? Explore our specialized ${business.category} offerings along with end-to-end Digital Marketing services to attract more local customers. Message us on WhatsApp: ${phone}.`,
        `Namaskar {name}! ${business.name} (${addrLabel}) is here to help you grow—whether you need our core ${business.category} solutions or complete Digital Marketing support to promote your business online. Call / WhatsApp: ${phone}.`,
      ];
      const chosenPool = isJit ? jitVariations : genericVariations;
      setOutreachMsg(chosenPool[idx]);
      onNotify(
        'info',
        'Generated smart outreach variation',
        'Includes personalized {name} greeting and full offer.'
      );
    } finally {
      setWritingAi(false);
    }
  }

  function personalizeMessage(template: string, lead: DiscoveredLead): string {
    return template
      .replace(/\{name\}/gi, lead.name)
      .replace(/\{business\}/gi, business.name || lead.category)
      .replace(/\{category\}/gi, lead.category);
  }

  async function handleBulkSendSelected() {
    const chosen = results.filter(
      (r) => selectedIds.has(r.id) && normalizeIndianMobile(r.phone).length === 10
    );
    if (chosen.length === 0) {
      onNotify('error', 'Select leads first', 'Check at least one lead with a 10-digit phone number.');
      return;
    }

    const socialCfg = storageService.getSocialConfig(business.id);
    const hasCloudApi = Boolean(socialCfg.waPhoneNumberId.trim() && socialCfg.waAccessToken.trim());

    // Always build and immediately display the Private 1-to-1 WhatsApp Dispatch Queue
    const queueItems: PrivateQueueItem[] = chosen.map((lead) => ({
      id: lead.id,
      name: lead.name,
      category: lead.category,
      phone: normalizeIndianMobile(lead.phone),
      personalizedMessage: personalizeMessage(outreachMsg, lead),
      sent: false,
    }));

    setPrivateQueue(queueItems);

    if (hasCloudApi) {
      setSendingBulk(true);
      setBulkProgress(0);
      let cloudSent = 0;

      try {
        for (let i = 0; i < queueItems.length; i++) {
          const item = queueItems[i];
          try {
            const res = await apiService.sendWhatsappMessage({
              to: item.phone,
              message: item.personalizedMessage,
              phoneNumberId: socialCfg.waPhoneNumberId,
              accessToken: socialCfg.waAccessToken,
            });
            if (res.mode === 'cloud_api') {
              cloudSent++;
              setPrivateQueue((prev) =>
                prev.map((q) => (q.id === item.id ? { ...q, sent: true } : q))
              );
            }
          } catch {
            // Leave item ready for manual 1-click WhatsApp send
          }
          setBulkProgress(Math.round(((i + 1) / queueItems.length) * 100));
        }

        storageService.saveCampaign({
          id: `camp_loc_${Date.now()}`,
          businessId: business.id,
          title: `Location Outreach: ${activeCategory || 'Custom'} (${location})`,
          channel: 'WhatsApp',
          recipientCount: queueItems.length,
          deliveredCount: cloudSent,
          messageTemplate: outreachMsg,
          delaySeconds: 1,
          status: 'Completed',
          createdAt: new Date().toISOString(),
        });
        onCampaignLogged();
        onNotify(
          'success',
          `Cloud API dispatched ${cloudSent}/${queueItems.length}`,
          'Any remaining contacts can be sent 1-to-1 from the queue below.'
        );
      } finally {
        setSendingBulk(false);
      }
      return;
    }

    // No paid Cloud API tokens needed: open Private 1-to-1 WhatsApp Dispatch Queue immediately
    storageService.saveCampaign({
      id: `camp_loc_${Date.now()}`,
      businessId: business.id,
      title: `Private 1-to-1 Outreach: ${activeCategory || 'Custom'} (${location})`,
      channel: 'WhatsApp',
      recipientCount: queueItems.length,
      deliveredCount: 0,
      messageTemplate: outreachMsg,
      delaySeconds: 1,
      status: 'In Progress',
      createdAt: new Date().toISOString(),
    });
    onCampaignLogged();
    onNotify(
      'success',
      `Private 1-to-1 Queue ready (${queueItems.length} contacts)`,
      'Click "Send in WhatsApp" per contact to message privately without exposing numbers.'
    );
  }

  function handleMarkQueueItemSent(itemId: string) {
    setPrivateQueue((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, sent: true } : item))
    );
  }

  function handleCopyAllBroadcastNumbers() {
    const numbersText = privateQueue.map((item) => item.phone).join('\n');
    if (!numbersText) return;
    void navigator.clipboard.writeText(numbersText);
    setCopiedNumbers(true);
    setTimeout(() => setCopiedNumbers(false), 2000);
    onNotify(
      'success',
      `Copied ${privateQueue.length} numbers`,
      'Paste into a private WhatsApp Broadcast list on your phone.'
    );
  }

  const userOwnMobile =
    normalizeIndianMobile(
      loggedInMobile || business.ownerMobile || business.whatsappNumber || business.contactPhone
    ) || '8961260151';

  const myWhatsappSummaryText = [
    `*${business.name} — Lead Campaign Summary*`,
    `Location: ${location} | Category: ${activeCategory || 'Custom'}`,
    `Selected Leads (${privateQueue.length}):`,
    ...privateQueue.map((q, idx) => `${idx + 1}. ${q.name} - +91 ${q.phone}`),
    '',
    `*Message Template:*`,
    outreachMsg,
  ].join('\n');

  const sentQueueCount = privateQueue.filter((q) => q.sent).length;

  return (
    <div className="space-y-6">
      {/* Two-Tab Lead Finder Mode Switcher */}
      <div className="rounded-xl border border-slate-200 bg-white p-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
        <button
          type="button"
          onClick={() => setFinderMode('whatsapp')}
          className={`flex-1 inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors ${
            finderMode === 'whatsapp'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <MessageCircle className="h-4 w-4 shrink-0" />
          <span>Mode A: WhatsApp Business Leads</span>
        </button>

        <button
          type="button"
          onClick={() => setFinderMode('facebook')}
          className={`flex-1 inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-semibold transition-colors ${
            finderMode === 'facebook'
              ? 'bg-blue-700 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          }`}
        >
          <Users className="h-4 w-4 shrink-0" />
          <span>Mode B: Facebook Targeted Audience Finder</span>
        </button>
      </div>

      {finderMode === 'facebook' ? (
        <FacebookAudiencePanel
          business={business}
          loggedInMobile={loggedInMobile}
          location={location}
          onLocationChange={(nextLoc) => {
            setLocation(nextLoc);
            setPickedCoords(null);
          }}
          pickedCoords={pickedCoords}
          onClearCoords={() => setPickedCoords(null)}
          onOpenMapPicker={() => setMapPickerOpen(true)}
          onLeadsAdded={onLeadsAdded}
          onCampaignLogged={onCampaignLogged}
          onNotify={onNotify}
        />
      ) : (
        <>
          <form
            onSubmit={handleSearch}
            className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
          >
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Location-Based Lead Finder & Bulk Outreach
          </h2>
          <p className="text-xs text-slate-500">
            Search 100% real, currently operating local businesses &amp; verified phone numbers in any micro-location, neighborhood, or PIN code.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-7">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Target Location / Area / Crossing / PIN Code
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1 min-w-0">
                <MapPin className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={location}
                  onChange={(e) => {
                    setLocation(e.target.value);
                    if (pickedCoords) setPickedCoords(null);
                  }}
                  placeholder="e.g. Champadali More, Barasat, Kazipara, or 700124"
                  className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setMapPickerOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 whitespace-nowrap shrink-0"
              >
                <span aria-hidden="true">📍</span>
                Pick on Map
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <label
              htmlFor="lead-finder-category"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Business / Audience Category
            </label>
            <select
              id="lead-finder-category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {LEAD_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-9">
            <label
              htmlFor="lead-finder-keyword"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              🔍 Business / Shop Name or Keyword (Optional)
            </label>
            <input
              id="lead-finder-keyword"
              type="text"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              placeholder='Optional — leave blank for all local businesses with phone numbers, or type e.g. "Computer", "Academy", "Clinic"'
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Optional — leave blank for all local businesses with phone numbers
            </p>
          </div>

          <div className="lg:col-span-3">
            <button
              type="submit"
              disabled={searching}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
            >
              {searching ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Search className="h-4 w-4" />
              )}
              Find Leads
            </button>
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
              onClick={() => setPickedCoords(null)}
              className="ml-auto text-[11px] font-semibold text-emerald-700 hover:underline"
            >
              Clear pin
            </button>
          </div>
        )}

        {isCustomSelected && (
          <div className="pt-1 transition-all duration-150">
            <label
              htmlFor="lead-finder-custom-category"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Custom Category Name
            </label>
            <input
              id="lead-finder-custom-category"
              type="text"
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
              placeholder="Type any custom category (e.g. Montessori School, Ayurvedic Clinic, Pet Shop)"
              className="w-full sm:max-w-lg rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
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
                  ? 'Live Search Free-Tier Quota Temporarily Busy'
                  : 'Live Lead Search Notice'}
              </h3>
              <p className="text-xs text-amber-900 break-words">{liveError}</p>
              <p className="text-xs text-amber-800">
                You can also open live Google Maps and Justdial phone directory results directly below:
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 pl-8">
            <a
              href={`https://www.google.com/maps/search/${encodeURIComponent(
                `${searchKeyword.trim() || activeCategory || 'Local Business'} ${location.trim()}`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <MapPin className="h-3.5 w-3.5" />
              Open Live Google Maps Search
              <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href={`https://www.google.com/search?q=${encodeURIComponent(
                `${searchKeyword.trim() || activeCategory || 'Business'} ${location.trim()} phone number Justdial`
              )}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
            >
              Open Justdial Phone Directory
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      )}

      {results.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Discovered Leads Table */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-600">
                <strong className="text-slate-900">{results.length} Prospects</strong> ·{' '}
                <span>{providerUsed}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void fetchLeadsBatch('append')}
                  disabled={searching || loadingMore}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-60"
                >
                  {loadingMore ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Plus className="h-3.5 w-3.5" />
                  )}
                  Load More New Leads (+12)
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
                    <th className="px-3 py-2.5 font-semibold">Establishment</th>
                    <th className="px-3 py-2.5 font-semibold">Address</th>
                    <th className="px-3 py-2.5 font-semibold">Phone / WhatsApp</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Actions</th>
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
                        <p className="text-[11px] text-slate-500">{lead.category}</p>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{lead.address}</td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {lead.phone ? (
                          <span className="font-mono tabular-nums font-semibold text-slate-900">
                            +91 {lead.phone.slice(0, 5)} {lead.phone.slice(5)}
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-slate-400">
                            Number Unlisted
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        {lead.phone ? (
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <a
                              href={`https://wa.me/91${lead.phone}?text=${encodeURIComponent(
                                personalizeMessage(outreachMsg, lead)
                              )}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 transition-colors"
                            >
                              💬 WhatsApp
                            </a>
                            <a
                              href={`tel:+91${lead.phone}`}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
                            >
                              📞 Call
                            </a>
                          </div>
                        ) : (
                          <div className="inline-flex items-center justify-end gap-2">
                            <a
                              href={`https://www.google.com/maps/search/${encodeURIComponent(
                                `${lead.name} ${lead.address || location}`
                              )}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[11px] font-semibold text-blue-700 hover:underline"
                            >
                              Maps
                            </a>
                            <a
                              href={`https://www.google.com/search?q=${encodeURIComponent(
                                `${lead.name} ${location} Justdial phone`
                              )}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[11px] font-semibold text-amber-700 hover:underline"
                            >
                              Justdial
                            </a>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Bulk Outreach Composer */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-900">
                Bulk Outreach Campaign
              </h3>
              <button
                type="button"
                onClick={handleGenerateOutreachAi}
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
              Supports personalization variables: <code className="font-mono">{'{name}'}</code>{' '}
              and <code className="font-mono">{'{business}'}</code>
            </p>

            <textarea
              rows={6}
              value={outreachMsg}
              onChange={(e) => setOutreachMsg(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 leading-relaxed"
            />

            {sendingBulk && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-mono tabular-nums text-slate-600">
                  <span>Dispatching campaign...</span>
                  <span>{bulkProgress}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-blue-700 transition-all"
                    style={{ width: `${bulkProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="space-y-2">
              <button
                type="button"
                onClick={handleBulkSendSelected}
                disabled={sendingBulk || selectedIds.size === 0}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                Trigger Bulk WhatsApp Queue ({selectedIds.size} selected)
              </button>

              {onSendToTab4 && (
                <button
                  type="button"
                  onClick={handleSendSelectedToTab4}
                  disabled={selectedIds.size === 0}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Send Selected in Tab 4: WhatsApp &amp; Bulk SMS ({selectedIds.size})
                </button>
              )}
            </div>

            {/* Private 1-to-1 WhatsApp Dispatch Queue */}
            {privateQueue.length > 0 && (
              <div className="pt-4 border-t border-slate-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display text-sm font-bold text-slate-900">
                      Private 1-to-1 WhatsApp Dispatch Queue
                    </h4>
                    <p className="mt-0.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
                      <Lock className="h-3 w-3 shrink-0" />
                      Private 1-to-1 Send (Recipients cannot see each other)
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-semibold text-slate-700">
                    {sentQueueCount}/{privateQueue.length} Sent
                  </span>
                </div>

                {/* Broadcast Copy & Self-Summary Actions */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleCopyAllBroadcastNumbers}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {copiedNumbers ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedNumbers
                      ? 'Numbers Copied!'
                      : 'Copy All Numbers (for WhatsApp Broadcast)'}
                  </button>

                  <a
                    href={`https://wa.me/91${userOwnMobile}?text=${encodeURIComponent(
                      myWhatsappSummaryText
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                  >
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                    Send Summary to My WhatsApp
                  </a>
                </div>

                {/* Per-Contact 1-to-1 Personalized Send List */}
                <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 max-h-80 overflow-y-auto">
                  {privateQueue.map((item) => (
                    <div key={item.id} className="p-3 space-y-2 bg-white">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 truncate">
                            {item.name}
                          </p>
                          <p className="text-[11px] font-mono tabular-nums text-slate-500">
                            +91 {item.phone} · {item.category}
                          </p>
                        </div>

                        <a
                          href={`https://wa.me/91${item.phone}?text=${encodeURIComponent(
                            item.personalizedMessage
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => handleMarkQueueItemSent(item.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            item.sent
                              ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'bg-emerald-600 text-white hover:bg-emerald-700'
                          }`}
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          {item.sent ? 'Sent ✓' : 'Send in WhatsApp'}
                        </a>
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
        </>
      )}

      <MapPinPickerModal
        isOpen={mapPickerOpen}
        initialLocation={location}
        initialCoords={pickedCoords}
        onClose={() => setMapPickerOpen(false)}
        onConfirm={(pickedLocation, coords) => {
          setLocation(pickedLocation);
          setPickedCoords(coords);
          setMapPickerOpen(false);
          onNotify(
            'success',
            'Micro-location pinned from map',
            `${pickedLocation} (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})`
          );
        }}
      />
    </div>
  );
}
