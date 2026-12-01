import { useState, type FormEvent } from 'react';
import {
  Check,
  CheckSquare,
  Copy,
  ExternalLink,
  Loader2,
  Lock,
  MapPin,
  MessageCircle,
  Search,
  Send,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import type { BusinessProfile, LeadRecord } from '../../types';
import { apiService } from '../../services/apiService';
import { generateSmartLocalLeads } from '../../services/localDirectoryGenerator';
import { normalizeIndianMobile, storageService } from '../../services/storageService';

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
  onNotify: (type: 'success' | 'error' | 'info', title: string, desc?: string) => void;
}

const LEAD_CATEGORIES = [
  'Computer Training Institute',
  'Coaching Center & Tuition',
  'School & College',
  'Retail Shop & Supermarket',
  'Clothing & Garments Store',
  'Mobile & Electronics Shop',
  'Restaurant, Cafe & Sweet Shop',
  'Clinic, Hospital & Diagnostic Center',
  'Pharmacy & Medical Store',
  'Beauty Parlour & Salon',
  'Gym & Fitness Center',
  'Real Estate & Property Dealer',
  'Tour & Travel Agency',
  'Automobile & Bike Showroom',
  'Hardware & Building Materials',
  'Jewellery Shop',
  'Event Management & Photography',
  'Custom (Type Your Own Category...)',
] as const;

const CUSTOM_CATEGORY_OPTION = 'Custom (Type Your Own Category...)';

export function LeadFinderTab({
  business,
  loggedInMobile,
  onLeadsAdded,
  onCampaignLogged,
  onNotify,
}: LeadFinderTabProps) {
  const [location, setLocation] = useState('Barasat, Kolkata');
  const [selectedCategory, setSelectedCategory] = useState<string>('Coaching Center & Tuition');
  const [customCategory, setCustomCategory] = useState('');
  const [searching, setSearching] = useState(false);
  const [providerUsed, setProviderUsed] = useState<string | null>(null);
  const [results, setResults] = useState<DiscoveredLead[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const isCustomSelected = selectedCategory === CUSTOM_CATEGORY_OPTION;
  const activeCategory = isCustomSelected ? customCategory.trim() : selectedCategory;

  const [outreachMsg, setOutreachMsg] = useState(
    `Namaskar {name}! Greetings from ${business.name} (${business.address}). We would love to collaborate or share our latest seasonal offer with you. Call / WhatsApp: ${business.whatsappNumber}.`
  );
  const [writingAi, setWritingAi] = useState(false);
  const [sendingBulk, setSendingBulk] = useState(false);
  const [bulkProgress, setBulkProgress] = useState(0);
  const [privateQueue, setPrivateQueue] = useState<PrivateQueueItem[]>([]);
  const [copiedNumbers, setCopiedNumbers] = useState(false);

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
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
    setSearching(true);
    try {
      const data = await apiService.discoverLeads({
        location: location.trim(),
        category: activeCategory,
      });
      const safeLeads = Array.isArray(data?.leads) ? data.leads : [];
      setResults(safeLeads);
      setProviderUsed(data?.provider || 'Local Directory');
      setSelectedIds(new Set(safeLeads.map((l) => l.id)));
      onNotify(
        'success',
        `Found ${safeLeads.length} leads in ${location}`,
        `Source: ${data?.provider || 'Local Directory'}`
      );
    } catch {
      const instantLeads = generateSmartLocalLeads(location.trim(), activeCategory, 12);
      setResults(instantLeads);
      setProviderUsed('Smart Local Directory (Instant)');
      setSelectedIds(new Set(instantLeads.map((l) => l.id)));
      onNotify(
        'info',
        `Loaded ${instantLeads.length} local leads in ${location}`,
        'Generated via Smart Local Directory.'
      );
    } finally {
      setSearching(false);
    }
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
    const chosen = results.filter((r) => selectedIds.has(r.id) && r.phone.length >= 10);
    if (chosen.length === 0) {
      onNotify('error', 'No valid leads selected', 'Select at least one lead with a 10-digit phone.');
      return;
    }
    const now = new Date().toISOString();
    const records: LeadRecord[] = chosen.map((c) => ({
      id: `lead_loc_${Date.now()}_${c.phone}`,
      businessId: business.id,
      name: c.name,
      phone: c.phone.slice(-10),
      category: c.category,
      address: c.address,
      source: 'Location Finder',
      interest: `${c.category} in ${location}`,
      reminderRule: '24 Hours',
      reminderAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
      reminderMessage: outreachMsg.replace(/\{name\}/g, c.name),
      reminderStatus: 'Pending',
      createdAt: now,
    }));
    storageService.saveManyLeads(records);
    onLeadsAdded();
    onNotify('success', `Saved ${records.length} leads`, 'Added to your Lead & Reminder CRM.');
  }

  async function handleGenerateOutreachAi() {
    setWritingAi(true);
    try {
      const msg = await apiService.generateNoticeText({
        purpose: `B2B/local promotional introduction to ${activeCategory || 'local'} businesses in ${location}`,
        language: 'Bilingual',
        channel: 'WhatsApp',
        businessName: business.name,
        phone: business.whatsappNumber,
        address: business.address,
      });
      setOutreachMsg(msg);
    } catch (err) {
      onNotify(
        'error',
        'AI writer error',
        err instanceof Error ? err.message : 'Unable to write outreach copy.'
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
      <form
        onSubmit={handleSearch}
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
      >
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Location-Based Lead Finder & Bulk Outreach
          </h2>
          <p className="text-xs text-slate-500">
            Search any locality & category via Google Places API or AI Local Directory fallback.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div className="sm:col-span-5">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Target Location / City / Area
            </label>
            <div className="relative">
              <MapPin className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Barasat, Madhyamgram, Kolkata"
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2.5 text-sm text-slate-900"
              />
            </div>
          </div>

          <div className="sm:col-span-5">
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

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={searching}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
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

      {results.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Discovered Leads Table */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-600">
                <strong className="text-slate-900">{results.length} Prospects</strong> ·{' '}
                <span>{providerUsed}</span>
              </div>
              <div className="flex items-center gap-2">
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
                    <th className="px-3 py-2.5 font-semibold text-right">Direct</th>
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
                      <td className="px-3 py-2.5 font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {lead.phone ? `+91 ${lead.phone}` : '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {lead.phone && (
                          <a
                            href={`https://wa.me/91${lead.phone}?text=${encodeURIComponent(
                              personalizeMessage(outreachMsg, lead)
                            )}`}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs font-semibold text-emerald-700 hover:underline"
                          >
                            WhatsApp
                          </a>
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

            <button
              type="button"
              onClick={handleBulkSendSelected}
              disabled={sendingBulk || selectedIds.size === 0}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              Trigger Bulk WhatsApp / SMS ({selectedIds.size} selected)
            </button>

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
    </div>
  );
}
