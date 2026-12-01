import { useState } from 'react';
import {
  BarChart3,
  CalendarHeart,
  Loader2,
  Send,
  Sparkles,
} from 'lucide-react';
import type {
  AutopilotLog,
  BulkCampaign,
  BusinessProfile,
  LeadRecord,
} from '../../types';
import { apiService } from '../../services/apiService';
import {
  INDIAN_FESTIVAL_CALENDAR,
  PRESET_BACKDROPS,
} from '../../services/festivalData';
import { storageService } from '../../services/storageService';
import { BrandOverlayCanvas } from '../BrandOverlayCanvas';

interface FestivalAnalyticsTabProps {
  business: BusinessProfile;
  leads: LeadRecord[];
  autopilotLogs: AutopilotLog[];
  campaigns: BulkCampaign[];
  onCampaignLogged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, desc?: string) => void;
}

export function FestivalAnalyticsTab({
  business,
  leads,
  autopilotLogs,
  campaigns,
  onCampaignLogged,
  onNotify,
}: FestivalAnalyticsTabProps) {
  const [selectedFestival, setSelectedFestival] = useState(INDIAN_FESTIVAL_CALENDAR[0]);
  const [wishText, setWishText] = useState(
    `Subho Sharadiya! Warm Durga Puja wishes from ${business.name}, ${business.address}. Enjoy our special Puja Admission & Festive Offer! Call / WhatsApp: ${business.whatsappNumber}.`
  );
  const [festivalPosterUrl, setFestivalPosterUrl] = useState<string>(
    PRESET_BACKDROPS[2].url
  );
  const [generatingWish, setGeneratingWish] = useState(false);
  const [sendingBulk, setSendingBulk] = useState(false);

  // Analytics Computations from Real State
  const totalPostsPublished = autopilotLogs.length;
  const autopilotRuns = autopilotLogs.filter((l) => Boolean(l.ruleId)).length;
  const totalBulkSent = campaigns.reduce((sum, c) => sum + c.deliveredCount, 0);
  const completedReminders = leads.filter(
    (l) => l.reminderStatus === 'Completed'
  ).length;
  const totalWithReminder = leads.filter((l) => l.reminderStatus !== 'None').length;
  const completionRate =
    totalWithReminder > 0
      ? Math.round((completedReminders / totalWithReminder) * 100)
      : 0;

  const sourceCounts = [
    {
      label: 'Location Finder',
      count: leads.filter((l) => l.source === 'Location Finder').length,
      color: 'bg-blue-600',
    },
    {
      label: 'WhatsApp Incoming',
      count: leads.filter((l) => l.source === 'WhatsApp Incoming').length,
      color: 'bg-emerald-600',
    },
    {
      label: 'QR Card',
      count: leads.filter((l) => l.source === 'QR Card').length,
      color: 'bg-amber-600',
    },
    {
      label: 'CSV / Manual',
      count: leads.filter(
        (l) => l.source === 'CSV Import' || l.source === 'Manual'
      ).length,
      color: 'bg-slate-600',
    },
  ];
  const maxSourceCount = Math.max(1, ...sourceCounts.map((s) => s.count));

  async function handleGenerateFestivalWish(fest = selectedFestival) {
    setSelectedFestival(fest);
    setGeneratingWish(true);
    try {
      const [msg, img] = await Promise.all([
        apiService.generateNoticeText({
          purpose: `${fest.name} (${fest.bengaliName}) greeting and festive customer offer: ${fest.defaultOfferIdea}`,
          language: 'Bilingual',
          channel: 'WhatsApp',
          businessName: business.name,
          phone: business.whatsappNumber,
          address: business.address,
        }),
        apiService
          .generatePosterImage({
            topic: `${fest.name} Indian festival celebration background`,
            businessName: business.name,
            category: business.category,
            tone: 'Exciting',
            aspectRatio: '1:1',
          })
          .catch(() => PRESET_BACKDROPS[2].url),
      ]);
      setWishText(msg);
      setFestivalPosterUrl(img);
      onNotify('success', `${fest.name} wish & poster ready`);
    } catch (err) {
      onNotify(
        'error',
        'Festival generation error',
        err instanceof Error ? err.message : 'Unable to generate festival wish.'
      );
    } finally {
      setGeneratingWish(false);
    }
  }

  async function handleBulkSendFestivalWish() {
    if (leads.length === 0) {
      onNotify('error', 'No leads saved', 'Add leads in Tab 3 or Tab 4 before bulk sending.');
      return;
    }
    setSendingBulk(true);
    const socialCfg = storageService.getSocialConfig(business.id);
    let sent = 0;
    for (const lead of leads) {
      try {
        await apiService.sendWhatsappMessage({
          to: lead.phone,
          message: wishText.replace(/\{name\}/g, lead.name),
          phoneNumberId: socialCfg.waPhoneNumberId,
          accessToken: socialCfg.waAccessToken,
        });
        sent++;
      } catch {
        // continue
      }
    }
    storageService.saveCampaign({
      id: `camp_fest_${Date.now()}`,
      businessId: business.id,
      title: `Festival Wish: ${selectedFestival.name}`,
      channel: 'WhatsApp',
      recipientCount: leads.length,
      deliveredCount: sent,
      messageTemplate: wishText,
      delaySeconds: 1,
      status: 'Completed',
      createdAt: new Date().toISOString(),
    });
    onCampaignLogged();
    setSendingBulk(false);
    onNotify(
      'success',
      `Sent ${selectedFestival.name} wishes`,
      `Dispatched to ${sent}/${leads.length} leads.`
    );
  }

  return (
    <div className="space-y-8">
      {/* Analytics Dashboard Section */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-blue-700" />
          <h2 className="font-display text-lg font-bold text-slate-900">
            Campaign Performance Analytics
          </h2>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">FB & IG Posts</p>
            <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
              {totalPostsPublished}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Autopilot Runs</p>
            <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
              {autopilotRuns}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Bulk WA / SMS Sent</p>
            <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
              {totalBulkSent}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Total Leads Captured</p>
            <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
              {leads.length}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs text-slate-500">Reminder Completion</p>
            <p className="mt-1 font-display text-2xl font-bold text-emerald-700 tabular-nums">
              {completionRate}%
            </p>
          </div>
        </div>

        {/* Visual Breakdown Chart */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Leads Captured by Channel
            </h3>
            <div className="space-y-3">
              {sourceCounts.map((src) => (
                <div key={src.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-slate-700">{src.label}</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {src.count}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${src.color}`}
                      style={{
                        width: `${Math.max(src.count > 0 ? 8 : 0, (src.count / maxSourceCount) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-slate-900">
              Recent Bulk Campaigns ({campaigns.length})
            </h3>
            {campaigns.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                No bulk outreach campaigns executed yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 max-h-48 overflow-y-auto">
                {campaigns.slice(0, 6).map((c) => (
                  <div key={c.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div className="min-w-0 pr-3">
                      <p className="font-semibold text-slate-900 truncate">{c.title}</p>
                      <p className="text-[11px] text-slate-500">
                        {c.channel} · {new Date(c.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-emerald-700 shrink-0">
                      {c.deliveredCount}/{c.recipientCount} sent
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Festival Auto-Wish Studio */}
      <section className="space-y-5 pt-4 border-t border-slate-200">
        <div className="flex items-center gap-2">
          <CalendarHeart className="h-5 w-5 text-blue-700" />
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Indian & Bengali Festival Auto-Wish Studio
            </h2>
            <p className="text-xs text-slate-500">
              Pick any upcoming festival to generate branded posters, bilingual greetings, and
              bulk send to all {leads.length} saved leads.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {INDIAN_FESTIVAL_CALENDAR.map((fest) => {
            const active = selectedFestival.id === fest.id;
            return (
              <div
                key={fest.id}
                onClick={() => setSelectedFestival(fest)}
                className={`cursor-pointer rounded-xl border bg-white p-4 transition-all ${
                  active
                    ? 'border-blue-700 ring-2 ring-blue-700/15'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <p className="text-[11px] font-mono tabular-nums text-slate-500">
                  {fest.dateLabel}
                </p>
                <h3 className="mt-1 font-display text-sm font-bold text-slate-900">
                  {fest.name}
                </h3>
                <p className="text-xs text-slate-600">{fest.bengaliName}</p>
                <button
                  type="button"
                  onClick={(ev) => {
                    ev.stopPropagation();
                    void handleGenerateFestivalWish(fest);
                  }}
                  disabled={generatingWish}
                  className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  {generatingWish && active ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-blue-700" />
                  )}
                  Generate Wish & Poster
                </button>
              </div>
            );
          })}
        </div>

        {/* Wish Copy + Branded Poster Canvas */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-sm font-bold text-slate-900">
              {selectedFestival.name} Message & Branded Greeting
            </h3>
            <button
              type="button"
              onClick={handleBulkSendFestivalWish}
              disabled={sendingBulk}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {sendingBulk ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              Bulk Send Wish to All Leads ({leads.length})
            </button>
          </div>
          <textarea
            rows={3}
            value={wishText}
            onChange={(e) => setWishText(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
          />
        </div>

        <BrandOverlayCanvas
          business={business}
          imageUrl={festivalPosterUrl}
          headline={`${selectedFestival.name} · ${selectedFestival.bengaliName}`}
          subtext={selectedFestival.defaultOfferIdea}
          onImageBackdropChange={setFestivalPosterUrl}
        />
      </section>
    </div>
  );
}
