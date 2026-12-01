import { useState, type ChangeEvent } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Globe,
  ImagePlus,
  LayoutTemplate,
  ListChecks,
  Music,
  Sparkles,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CreativeEnhancements,
  CreativeFormatRatio,
  VideoMusicMood,
} from '../types';

export const DEFAULT_CREATIVE_ENHANCEMENTS: CreativeEnhancements = {
  offerBadge: '',
  featureImageUrl: '',
  highlights: ['', '', ''],
  ctaLabel: '',
  websiteHandle: '',
  aspectRatio: '1:1',
  musicMood: 'Upbeat Corporate',
};

const QUICK_OFFER_BADGES = [
  '50% OFF',
  'FREE DEMO',
  'LIMITED SEATS',
  'NEW BATCH',
  'FESTIVE OFFER',
] as const;

const CTA_PRESETS = [
  'Enroll Now',
  'Book Free Demo',
  'WhatsApp Us',
  'Visit Store',
  'Claim Offer',
] as const;

const MUSIC_MOODS: VideoMusicMood[] = [
  'Upbeat Corporate',
  'Festive Celebration',
  'Modern Tech',
  'Mute',
];

interface CreativeAddonsPanelProps {
  value: CreativeEnhancements;
  onChange: (next: CreativeEnhancements) => void;
  defaultWebsiteHint?: string;
}

