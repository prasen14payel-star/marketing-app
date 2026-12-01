import { useState, type FormEvent } from 'react';
import {
  Check,
  Copy,
  Film,
  Image as ImageIcon,
  Loader2,
  Send,
  Sparkles,
  Type as TypeIcon,
} from 'lucide-react';
import type {
  BusinessProfile,
  CaptionVariation,
  ContentLanguage,
  ContentTone,
  CreativeEnhancements,
  GeneratedAsset,
  MediaFormat,
} from '../../types';
import { apiService } from '../../services/apiService';
import { storageService } from '../../services/storageService';
import { PRESET_BACKDROPS } from '../../services/festivalData';
import { BrandOverlayCanvas } from '../BrandOverlayCanvas';
import { PromoVideoCanvas } from '../PromoVideoCanvas';
import {
  CreativeAddonsPanel,
  DEFAULT_CREATIVE_ENHANCEMENTS,
} from '../CreativeAddonsPanel';

interface ContentStudioTabProps {
  business: BusinessProfile;
  onNotify: (type: 'success' | 'error' | 'info', title: string, desc?: string) => void;
  onSendToSocialTab: (caption: string, imageUrl?: string) => void;
}

export function ContentStudioTab({
  business,
  onNotify,
  onSendToSocialTab,
}: ContentStudioTabProps) {
  const [topic, setTopic] = useState(
    'ADCA & Tally Prime New Batch Admissions Open with Free Demo Class'
  );
  const [language, setLanguage] = useState<ContentLanguage>('Bilingual');
  const [tone, setTone] = useState<ContentTone>('Exciting');
  const [format, setFormat] = useState<MediaFormat>('Photo Banner');
  const [enhancements, setEnhancements] = useState<CreativeEnhancements>(() => ({
    ...DEFAULT_CREATIVE_ENHANCEMENTS,
    websiteHandle: business.websiteUrl
      ? business.websiteUrl.replace(/^https?:\/\//i, '').replace(/\/$/, '')
      : '',
  }));

  const [loadingCopy, setLoadingCopy] = useState(false);
  const [loadingImage, setLoadingImage] = useState(false);

  const [captions, setCaptions] = useState<CaptionVariation[]>(() => {
    const existing = storageService.getAssets(business.id);
    return existing[0]?.captions ?? [];
  });
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [posterImageUrl, setPosterImageUrl] = useState<string>(
    () =>
      storageService.getAssets(business.id)[0]?.imageUrl || PRESET_BACKDROPS[0].url
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeCaption = captions[selectedIdx];

  function formatFullCaption(c: CaptionVariation): string {
    const bulletLines = c.bullets.map((b) => `• ${b}`).join('\n');
    const tags = c.hashtags
      .map((h) => (h.startsWith('#') ? h : `#${h.replace(/\s+/g, '')}`))
      .join(' ');
    return `${c.headline}\n\n${c.body}\n\n${bulletLines}\n\n${c.cta}\n\n${tags}`;
  }

  async function handleGenerateAll(e: FormEvent) {
    e.preventDefault();
    if (!topic.trim()) {
      onNotify('error', 'Topic required', 'Enter a product, course, or offer topic first.');
      return;
    }

    setLoadingCopy(true);
    if (format !== 'Text Caption Only') {
      setLoadingImage(true);
    }

    try {
      const copyPromise = apiService.generateCaptions({
        topic: topic.trim(),
        language,
        tone,
        business,
      });

      const imagePromise =
        format !== 'Text Caption Only'
          ? apiService
              .generatePosterImage({
                topic: topic.trim(),
                businessName: business.name,
                category: business.category,
                tone,
                aspectRatio: enhancements.aspectRatio,
              })
              .catch((err) => {
                onNotify(
                  'info',
                  'Using studio backdrop',
                  err instanceof Error
                    ? `AI image generation unavailable (${err.message}). Loaded studio backdrop for canvas editing.`
                    : 'Loaded studio backdrop for canvas editing.'
                );
                return posterImageUrl || PRESET_BACKDROPS[0].url;
              })
          : Promise.resolve(undefined);

      const [generatedCaptions, generatedImg] = await Promise.all([
        copyPromise,
        imagePromise,
      ]);

      setCaptions(generatedCaptions);
      setSelectedIdx(0);
      if (generatedImg) {
        setPosterImageUrl(generatedImg);
      }

      const asset: GeneratedAsset = {
        id: `asset_${Date.now()}`,
        businessId: business.id,
        topic: topic.trim(),
        language,
        tone,
        format,
        captions: generatedCaptions,
        imageUrl: generatedImg,
        createdAt: new Date().toISOString(),
      };
      storageService.saveAsset(asset);
      onNotify(
        'success',
        'Campaign content generated',
        `Created ${generatedCaptions.length} caption variations for ${business.name}.`
      );
    } catch (err) {
      onNotify(
        'error',
        'Generation failed',
        err instanceof Error ? err.message : 'Unable to reach Gemini API.'
      );
    } finally {
      setLoadingCopy(false);
      setLoadingImage(false);
    }
  }

  async function handleRegenerateImageOnly() {
    if (!topic.trim()) return;
    setLoadingImage(true);
    try {
      const img = await apiService.generatePosterImage({
        topic: topic.trim(),
        businessName: business.name,
        category: business.category,
        tone,
        aspectRatio: enhancements.aspectRatio,
      });
      setPosterImageUrl(img);
      onNotify('success', 'New AI visual generated', 'Applied to your brand canvas.');
    } catch (err) {
      onNotify(
        'error',
        'Image generation error',
        err instanceof Error ? err.message : 'Check API key settings.'
      );
    } finally {
      setLoadingImage(false);
    }
  }

  function handleCopyCaption(c: CaptionVariation) {
    void navigator.clipboard.writeText(formatFullCaption(c));
    setCopiedId(c.id);
    setTimeout(() => setCopiedId(null), 1800);
    onNotify('success', 'Caption copied', 'Ready to paste on Facebook, Instagram, or WhatsApp.');
  }

  return (
    <div className="space-y-6">
      {/* Input Generator Form */}
      <form
        onSubmit={handleGenerateAll}
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              AI Content, Poster & Video Studio
            </h2>
            <p className="text-xs text-slate-500">
              Active Brand: {business.name} · {business.whatsappNumber}
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
            {(
              [
                ['Photo Banner', ImageIcon],
                ['Short Promo Video', Film],
                ['Text Caption Only', TypeIcon],
              ] as const
            ).map(([fmt, Icon]) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormat(fmt)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  format === fmt
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {fmt}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Product, Course, or Offer Topic *
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. Summer 30% Off Computer Course / Festive Saree Sale"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="lg:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Language
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as ContentLanguage)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="English">English</option>
              <option value="Bengali">Bengali (বাংলা)</option>
              <option value="Bilingual">Bilingual (EN + বাংলা)</option>
            </select>
          </div>

          <div className="lg:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Tone
            </label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value as ContentTone)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              <option value="Professional">Professional</option>
              <option value="Exciting">Exciting</option>
              <option value="Urgent Offer">Urgent Offer</option>
              <option value="Friendly">Friendly</option>
            </select>
          </div>
        </div>

        <CreativeAddonsPanel
          value={enhancements}
          onChange={setEnhancements}
          defaultWebsiteHint={
            business.websiteUrl
              ? business.websiteUrl.replace(/^https?:\/\//i, '').replace(/\/$/, '')
              : 'e.g. jitcomputer.ct.ws'
          }
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>
              Canvas: <strong className="text-slate-700">{enhancements.aspectRatio}</strong>
              {format === 'Short Promo Video' ? ` · Audio: ${enhancements.musicMood}` : ''}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {format !== 'Text Caption Only' && (
              <button
                type="button"
                onClick={handleRegenerateImageOnly}
                disabled={loadingImage}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                {loadingImage ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ImageIcon className="h-3.5 w-3.5" />
                )}
                New AI Visual Only
              </button>
            )}
            <button
              type="submit"
              disabled={loadingCopy || loadingImage}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 transition-colors"
            >
              {loadingCopy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {loadingCopy ? 'Generating with Gemini...' : 'Generate Copy & Creative'}
            </button>
          </div>
        </div>
      </form>

      {/* AI Copy Variations */}
      {loadingCopy ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-60 rounded-xl border border-slate-200 bg-white p-5 animate-pulse space-y-3"
            >
              <div className="h-4 w-1/3 bg-slate-200 rounded" />
              <div className="h-5 w-4/5 bg-slate-200 rounded" />
              <div className="h-16 w-full bg-slate-100 rounded" />
              <div className="h-8 w-full bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      ) : captions.length > 0 ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-slate-900">
              3 High-Converting AI Caption Variations
            </h3>
            <span className="text-xs text-slate-500">
              Click any variation to bind its headline to the Poster / Video Canvas
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {captions.map((cap, idx) => {
              const isSelected = selectedIdx === idx;
              return (
                <div
                  key={cap.id}
                  onClick={() => setSelectedIdx(idx)}
                  className={`cursor-pointer rounded-xl border bg-white p-5 flex flex-col justify-between transition-all ${
                    isSelected
                      ? 'border-blue-700 ring-2 ring-blue-700/15'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-2">
                      <span className="font-semibold text-blue-700">{cap.angle}</span>
                      <span>Option 0{idx + 1}</span>
                    </div>
                    <h4 className="font-display text-sm font-bold text-slate-900 leading-snug">
                      {cap.headline}
                    </h4>
                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">{cap.body}</p>
                    <ul className="mt-3 space-y-1">
                      {cap.bullets.map((b, bIdx) => (
                        <li key={bIdx} className="text-xs text-slate-700">
                          • {b}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 text-xs font-semibold text-slate-900">{cap.cta}</p>
                    <p className="mt-2 text-[11px] font-mono text-slate-500 break-words">
                      {cap.hashtags
                        .map((h) => (h.startsWith('#') ? h : `#${h}`))
                        .join(' ')}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        handleCopyCaption(cap);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      {copiedId === cap.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedId === cap.id ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.stopPropagation();
                        onSendToSocialTab(formatFullCaption(cap), posterImageUrl);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <Send className="h-3.5 w-3.5" />
                      Auto-Post
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Visual Creative Canvas: Photo Poster OR Short Promo Video */}
      {format === 'Photo Banner' && (
        <BrandOverlayCanvas
          business={business}
          imageUrl={posterImageUrl}
          headline={activeCaption?.headline || topic}
          subtext={activeCaption?.cta || `${business.category} · ${business.address}`}
          enhancements={enhancements}
          onAspectChange={(ratio) =>
            setEnhancements((prev) => ({ ...prev, aspectRatio: ratio }))
          }
          onImageBackdropChange={setPosterImageUrl}
          onExportForSocial={(dataUrl) => {
            const text = activeCaption ? formatFullCaption(activeCaption) : topic;
            onSendToSocialTab(text, dataUrl);
          }}
        />
      )}

      {format === 'Short Promo Video' && (
        <PromoVideoCanvas
          business={business}
          imageUrl={posterImageUrl}
          headline={activeCaption?.headline || topic}
          bullets={
            activeCaption?.bullets ?? [
              '100% Practical Hands-On Training',
              'Experienced Faculty & Certification',
              'Morning & Evening Batches Available',
            ]
          }
          cta={activeCaption?.cta || `Call / WhatsApp ${business.whatsappNumber} Now!`}
          aspect={enhancements.aspectRatio}
          enhancements={enhancements}
        />
      )}
    </div>
  );
}
