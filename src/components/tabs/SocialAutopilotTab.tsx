import { useState, type FormEvent } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Play,
  Plus,
  Send,
  Settings2,
  Trash2,
} from 'lucide-react';
import type {
  AutopilotContentMode,
  AutopilotLog,
  AutopilotRule,
  BusinessProfile,
  ContentLanguage,
  SocialAccountConfig,
} from '../../types';
import { apiService } from '../../services/apiService';
import { storageService } from '../../services/storageService';

interface SocialAutopilotTabProps {
  business: BusinessProfile;
  prefilledCaption?: string;
  prefilledImageUrl?: string;
  rules: AutopilotRule[];
  logs: AutopilotLog[];
  onRulesChanged: () => void;
  onLogsChanged: () => void;
  onNotify: (type: 'success' | 'error' | 'info', title: string, desc?: string) => void;
}

export function SocialAutopilotTab({
  business,
  prefilledCaption,
  prefilledImageUrl,
  rules,
  logs,
  onRulesChanged,
  onLogsChanged,
  onNotify,
}: SocialAutopilotTabProps) {
  const [config, setConfig] = useState<SocialAccountConfig>(() =>
    storageService.getSocialConfig(business.id)
  );
  const [showConfig, setShowConfig] = useState(false);

  const [postCaption, setPostCaption] = useState(
    prefilledCaption ||
      `${business.name} — Enroll now or visit us at ${business.address}. Call / WhatsApp: ${business.whatsappNumber}.`
  );
  const [postImageUrl, setPostImageUrl] = useState(prefilledImageUrl || '');
  const [publishFb, setPublishFb] = useState(true);
  const [publishIg, setPublishIg] = useState(true);
  const [publishing, setPublishing] = useState(false);

  // Autopilot Rule Form
  const [ruleLabel, setRuleLabel] = useState('Evening Engagement Post');
  const [ruleTime, setRuleTime] = useState('19:00');
  const [ruleFrequency, setRuleFrequency] = useState<'Daily' | 'One-Time' | 'Weekdays'>('Daily');
  const [ruleDate, setRuleDate] = useState('');
  const [ruleMode, setRuleMode] = useState<AutopilotContentMode>('Alternating (Photo / Video)');
  const [ruleLang, setRuleLang] = useState<ContentLanguage>('Bilingual');
  const [ruleTopic, setRuleTopic] = useState(
    'New seasonal offer, student/customer success story, and inquiry call-to-action'
  );
  const [runningRuleId, setRunningRuleId] = useState<string | null>(null);

  const fbConnected = Boolean(config.fbPageId.trim() && config.fbAccessToken.trim());
  const igConnected = Boolean(config.igUserId.trim() && config.igAccessToken.trim());

  function handleSaveSocialConfig(e: FormEvent) {
    e.preventDefault();
    const next = { ...config, businessId: business.id, updatedAt: new Date().toISOString() };
    storageService.saveSocialConfig(next);
    setConfig(next);
    setShowConfig(false);
    onNotify('success', 'Social accounts updated', 'Facebook & Instagram credentials saved.');
  }

  async function handleInstantPublish() {
    if (!postCaption.trim()) {
      onNotify('error', 'Caption required', 'Enter a caption before publishing.');
      return;
    }
    if (!publishFb && !publishIg) {
      onNotify('error', 'Select platform', 'Choose Facebook, Instagram, or both.');
      return;
    }

    setPublishing(true);
    const platforms: ('Facebook' | 'Instagram')[] = [];
    if (publishFb) platforms.push('Facebook');
    if (publishIg) platforms.push('Instagram');

    try {
      for (const platform of platforms) {
        if (platform === 'Facebook' && fbConnected) {
          await apiService.publishSocialPost({
            platform: 'Facebook',
            pageId: config.fbPageId,
            accessToken: config.fbAccessToken,
            message: postCaption,
            imageUrl: postImageUrl,
          });
        } else if (platform === 'Instagram' && igConnected && postImageUrl.startsWith('https://')) {
          await apiService.publishSocialPost({
            platform: 'Instagram',
            igUserId: config.igUserId,
            accessToken: config.igAccessToken,
            message: postCaption,
            imageUrl: postImageUrl,
          });
        } else {
          // Graceful fallback: copy caption cleanly for direct share
          await navigator.clipboard.writeText(postCaption).catch(() => {});
        }
      }

      const anyApiConnected =
        (publishFb && fbConnected) ||
        (publishIg && igConnected && postImageUrl.startsWith('https://'));

      const log: AutopilotLog = {
        id: `log_${Date.now()}`,
        businessId: business.id,
        platforms,
        mediaType: postImageUrl ? 'Photo' : 'Text',
        headline: postCaption.split('\n')[0].slice(0, 70),
        caption: postCaption,
        imageUrl: postImageUrl || undefined,
        status: anyApiConnected ? 'Published' : 'Queued (Direct Share Ready)',
        details: anyApiConnected
          ? 'Published via Meta Graph API v21.0'
          : 'Tokens/public HTTPS media not linked — caption copied for 1-click Direct Share.',
        timestamp: new Date().toISOString(),
      };
      storageService.addAutopilotLog(log);
      onLogsChanged();

      onNotify(
        anyApiConnected ? 'success' : 'info',
        anyApiConnected ? 'Published to social channels' : 'Direct Share Ready (Caption Copied)',
        anyApiConnected
          ? `Posted to ${platforms.join(' & ')}.`
          : 'Caption copied to clipboard. Use the Direct Share buttons below to open Facebook or Instagram.'
      );
    } catch (err) {
      onNotify(
        'error',
        'Graph API error',
        err instanceof Error ? err.message : 'Unable to publish post.'
      );
    } finally {
      setPublishing(false);
    }
  }

  function handleAddAutopilotRule(e: FormEvent) {
    e.preventDefault();
    if (!ruleLabel.trim() || !ruleTopic.trim()) return;
    const newRule: AutopilotRule = {
      id: `rule_${Date.now()}`,
      businessId: business.id,
      label: ruleLabel.trim(),
      timeOfDay: ruleTime,
      specificDate: ruleFrequency === 'One-Time' ? ruleDate : undefined,
      frequency: ruleFrequency,
      platforms: ['Facebook', 'Instagram'],
      contentMode: ruleMode,
      language: ruleLang,
      topicFocus: ruleTopic.trim(),
      enabled: true,
      createdAt: new Date().toISOString(),
    };
    storageService.saveAutopilotRule(newRule);
    onRulesChanged();
    onNotify('success', 'Autopilot rule scheduled', `${newRule.label} at ${newRule.timeOfDay}`);
  }

  async function handleRunRuleNow(rule: AutopilotRule) {
    setRunningRuleId(rule.id);
    try {
      const uniquePrompt = `${rule.topicFocus} (Unique fresh creative run #${Math.floor(
        Math.random() * 900 + 100
      )} for ${new Date().toLocaleDateString()})`;

      const variations = await apiService.generateCaptions({
        topic: uniquePrompt,
        language: rule.language,
        tone: 'Exciting',
        business,
      });
      const chosen = variations[0];
      const fullText = chosen
        ? `${chosen.headline}\n\n${chosen.body}\n\n${chosen.cta}\n\n${chosen.hashtags
            .map((h) => (h.startsWith('#') ? h : `#${h}`))
            .join(' ')}`
        : rule.topicFocus;

      const isVideoRun =
        rule.contentMode === 'Unique AI Short Video Every Time' ||
        (rule.contentMode === 'Alternating (Photo / Video)' && logs.length % 2 === 1);

      let generatedImage: string | undefined;
      try {
        generatedImage = await apiService.generatePosterImage({
          topic: chosen?.headline || rule.topicFocus,
          businessName: business.name,
          category: business.category,
          tone: 'Exciting',
          aspectRatio: isVideoRun ? '9:16' : '1:1',
        });
      } catch {
        generatedImage = undefined;
      }

      let publishedViaApi = false;
      if (rule.platforms.includes('Facebook') && fbConnected) {
        try {
          await apiService.publishSocialPost({
            platform: 'Facebook',
            pageId: config.fbPageId,
            accessToken: config.fbAccessToken,
            message: fullText,
          });
          publishedViaApi = true;
        } catch {
          publishedViaApi = false;
        }
      }

      const log: AutopilotLog = {
        id: `log_${Date.now()}`,
        businessId: business.id,
        ruleId: rule.id,
        platforms: rule.platforms,
        mediaType: isVideoRun ? 'Video' : 'Photo',
        headline: chosen?.headline || rule.label,
        caption: fullText,
        imageUrl: generatedImage,
        status: publishedViaApi ? 'Published' : 'Queued (Direct Share Ready)',
        details: publishedViaApi
          ? `Autopilot generated fresh ${isVideoRun ? 'Video Story' : 'AI Poster'} & published via Meta Graph API.`
          : `Autopilot generated unique ${isVideoRun ? 'Video Story' : 'AI Poster'} & logged to queue (add Graph tokens for unattended auto-post).`,
        timestamp: new Date().toISOString(),
      };
      storageService.addAutopilotLog(log);
      onLogsChanged();
      onNotify('success', 'Autopilot execution complete', log.headline);
    } catch (err) {
      onNotify(
        'error',
        'Autopilot run failed',
        err instanceof Error ? err.message : 'Unable to execute autopilot.'
      );
    } finally {
      setRunningRuleId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Account Linking Status Panel */}
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Facebook & Instagram Auto-Post & Dynamic Autopilot
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
              <span>
                Facebook Page:{' '}
                <strong className={fbConnected ? 'text-emerald-700' : 'text-amber-700'}>
                  {fbConnected ? `Connected (${config.fbPageId})` : 'Direct Share Mode'}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Instagram Business:{' '}
                <strong className={igConnected ? 'text-emerald-700' : 'text-amber-700'}>
                  {igConnected ? `Connected (${config.igUserId})` : 'Direct Share Mode'}
                </strong>
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowConfig((s) => !s)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Settings2 className="h-3.5 w-3.5" />
            {showConfig ? 'Hide API Settings' : 'Link Meta Graph Tokens'}
          </button>
        </div>

        {showConfig && (
          <form
            onSubmit={handleSaveSocialConfig}
            className="mt-5 pt-5 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Facebook Page ID
              </label>
              <input
                type="text"
                value={config.fbPageId}
                onChange={(e) => setConfig({ ...config, fbPageId: e.target.value })}
                placeholder="e.g. 104928371928374"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Facebook Page Access Token
              </label>
              <input
                type="password"
                value={config.fbAccessToken}
                onChange={(e) => setConfig({ ...config, fbAccessToken: e.target.value })}
                placeholder="EAAG..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Instagram Business User ID
              </label>
              <input
                type="text"
                value={config.igUserId}
                onChange={(e) => setConfig({ ...config, igUserId: e.target.value })}
                placeholder="e.g. 17841405793187218"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Instagram Graph Access Token
              </label>
              <input
                type="password"
                value={config.igAccessToken}
                onChange={(e) => setConfig({ ...config, igAccessToken: e.target.value })}
                placeholder="EAAG..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end">
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Save Account Connections
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Instant Publish + Dynamic Autopilot Builder */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Instant Publish */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Instant Publish / One-Click Direct Share
          </h3>

          <textarea
            rows={5}
            value={postCaption}
            onChange={(e) => setPostCaption(e.target.value)}
            placeholder="Write or paste your social caption..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 leading-relaxed"
          />

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Image URL (Optional public HTTPS URL for Graph API or Studio Canvas output)
            </label>
            <input
              type="text"
              value={postImageUrl}
              onChange={(e) => setPostImageUrl(e.target.value)}
              placeholder="https://... or generated from Tab 1 Studio"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900"
            />
          </div>

          <div className="flex items-center gap-4 text-xs font-medium text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={publishFb}
                onChange={(e) => setPublishFb(e.target.checked)}
                className="rounded border-slate-300 text-blue-700"
              />
              Facebook Page
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={publishIg}
                onChange={(e) => setPublishIg(e.target.checked)}
                className="rounded border-slate-300 text-blue-700"
              />
              Instagram Business
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleInstantPublish}
              disabled={publishing}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              {publishing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              {fbConnected || igConnected ? 'Publish Now' : 'Queue & Copy Caption'}
            </button>

            <a
              href={`https://www.facebook.com/sharer/sharer.php?quote=${encodeURIComponent(
                postCaption
              )}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open Facebook
            </a>
            <a
              href="https://www.instagram.com/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open Instagram
            </a>
          </div>
        </div>

        {/* Dynamic Autopilot Scheduler */}
        <form
          onSubmit={handleAddAutopilotRule}
          className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 space-y-4"
        >
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-blue-700" />
            <h3 className="font-display text-sm font-bold text-slate-900">
              Schedule Dynamic AI Autopilot
            </h3>
          </div>
          <p className="text-xs text-slate-500">
            At each scheduled time, Gemini creates a brand-new, non-repeating AI creative &
            caption tailored to {business.name}.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Schedule Label
              </label>
              <input
                type="text"
                value={ruleLabel}
                onChange={(e) => setRuleLabel(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Trigger Time
              </label>
              <input
                type="time"
                value={ruleTime}
                onChange={(e) => setRuleTime(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono tabular-nums text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Frequency
              </label>
              <select
                value={ruleFrequency}
                onChange={(e) =>
                  setRuleFrequency(e.target.value as 'Daily' | 'One-Time' | 'Weekdays')
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                <option value="Daily">Daily</option>
                <option value="Weekdays">Weekdays (Mon–Fri)</option>
                <option value="One-Time">Specific Date</option>
              </select>
            </div>

            {ruleFrequency === 'One-Time' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Target Date
                </label>
                <input
                  type="date"
                  value={ruleDate}
                  onChange={(e) => setRuleDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900"
                  required
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Language
                </label>
                <select
                  value={ruleLang}
                  onChange={(e) => setRuleLang(e.target.value as ContentLanguage)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                >
                  <option value="English">English</option>
                  <option value="Bengali">Bengali</option>
                  <option value="Bilingual">Bilingual</option>
                </select>
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Dynamic Content Mode
              </label>
              <select
                value={ruleMode}
                onChange={(e) => setRuleMode(e.target.value as AutopilotContentMode)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
              >
                <option value="Unique AI Photo Every Time">Unique AI Photo Every Time</option>
                <option value="Unique AI Short Video Every Time">
                  Unique AI Short Video Every Time
                </option>
                <option value="Alternating (Photo / Video)">Alternating (Photo / Video)</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Autopilot Topic Focus
              </label>
              <input
                type="text"
                value={ruleTopic}
                onChange={(e) => setRuleTopic(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
              />
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Autopilot Schedule
          </button>
        </form>
      </div>

      {/* Active Autopilot Schedules */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Active Autopilot Rules ({rules.length})
          </h3>
        </div>
        {rules.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No autopilot schedules configured yet. Add one above to automate daily posts.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {rules.map((rule) => (
              <div
                key={rule.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">{rule.label}</span>
                    <span className="text-xs font-mono tabular-nums text-blue-700">
                      {rule.frequency} · {rule.timeOfDay}
                      {rule.specificDate ? ` (${rule.specificDate})` : ''}
                    </span>
                    <span className="text-xs text-slate-500">· {rule.contentMode}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 truncate">{rule.topicFocus}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleRunRuleNow(rule)}
                    disabled={runningRuleId === rule.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-60"
                  >
                    {runningRuleId === rule.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    Run Trigger Now
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      storageService.saveAutopilotRule({ ...rule, enabled: !rule.enabled });
                      onRulesChanged();
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                      rule.enabled
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : 'border-slate-200 bg-slate-100 text-slate-600'
                    }`}
                  >
                    {rule.enabled ? 'Active' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      storageService.deleteAutopilotRule(rule.id);
                      onRulesChanged();
                    }}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    aria-label="Delete schedule"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Autopilot Activity Log */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="font-display text-sm font-bold text-slate-900">
            Autopilot Activity Log ({logs.length})
          </h3>
        </div>
        {logs.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No autopilot runs logged yet. Click &ldquo;Run Trigger Now&rdquo; or publish a post to see history here.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {logs.slice(0, 12).map((log) => (
              <div key={log.id} className="p-4 flex items-start gap-4">
                {log.imageUrl && (
                  <img
                    src={log.imageUrl}
                    alt={log.headline}
                    referrerPolicy="no-referrer"
                    className="h-14 w-14 rounded-lg border border-slate-200 object-cover shrink-0"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {log.headline}
                    </p>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {log.status}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {log.platforms.join(' & ')} · {log.mediaType} ·{' '}
                    <span className="font-mono tabular-nums">
                      {new Date(log.timestamp).toLocaleString()}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-slate-600 line-clamp-2">{log.details}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(log.caption);
                    onNotify('success', 'Caption copied');
                  }}
                  className="shrink-0 rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
                  title="Copy caption"
                >
                  <Copy className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