export function CreativeAddonsPanel({
  value,
  onChange,
  defaultWebsiteHint,
}: CreativeAddonsPanelProps) {
  const [expanded, setExpanded] = useState(false);

  const activeExtrasCount = [
    Boolean(value.offerBadge.trim()),
    Boolean(value.featureImageUrl),
    value.highlights.some((h) => h.trim().length > 0),
    Boolean(value.ctaLabel.trim()),
    Boolean(value.websiteHandle.trim()),
    value.aspectRatio !== '1:1' || value.musicMood !== 'Upbeat Corporate',
  ].filter(Boolean).length;

  function updateField<K extends keyof CreativeEnhancements>(
    key: K,
    fieldValue: CreativeEnhancements[K]
  ) {
    onChange({ ...value, [key]: fieldValue });
  }

  function updateHighlight(index: 0 | 1 | 2, text: string) {
    const next: [string, string, string] = [...value.highlights] as [string, string, string];
    next[index] = text;
    updateField('highlights', next);
  }

  function handleFeaturePhotoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const img = new Image();
      img.onload = () => {
        const maxSide = 900;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          updateField('featureImageUrl', canvas.toDataURL('image/jpeg', 0.88));
        } else {
          updateField('featureImageUrl', dataUrl);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  function handleClearAll() {
    onChange({ ...DEFAULT_CREATIVE_ENHANCEMENTS });
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-100/70 transition-colors"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-7 w-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 truncate">
              Optional Creative Add-Ons (Make It More Attractive)
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              Offer stamp, showcase photo, 3 highlights, custom CTA, website, 1:1 / 9:16 ratio & video audio
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {activeExtrasCount > 0 && (
            <span className="rounded-md bg-blue-700 px-2 py-0.5 text-[11px] font-semibold text-white tabular-nums">
              {activeExtrasCount} active
            </span>
          )}
          {expanded ? (
            <ChevronUp className="h-4 w-4 text-slate-500" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-500" />
          )}
        </div>
      </button>

      {expanded && (
        <div className="px-4 pb-4 pt-3 border-t border-slate-200 bg-white space-y-5">
          {/* 1. Offer / Discount Stamp Badge */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Tag className="h-3.5 w-3.5 text-blue-700" />
                1. Offer / Discount Stamp Badge (Optional)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={22}
                  value={value.offerBadge}
                  onChange={(e) => updateField('offerBadge', e.target.value)}
                  placeholder="e.g. 50% OFF, FREE DEMO, NEW BATCH"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
                {value.offerBadge && (
                  <button
                    type="button"
                    onClick={() => updateField('offerBadge', '')}
                    className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"
                    title="Clear badge"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_OFFER_BADGES.map((badge) => (
                  <button
                    key={badge}
                    type="button"
                    onClick={() =>
                      updateField('offerBadge', value.offerBadge === badge ? '' : badge)
                    }
                    className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                      value.offerBadge === badge
                        ? 'border-amber-500 bg-amber-50 text-amber-800'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {badge}
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Feature / Product Photo Upload */}
            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <ImagePlus className="h-3.5 w-3.5 text-blue-700" />
                2. Feature / Product Photo Upload (Optional)
              </label>
              <div className="flex items-center gap-3">
                <label className="flex-1 cursor-pointer rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:border-blue-600 hover:bg-blue-50/40 transition-colors flex items-center justify-center gap-2">
                  <ImagePlus className="h-4 w-4 text-slate-500" />
                  <span>
                    {value.featureImageUrl
                      ? 'Replace Showcase Photo'
                      : 'Upload Classroom / Product Photo'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFeaturePhotoUpload}
                    className="hidden"
                  />
                </label>
                {value.featureImageUrl && (
                  <div className="relative h-11 w-14 rounded-lg overflow-hidden border border-slate-200 shrink-0">
                    <img
                      src={value.featureImageUrl}
                      alt="Feature upload preview"
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => updateField('featureImageUrl', '')}
                      className="absolute top-0.5 right-0.5 rounded bg-slate-900/75 p-0.5 text-white hover:bg-red-600"
                      title="Remove showcase photo"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                Shown in an angled studio frame on posters & Ken Burns zoom in videos.
              </p>
            </div>
          </div>

          {/* 3. 3 Quick Key Highlights */}
          <div className="space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <ListChecks className="h-3.5 w-3.5 text-blue-700" />
              3. Quick Key Highlights / Bullet Points (Optional — up to 3)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {([0, 1, 2] as const).map((idx) => (
                <input
                  key={idx}
                  type="text"
                  maxLength={46}
                  value={value.highlights[idx]}
                  onChange={(e) => updateHighlight(idx, e.target.value)}
                  placeholder={
                    idx === 0
                      ? 'e.g. 100% Practical Training'
                      : idx === 1
                      ? 'e.g. ISO Certified'
                      : 'e.g. Job Assistance'
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              ))}
            </div>
          </div>

          {/* 4. Custom CTA Label + 5. Website / Social Handle */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                4. Custom Call-To-Action (CTA) Label (Optional)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={
                    CTA_PRESETS.includes(value.ctaLabel as (typeof CTA_PRESETS)[number])
                      ? value.ctaLabel
                      : ''
                  }
                  onChange={(e) => updateField('ctaLabel', e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  <option value="">Choose preset CTA...</option>
                  {CTA_PRESETS.map((preset) => (
                    <option key={preset} value={preset}>
                      {preset}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  maxLength={28}
                  value={value.ctaLabel}
                  onChange={(e) => updateField('ctaLabel', e.target.value)}
                  placeholder="Or type custom CTA..."
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Globe className="h-3.5 w-3.5 text-blue-700" />
                5. Website / Social Handle (Optional)
              </label>
              <div className="relative">
                <Globe className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  maxLength={50}
                  value={value.websiteHandle}
                  onChange={(e) => updateField('websiteHandle', e.target.value)}
                  placeholder={defaultWebsiteHint || 'e.g. jitcomputer.ct.ws or @jitbarasat'}
                  className="w-full rounded-lg border border-slate-300 pl-8 pr-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* 6. Format Ratio & Video Music Mood */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 border-t border-slate-100">
            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <LayoutTemplate className="h-3.5 w-3.5 text-blue-700" />
                6a. Format Ratio (Poster & Video Canvas)
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['1:1', 'Square Post (1:1)', '1080×1080'],
                    ['9:16', 'Story / Reel (9:16)', '1080×1920'],
                  ] as const
                ).map(([ratio, label, dim]) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => updateField('aspectRatio', ratio as CreativeFormatRatio)}
                    className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                      value.aspectRatio === ratio
                        ? 'border-blue-700 bg-blue-50 text-blue-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <p className="text-xs font-semibold">{label}</p>
                    <p className="text-[10px] font-mono text-slate-500">{dim}</p>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Music className="h-3.5 w-3.5 text-blue-700" />
                6b. Video Background Synth Audio Mood
              </label>
              <div className="grid grid-cols-2 gap-2">
                {MUSIC_MOODS.map((mood) => (
                  <button
                    key={mood}
                    type="button"
                    onClick={() => updateField('musicMood', mood)}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold text-left transition-colors ${
                      value.musicMood === mood
                        ? 'border-blue-700 bg-blue-50 text-blue-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {mood}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {activeExtrasCount > 0 && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Reset Optional Add-Ons
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
