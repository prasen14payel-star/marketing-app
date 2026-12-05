import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  BellRing,
  CheckCircle2,
  ExternalLink,
  MessageSquarePlus,
  Play,
  RefreshCw,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import type { BulkCampaign, BusinessProfile, LeadRecord } from '../../types';
import { apiService } from '../../services/apiService';
import {
  isValid10DigitMobile,
  normalizeIndianMobile,
  storageService,
} from '../../services/storageService';

export interface WhatsappPrefillBatch {
  contacts: Array<{ name: string; phone: string }>;
  messageTemplate?: string;
  token: number;
}

interface WhatsappOutreachTabProps {
  business: BusinessProfile;
  leads: LeadRecord[];
  prefilledBatch?: WhatsappPrefillBatch | null;
  onLeadsChanged: () => void;
  onCampaignLogged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, desc?: string) => void;
}

export function WhatsappOutreachTab({
  business,
  leads,
  prefilledBatch,
  onLeadsChanged,
  onCampaignLogged,
  onNotify,
}: WhatsappOutreachTabProps) {
  // Quick-add incoming WhatsApp lead
  const [leadName, setLeadName] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadMsg, setLeadMsg] = useState('');
  const [reminderRule, setReminderRule] = useState<LeadRecord['reminderRule']>('2 Hours');
  const [customReminderAt, setCustomReminderAt] = useState('');
  const [reminderText, setReminderText] = useState(
    `Namaskar {name}! Following up on your inquiry with ${business.name}. Let us know if you would like fees, timings, or a free demo class. Call ${business.whatsappNumber}.`
  );
  const [syncingWebhook, setSyncingWebhook] = useState(false);

  // Bulk WhatsApp & SMS Campaign
  const [csvContacts, setCsvContacts] = useState<Array<{ name: string; phone: string }>>([]);
  const [importedLabel, setImportedLabel] = useState<string>('Uploaded CSV');
  const [useSavedLeads, setUseSavedLeads] = useState(true);
  const [bulkChannel, setBulkChannel] = useState<'WhatsApp' | 'SMS' | 'WhatsApp + SMS'>('WhatsApp');
  const [offerVar, setOfferVar] = useState('20% Early-Bird Discount');
  const [bulkTemplate, setBulkTemplate] = useState(
    `Hi {name}, special update from {business}: {offer}! Reply or call ${business.whatsappNumber} to book your slot.`
  );
  const [delaySeconds, setDelaySeconds] = useState(3);
  const [isSending, setIsSending] = useState(false);
  const [sentProgress, setSentProgress] = useState(0);
  const [sentTotal, setSentTotal] = useState(0);
  const stopFlagRef = useRef(false);

  useEffect(() => {
    if (!prefilledBatch || prefilledBatch.contacts.length === 0) return;
    setCsvContacts(prefilledBatch.contacts);
    setImportedLabel('Selected from Lead Finder');
    setUseSavedLeads(false);
    if (prefilledBatch.messageTemplate?.trim()) {
      setBulkTemplate(prefilledBatch.messageTemplate);
    }
  }, [prefilledBatch]);

  function computeReminderAt(rule: LeadRecord['reminderRule']): string | undefined {
    const now = Date.now();
    if (rule === '2 Hours') return new Date(now + 2 * 3600 * 1000).toISOString();
    if (rule === '24 Hours') return new Date(now + 24 * 3600 * 1000).toISOString();
    if (rule === '3 Days') return new Date(now + 3 * 24 * 3600 * 1000).toISOString();
    if (rule === 'Custom' && customReminderAt) return new Date(customReminderAt).toISOString();
    return undefined;
  }

  function handleAddIncomingLead(e: FormEvent) {
    e.preventDefault();
    if (!leadName.trim() || !isValid10DigitMobile(leadPhone)) {
      onNotify('error', 'Valid details required', 'Enter lead name and 10-digit WhatsApp number.');
      return;
    }
    const norm = normalizeIndianMobile(leadPhone);
    const nextLead: LeadRecord = {
      id: `lead_wa_${Date.now()}`,
      businessId: business.id,
      name: leadName.trim(),
      phone: norm,
      source: 'WhatsApp Incoming',
      lastMessage: leadMsg.trim() || 'Incoming WhatsApp inquiry',
      reminderRule,
      reminderAt: computeReminderAt(reminderRule),
      reminderMessage: reminderText.replace(/\{name\}/g, leadName.trim()),
      reminderStatus: reminderRule === 'None' ? 'None' : 'Pending',
      createdAt: new Date().toISOString(),
    };
    storageService.saveLead(nextLead);
    onLeadsChanged();
    setLeadName('');
    setLeadPhone('');
    setLeadMsg('');
    onNotify('success', 'Incoming lead logged', `Follow-up reminder set (${reminderRule}).`);
  }

  async function handleSyncWebhook() {
    setSyncingWebhook(true);
    try {
      const msgs = await apiService.fetchRecentWebhookMessages();
      if (msgs.length === 0) {
        onNotify(
          'info',
          'No new webhook events',
          'Point your Meta WhatsApp Webhook to /api/webhooks/whatsapp or use Quick-Add.'
        );
      } else {
        const newLeads: LeadRecord[] = msgs.map((m) => ({
          id: `lead_wh_${m.id}`,
          businessId: business.id,
          name: m.name,
          phone: m.from,
          source: 'WhatsApp Incoming',
          lastMessage: m.text,
          reminderRule: '2 Hours',
          reminderAt: new Date(Date.now() + 2 * 3600 * 1000).toISOString(),
          reminderMessage: reminderText.replace(/\{name\}/g, m.name),
          reminderStatus: 'Pending',
          createdAt: m.receivedAt,
        }));
        storageService.saveManyLeads(newLeads);
        onLeadsChanged();
        onNotify('success', `Synced ${newLeads.length} webhook leads`);
      }
    } finally {
      setSyncingWebhook(false);
    }
  }

  function handleCsvUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      const parsed: Array<{ name: string; phone: string }> = [];
      for (const line of lines) {
        const parts = line.split(/[,;\t]/).map((p) => p.trim().replace(/^"|"$/g, ''));
        // Find a 10-digit phone in row
        const phoneCell = parts.find((p) => isValid10DigitMobile(p));
        if (phoneCell) {
          const nameCell = parts.find((p) => p !== phoneCell && p.length > 0) || 'Customer';
          parsed.push({ name: nameCell, phone: normalizeIndianMobile(phoneCell) });
        }
      }
      setCsvContacts(parsed);
      setImportedLabel('Uploaded CSV');
      setUseSavedLeads(false);
      onNotify('success', `Imported ${parsed.length} contacts from CSV`);
    };
    reader.readAsText(file);
  }

  async function handleStartBulkQueue() {
    const recipients = useSavedLeads
      ? leads.map((l) => ({ name: l.name, phone: l.phone }))
      : csvContacts;

    if (recipients.length === 0) {
      onNotify('error', 'No recipients', 'Add leads or upload a CSV file first.');
      return;
    }

    stopFlagRef.current = false;
    setIsSending(true);
    setSentProgress(0);
    setSentTotal(recipients.length);

    const socialCfg = storageService.getSocialConfig(business.id);
    let delivered = 0;

    for (let i = 0; i < recipients.length; i++) {
      if (stopFlagRef.current) break;
      const r = recipients[i];
      const msg = bulkTemplate
        .replace(/\{name\}/g, r.name)
        .replace(/\{business\}/g, business.name)
        .replace(/\{offer\}/g, offerVar);

      try {
        await apiService.sendWhatsappMessage({
          to: r.phone,
          message: msg,
          phoneNumberId: socialCfg.waPhoneNumberId,
          accessToken: socialCfg.waAccessToken,
        });
        delivered++;
      } catch {
        // Continue queue
      }
      setSentProgress(i + 1);

      if (i < recipients.length - 1 && !stopFlagRef.current) {
        await new Promise((resolve) => setTimeout(resolve, Math.min(delaySeconds, 5) * 1000));
      }
    }

    const campaign: BulkCampaign = {
      id: `camp_wa_${Date.now()}`,
      businessId: business.id,
      title: `Bulk ${bulkChannel} (${recipients.length} contacts)`,
      channel: bulkChannel,
      recipientCount: recipients.length,
      deliveredCount: delivered,
      messageTemplate: bulkTemplate,
      delaySeconds,
      status: stopFlagRef.current ? 'Paused' : 'Completed',
      createdAt: new Date().toISOString(),
    };
    storageService.saveCampaign(campaign);
    onCampaignLogged();
    setIsSending(false);
    onNotify('success', `Bulk queue finished`, `Processed ${delivered} of ${recipients.length} contacts.`);
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Incoming Lead & Auto-Reminder Quick Add */}
        <form
          onSubmit={handleAddIncomingLead}
          className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <MessageSquarePlus className="h-4 w-4 text-blue-700" />
              <h2 className="font-display text-sm font-bold text-slate-900">
                Log Incoming WhatsApp Lead
              </h2>
            </div>
            <button
              type="button"
              onClick={handleSyncWebhook}
              disabled={syncingWebhook}
              className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingWebhook ? 'animate-spin' : ''}`} />
              Sync Webhook
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={leadName}
              onChange={(e) => setLeadName(e.target.value)}
              placeholder="Customer Name *"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
            <input
              type="tel"
              value={leadPhone}
              onChange={(e) => setLeadPhone(e.target.value)}
              placeholder="10-Digit Mobile *"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono tabular-nums text-slate-900"
            />
          </div>

          <input
            type="text"
            value={leadMsg}
            onChange={(e) => setLeadMsg(e.target.value)}
            placeholder="Incoming message / query (e.g. Asked for ADCA fees)"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Auto-Reminder Rule
              </label>
              <select
                value={reminderRule}
                onChange={(e) => setReminderRule(e.target.value as LeadRecord['reminderRule'])}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                <option value="2 Hours">After 2 Hours</option>
                <option value="24 Hours">After 24 Hours</option>
                <option value="3 Days">After 3 Days</option>
                <option value="Custom">Exact Date & Time</option>
                <option value="None">No Reminder</option>
              </select>
            </div>

            {reminderRule === 'Custom' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reminder Date & Time
                </label>
                <input
                  type="datetime-local"
                  value={customReminderAt}
                  onChange={(e) => setCustomReminderAt(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-mono text-slate-900"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Follow-Up Reminder Message
            </label>
            <textarea
              rows={3}
              value={reminderText}
              onChange={(e) => setReminderText(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Save Lead & Schedule Reminder
          </button>
        </form>

        {/* Bulk WhatsApp & SMS Campaign Sender */}
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h2 className="font-display text-sm font-bold text-slate-900">
              Bulk WhatsApp & SMS Campaign Sender
            </h2>
            <div className="flex items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                <Upload className="h-3.5 w-3.5" />
                Upload CSV / Contacts
                <input
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleCsvUpload}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Recipient Source
              </label>
              <select
                value={useSavedLeads ? 'saved' : 'csv'}
                onChange={(e) => setUseSavedLeads(e.target.value === 'saved')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                <option value="saved">Saved CRM Leads ({leads.length})</option>
                <option value="csv">
                  {importedLabel} ({csvContacts.length})
                </option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Channel
              </label>
              <select
                value={bulkChannel}
                onChange={(e) =>
                  setBulkChannel(e.target.value as 'WhatsApp' | 'SMS' | 'WhatsApp + SMS')
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                <option value="WhatsApp">WhatsApp</option>
                <option value="SMS">SMS</option>
                <option value="WhatsApp + SMS">WhatsApp + SMS</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Anti-Ban Delay ({delaySeconds}s)
              </label>
              <input
                type="range"
                min="1"
                max="10"
                value={delaySeconds}
                onChange={(e) => setDelaySeconds(Number(e.target.value))}
                className="w-full mt-2"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Offer Variable (<code className="font-mono">{'{offer}'}</code>)
            </label>
            <input
              type="text"
              value={offerVar}
              onChange={(e) => setOfferVar(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Message Template (Supports <code className="font-mono">{'{name}'}</code>,{' '}
              <code className="font-mono">{'{business}'}</code>,{' '}
              <code className="font-mono">{'{offer}'}</code>)
            </label>
            <textarea
              rows={4}
              value={bulkTemplate}
              onChange={(e) => setBulkTemplate(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 leading-relaxed"
            />
          </div>

          {isSending && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-mono tabular-nums text-slate-700">
                <span>
                  Sending batch ({sentProgress}/{sentTotal})...
                </span>
                <span>{Math.round((sentProgress / Math.max(1, sentTotal)) * 100)}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  className="h-full bg-emerald-600 transition-all"
                  style={{ width: `${(sentProgress / Math.max(1, sentTotal)) * 100}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            {!isSending ? (
              <button
                type="button"
                onClick={handleStartBulkQueue}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <Play className="h-3.5 w-3.5" />
                Start Automated Batch Queue
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  stopFlagRef.current = true;
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-700"
              >
                <Square className="h-3.5 w-3.5" />
                Stop Queue
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Lead & Auto-Reminder Queue Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BellRing className="h-4 w-4 text-blue-700" />
            <h3 className="font-display text-sm font-bold text-slate-900">
              Incoming Leads & Follow-Up Reminder Queue ({leads.length})
            </h3>
          </div>
        </div>

        {leads.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No leads saved yet. Add an incoming inquiry above, import CSV, or capture leads from Location Finder / QR Card.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Lead</th>
                  <th className="px-3 py-2.5 font-semibold">Source & Note</th>
                  <th className="px-3 py-2.5 font-semibold">Reminder Schedule</th>
                  <th className="px-3 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {leads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{lead.name}</p>
                      <p className="font-mono tabular-nums text-slate-600">{lead.phone}</p>
                    </td>
                    <td className="px-3 py-3 max-w-xs">
                      <p className="font-medium text-slate-700">{lead.source}</p>
                      <p className="text-slate-500 truncate">
                        {lead.lastMessage || lead.interest || '—'}
                      </p>
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums text-slate-600">
                      {lead.reminderRule}
                      {lead.reminderAt && (
                        <span className="block text-[11px] text-slate-400">
                          {new Date(lead.reminderAt).toLocaleString()}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <span
                        className={`font-semibold ${
                          lead.reminderStatus === 'Completed'
                            ? 'text-emerald-700'
                            : lead.reminderStatus === 'Pending'
                            ? 'text-amber-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {lead.reminderStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <a
                          href={`https://wa.me/91${lead.phone}?text=${encodeURIComponent(
                            lead.reminderMessage ||
                              `Namaskar ${lead.name}! Following up from ${business.name}.`
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => {
                            storageService.saveLead({ ...lead, reminderStatus: 'Completed' });
                            onLeadsChanged();
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Send WA
                        </a>
                        {lead.reminderStatus !== 'Completed' && (
                          <button
                            type="button"
                            onClick={() => {
                              storageService.saveLead({ ...lead, reminderStatus: 'Completed' });
                              onLeadsChanged();
                              onNotify('success', 'Reminder marked completed');
                            }}
                            className="rounded-md border border-slate-200 p-1 text-slate-600 hover:bg-slate-100"
                            title="Mark completed"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            storageService.deleteLead(lead.id);
                            onLeadsChanged();
                          }}
                          className="rounded-md p-1 text-slate-400 hover:text-red-600"
                          title="Delete lead"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
