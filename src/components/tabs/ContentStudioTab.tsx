import { useState, type FormEvent } from 'react';
import {
  Check,
  Clapperboard,
  Clock,
  Copy,
  Film,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Send,
  Sparkles,
  Type as TypeIcon,
  Wand2,
} from 'lucide-react';
import type {
  BusinessProfile,
  CaptionVariation,
  CommercialSceneSlide,
  ContentLanguage,
  ContentTone,
  CreativeEnhancements,
  GeneratedAsset,
  MediaFormat,
  RealisticAdCastTheme,
  VideoVisualStyle,
} from '../../types';
import { apiService } from '../../services/apiService';
import {
  AD_CAST_THEME_OPTIONS,
  VIDEO_STYLE_OPTIONS,
} from '../../services/commercialScenes';
import { generateDynamicPromptBackdrop } from '../../services/dynamicBackdropGenerator';
import { buildFourIllustratedCommercialScenes } from '../../services/illustratedSceneGenerator';
import { storageService } from '../../services/storageService';
import { BrandOverlayCanvas } from '../BrandOverlayCanvas';
import { PromoVideoCanvas } from '../PromoVideoCanvas';
import {
  CreativeAddonsPanel,
  DEFAULT_CREATIVE_ENHANCEMENTS,
} from '../CreativeAddonsPanel';

const PROMPT_EXAMPLE_CHIPS: ReadonlyArray<{ label: string; prompt: string }> = [
  {
    label: 'Indian Computer Lab & Students',
    prompt:
      'Realistic sunlit Indian computer training institute classroom with smiling teacher guiding students on modern desktop PCs, natural daylight photography',
  },
  {
    label: 'Home Desk + Cute Puppy Reaction',
    prompt:
      'Young Indian student looking excitedly at smartphone next to an adorable curious Golden Retriever puppy on a bright cozy sofa, natural DSLR bokeh',
  },
  {
    label: 'Stock Market Desk & Chai',
    prompt:
      'Close-up photorealistic Indian workspace desk with modern laptop displaying clean green stock charts, notebook, smartphone, and warm chai cup',
  },
  {
    label: 'Festive Red & Gold Banner',
    prompt:
      'Vibrant festive crimson and gold Durga Puja celebration mood with warm glowing diyas, sparkles, and celebratory ribbons',
  },
  {
    label: 'বাংলা কম্পিউটার ক্লাস',
    prompt:
      'আধুনিক কম্পিউটার ট্রেনিং ল্যাব এবং উজ্জ্বল নীল আলোয় ছাত্রছাত্রীদের প্র্যাকটিক্যাল ক্লাস, প্রফেশনাল পরিবেশ',
  },
  {
    label: 'বাংলা ধামাকা অফার',
    prompt:
      'উৎসবমুখর সোনালী ও লাল ব্যাকগ্রাউন্ডে বিশেষ অ্যাডমিশন অফার ও আলোকসজ্জা, আকর্ষণীয় ব্যানার স্টাইল',
  },
];

const VIDEO_DURATION_PRESETS: ReadonlyArray<{
  seconds: number;
  label: string;
  tag: string;
}> = [
  { seconds: 5, label: '5s', tag: 'Quick Bumper' },
  { seconds: 10, label: '10s', tag: 'Story/Status' },
  { seconds: 15, label: '15s', tag: 'Reels/Shorts' },
  { seconds: 30, label: '30s', tag: 'Standard Ad' },
  { seconds: 60, label: '60s', tag: 'Full Promo' },
];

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
  const [customPrompt, setCustomPrompt] = useState<string>(() => {
    const existing = storageService.getAssets(business.id);
    return existing[0]?.customPrompt ?? '';
  });
  const [adCastTheme, setAdCastTheme] = useState<RealisticAdCastTheme>(() => {
    const existing = storageService.getAssets(business.id);
    return existing[0]?.adCastTheme ?? 'all-in-one';
  });
  const [language, setLanguage] = useState<ContentLanguage>('Bilingual');
  const [tone, setTone] = useState<ContentTone>('Exciting');
  const [format, setFormat] = useState<MediaFormat>('Photo Banner');
  const [videoDurationSeconds, setVideoDurationSeconds] = useState<number>(() => {
    const existing = storageService.getAssets(business.id);
    return existing[0]?.videoDurationSeconds ?? 15;
  });
  const [videoStyle, setVideoStyle] = useState<VideoVisualStyle>(() => {
    const existing = storageService.getAssets(business.id);
    return existing[0]?.videoStyle ?? 'cinematic-full-frame';
  });
  const [enhancements, setEnhancements] = useState<CreativeEnhancements>(() => ({
    ...DEFAULT_CREATIVE_ENHANCEMENTS,
    websiteHandle: business.websiteUrl
      ? business.websiteUrl.replace(/^https?:\/\//i, '').replace(/\/$/, '')
      : '',
    videoDurationSeconds: 15,
    videoStyle: 'cinematic-full-frame',
  }));

  const [generationSeed, setGenerationSeed] = useState<number>(() => Date.now());
  const [loadingCopy, setLoadingCopy] = useState(false);
  const [loadingImage, setLoadingImage] = useState(false);

  const [captions, setCaptions] = useState<CaptionVariation[]>(() => {
    const existing = storageService.getAssets(business.id);
    return existing[0]?.captions ?? [];
  });
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [posterImageUrl, setPosterImageUrl] = useState<string>(() => {
    const saved = storageService.getAssets(business.id)[0]?.imageUrl;
    if (saved && saved !== '/src/assets/images/jit_institute_banner_1796108703370.jpg') {
      return saved;
    }
    return generateDynamicPromptBackdrop({
      topic: 'ADCA & Tally Prime New Batch Admissions Open with Free Demo Class',
      category: business.category,
      tone: 'Exciting',
      brandColor: business.brandColor,
      aspectRatio: DEFAULT_CREATIVE_ENHANCEMENTS.aspectRatio,
      seed: Date.now() + 101,
    });
  });

  const [videoScenes, setVideoScenes] = useState<CommercialSceneSlide[]>(() => {
    const existing = storageService.getAssets(business.id)[0];
    const savedScenes = existing?.sceneImages;
    if (Array.isArray(savedScenes) && savedScenes.length >= 4) {
      const uniqueUrls = new Set(savedScenes.map((s) => s.imageUrl).filter(Boolean));
      if (uniqueUrls.size >= 4) {
        return savedScenes;
      }
    }
    return buildFourIllustratedCommercialScenes({
      topic: 'ADCA & Tally Prime New Batch Admissions Open with Free Demo Class',
      businessName: business.name,
      category: business.category,
      brandColor: business.brandColor,
      adCastTheme: existing?.adCastTheme ?? 'all-in-one',
      aspectRatio: DEFAULT_CREATIVE_ENHANCEMENTS.aspectRatio,
      variationSeed: 101,
    });
  });

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeCaption = captions[selectedIdx];
  const selectedCastInfo =
    AD_CAST_THEME_OPTIONS.find((opt) => opt.id === adCastTheme) ||
    AD_CAST_THEME_OPTIONS[0];

  function updateVideoDuration(nextSec: number) {
    const clamped = Math.min(60, Math.max(3, Math.round(nextSec || 15)));
    setVideoDurationSeconds(clamped);
    setEnhancements((prev) => ({ ...prev, videoDurationSeconds: clamped }));
  }

  function handleVideoStyleChange(nextStyle: VideoVisualStyle) {
    setVideoStyle(nextStyle);
    setEnhancements((prev) => ({ ...prev, videoStyle: nextStyle }));
  }

  function handleCastThemeChange(nextTheme: RealisticAdCastTheme) {
    const nextSeed = Date.now();
    setAdCastTheme(nextTheme);
    setGenerationSeed(nextSeed);
    setVideoScenes(
      buildFourIllustratedCommercialScenes({
        topic: topic.trim() || business.name,
        customPrompt: customPrompt.trim(),
        businessName: business.name,
        category: business.category,
        brandColor: business.brandColor,
        adCastTheme: nextTheme,
        aspectRatio: enhancements.aspectRatio,
        variationSeed: nextSeed,
      })
    );
  }

  function formatFullCaption(c: CaptionVariation): string {
    const bulletLines = c.bullets.map((b) => `• ${b}`).join('\n');
    const tags = c.hashtags
      .map((h) => (h.startsWith('#') ? h : `#${h.replace(/\s+/g, '')}`))
      .join(' ');
    return `${c.headline}\n\n${c.body}\n\n${bulletLines}\n\n${c.cta}\n\n${tags}`;
  }

  function mergeCaptionsIntoScenes(
    baseScenes: CommercialSceneSlide[],
    cap?: CaptionVariation
  ): CommercialSceneSlide[] {
    if (!cap) return baseScenes;
    const bodySentence = cap.body.split(/[.!?।]/)[0]?.trim();
    return baseScenes.map((scene, idx) => {
      if (idx === 0 && cap.headline) {
        return { ...scene, lowerThirdCaption: cap.headline };
      }
      if (idx === 1 && bodySentence) {
        return { ...scene, lowerThirdCaption: bodySentence.slice(0, 88) };
      }
      if (idx === 2 && cap.bullets[0]) {
        return { ...scene, lowerThirdCaption: cap.bullets[0] };
      }
      if (idx === 3 && cap.cta) {
        return { ...scene, lowerThirdCaption: cap.cta };
      }
      return scene;
    });
  }

  async function handleGenerateAll(e: FormEvent) {
    e.preventDefault();
    if (!topic.trim()) {
      onNotify('error', 'Topic required', 'Enter a product, course, or offer topic first.');
      return;
    }

    const freshSeed = Date.now() + Math.floor(Math.random() * 100000);
    setGenerationSeed(freshSeed);
    setLoadingCopy(true);
    if (format !== 'Text Caption Only') {
      setLoadingImage(true);
    }

    const trimmedTopic = topic.trim();
    const trimmedPrompt = customPrompt.trim();
    const castContextPrompt =
      adCastTheme !== 'custom-prompt-only' && !trimmedPrompt
        ? `${selectedCastInfo.shortLabel} photorealistic Indian commercial scene`
        : trimmedPrompt;

    try {
      const copyPromise = apiService.generateCaptions({
        topic: trimmedTopic,
        customPrompt: castContextPrompt || undefined,
        variationSeed: freshSeed,
        language,
        tone,
        business,
      });

      const scenesPromise =
        format === 'Short Promo Video'
          ? apiService.generateVideoScenes({
              topic: trimmedTopic,
              customPrompt: trimmedPrompt || undefined,
              variationSeed: freshSeed,
              businessName: business.name,
              category: business.category,
              tone,
              brandColor: business.brandColor,
              adCastTheme,
              aspectRatio: enhancements.aspectRatio,
            })
          : Promise.resolve(null);

      const imagePromise =
        format === 'Photo Banner'
          ? apiService
              .generatePosterImage({
                topic: trimmedTopic,
                customPrompt: castContextPrompt || undefined,
                variationSeed: freshSeed,
                businessName: business.name,
                category: business.category,
                tone,
                aspectRatio: enhancements.aspectRatio,
              })
              .catch((err) => {
                const dynamicUrl = generateDynamicPromptBackdrop({
                  topic: trimmedTopic,
                  customPrompt: trimmedPrompt,
                  category: business.category,
                  tone,
                  brandColor: business.brandColor,
                  aspectRatio: enhancements.aspectRatio,
                  seed: freshSeed,
                });
                onNotify(
                  'info',
                  'Generated custom studio artwork',
                  err instanceof Error
                    ? `Gemini image fallback active (${err.message}). Rendered unique prompt-matched canvas artwork.`
                    : 'Rendered unique prompt-matched canvas artwork.'
                );
                return dynamicUrl;
              })
          : Promise.resolve(undefined);

      const [generatedCaptions, generatedImg, generatedScenesResult] = await Promise.all([
        copyPromise,
        imagePromise,
        scenesPromise,
      ]);

      setCaptions(generatedCaptions);
      setSelectedIdx(0);

      let finalScenes = videoScenes;
      let finalPoster = generatedImg || posterImageUrl;

      if (generatedScenesResult && generatedScenesResult.scenes.length > 0) {
        finalScenes = mergeCaptionsIntoScenes(
          generatedScenesResult.scenes,
          generatedCaptions[0]
        );
        setVideoScenes(finalScenes);
        finalPoster = finalScenes[0]?.imageUrl || finalPoster;
        setPosterImageUrl(finalPoster);

        if (generatedScenesResult.aiGeneratedCount > 0) {
          onNotify(
            'success',
            `Generated ${generatedScenesResult.aiGeneratedCount} live photorealistic ad scenes`,
            `Commercial 4-scene reel ready for ${videoDurationSeconds}s playback & export.`
          );
        } else {
          onNotify(
            'info',
            'Loaded photorealistic studio ad cast',
            generatedScenesResult.warning
              ? `Gemini image quota busy (${generatedScenesResult.warning}). Loaded built-in 4-scene realistic photography cast.`
              : 'Loaded built-in 4-scene realistic commercial photography cast.'
          );
        }
      } else {
        if (generatedImg) {
          setPosterImageUrl(generatedImg);
        }
        onNotify(
          'success',
          'Unique campaign creative generated',
          `Created fresh copy & layout variation for ${business.name}.`
        );
      }

      const asset: GeneratedAsset = {
        id: `asset_${Date.now()}`,
        businessId: business.id,
        topic: trimmedTopic,
        customPrompt: trimmedPrompt || undefined,
        adCastTheme,
        language,
        tone,
        format,
        videoDurationSeconds:
          format === 'Short Promo Video' ? videoDurationSeconds : undefined,
        videoStyle: format === 'Short Promo Video' ? videoStyle : undefined,
        captions: generatedCaptions,
        imageUrl: finalPoster,
        sceneImages: format === 'Short Promo Video' ? finalScenes : undefined,
        createdAt: new Date().toISOString(),
      };
      storageService.saveAsset(asset);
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

  async function handleRegenerateVisualsOnly() {
    if (!topic.trim()) return;
    const freshSeed = Date.now() + Math.floor(Math.random() * 100000);
    setGenerationSeed(freshSeed);
    setLoadingImage(true);
    const trimmedTopic = topic.trim();
    const trimmedPrompt = customPrompt.trim();

    if (format === 'Short Promo Video') {
      try {
        const res = await apiService.generateVideoScenes({
          topic: trimmedTopic,
          customPrompt: trimmedPrompt || undefined,
          variationSeed: freshSeed,
          businessName: business.name,
          category: business.category,
          tone,
          brandColor: business.brandColor,
          adCastTheme,
          aspectRatio: enhancements.aspectRatio,
        });
        const merged = mergeCaptionsIntoScenes(res.scenes, activeCaption);
        setVideoScenes(merged);
        if (merged[0]?.imageUrl) {
          setPosterImageUrl(merged[0].imageUrl);
        }
        if (res.aiGeneratedCount > 0) {
          onNotify(
            'success',
            `Regenerated ${res.aiGeneratedCount} realistic ad scenes`,
            'Updated all 4 scenes in your video storyboard.'
          );
        } else {
          onNotify(
            'info',
            'Applied studio commercial scenes',
            res.warning || 'Loaded built-in photorealistic commercial cast.'
          );
        }
      } finally {
        setLoadingImage(false);
      }
      return;
    }

    try {
      const img = await apiService.generatePosterImage({
        topic: trimmedTopic,
        customPrompt: trimmedPrompt || undefined,
        variationSeed: freshSeed,
        businessName: business.name,
        category: business.category,
        tone,
        aspectRatio: enhancements.aspectRatio,
      });
      setPosterImageUrl(img);
      onNotify('success', 'New unique AI visual generated', 'Applied to your brand canvas.');
    } catch (err) {
      const dynamicUrl = generateDynamicPromptBackdrop({
        topic: trimmedTopic,
        customPrompt: trimmedPrompt,
        category: business.category,
        tone,
        brandColor: business.brandColor,
        aspectRatio: enhancements.aspectRatio,
        seed: freshSeed,
      });
      setPosterImageUrl(dynamicUrl);
      onNotify(
        'info',
        'Rendered fresh prompt backdrop',
        err instanceof Error
          ? `Gemini image unavailable (${err.message}). Generated a unique prompt-matched visual.`
          : 'Generated a unique prompt-matched visual.'
      );
    } finally {
      setLoadingImage(false);
    }
  }

  function handleSelectCaption(idx: number) {
    setSelectedIdx(idx);
    const chosen = captions[idx];
    if (chosen) {
      setVideoScenes((prev) => mergeCaptionsIntoScenes(prev, chosen));
    }
  }

  function handleUpdateSceneCaption(sceneIdx: number, nextCaption: string) {
    setVideoScenes((prev) =>
      prev.map((sc, i) => (i === sceneIdx ? { ...sc, lowerThirdCaption: nextCaption } : sc))
    );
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
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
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

        {/* Realistic Ad Cast & Scene Theme Selector */}
        <div className="border-t border-slate-100 pt-4 space-y-2.5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
            <div className="lg:col-span-6">
              <label
                htmlFor="realistic-ad-cast-select"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 mb-1.5"
              >
                <Clapperboard className="h-3.5 w-3.5 text-blue-700" />
                Realistic Ad Cast & Scene Theme
              </label>
              <select
                id="realistic-ad-cast-select"
                value={adCastTheme}
                onChange={(e) => handleCastThemeChange(e.target.value as RealisticAdCastTheme)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {AD_CAST_THEME_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="lg:col-span-6">
              <p className="text-xs text-slate-600 leading-relaxed pb-1">
                {selectedCastInfo.description}
              </p>
            </div>
          </div>
        </div>

        {/* Dedicated Custom Visual & Video Prompt Input */}
        <div className="border-t border-slate-100 pt-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <Wand2 className="h-3.5 w-3.5 text-blue-700" />
              Custom Visual & Video Prompt (Scene, Mood, Subject, Colors — English or বাংলা)
            </label>
            {customPrompt && (
              <button
                type="button"
                onClick={() => setCustomPrompt('')}
                className="text-[11px] font-semibold text-slate-500 hover:text-slate-800"
              >
                Clear Prompt
              </button>
            )}
          </div>
          <textarea
            rows={2}
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
            placeholder="Describe the exact scene, subject, mood, color palette, and visual style you want (e.g., Futuristic neon blue computer lab with coding students, or উৎসবমুখর লাল-সোনালী দুর্গাপূজার ব্যানার)..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-500 mr-1">
              Quick Prompt Ideas:
            </span>
            {PROMPT_EXAMPLE_CHIPS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                onClick={() => setCustomPrompt(chip.prompt)}
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-800 transition-colors"
              >
                + {chip.label}
              </button>
            ))}
          </div>
        </div>

        {/* Video Duration / Time Slot Selector (Shown when Short Promo Video is selected) */}
        {format === 'Short Promo Video' && (
          <div className="border-t border-slate-100 pt-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-blue-700" />
                <span className="text-xs font-bold text-slate-900">
                  Video Duration / Time Slot
                </span>
              </div>
              <span className="text-[11px] font-medium text-slate-500">
                4 commercial scenes, dissolve transitions, timeline & exported .webm length match your exact seconds
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {VIDEO_DURATION_PRESETS.map((preset) => {
                const active = videoDurationSeconds === preset.seconds;
                return (
                  <button
                    key={preset.seconds}
                    type="button"
                    onClick={() => updateVideoDuration(preset.seconds)}
                    className={`rounded-lg border px-3 py-1.5 text-left transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-blue-700 bg-blue-700 text-white shadow-sm'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="text-xs font-bold tabular-nums">{preset.label}</span>
                    <span
                      className={`ml-1.5 text-[11px] ${
                        active ? 'text-blue-100' : 'text-slate-500'
                      }`}
                    >
                      ({preset.tag})
                    </span>
                  </button>
                );
              })}

              <div className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1">
                <label
                  htmlFor="custom-video-seconds"
                  className="text-[11px] font-semibold text-slate-600"
                >
                  Custom Seconds (3–60s):
                </label>
                <input
                  id="custom-video-seconds"
                  type="number"
                  min={3}
                  max={60}
                  value={videoDurationSeconds}
                  onChange={(e) => {
                    const parsed = Number(e.target.value);
                    if (!Number.isNaN(parsed)) {
                      setVideoDurationSeconds(parsed);
                      setEnhancements((prev) => ({
                        ...prev,
                        videoDurationSeconds: parsed,
                      }));
                    }
                  }}
                  onBlur={() => updateVideoDuration(videoDurationSeconds)}
                  className="w-14 rounded border border-slate-200 px-1.5 py-0.5 text-xs font-mono font-bold tabular-nums text-slate-900 text-center focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            {/* Video Visual Style Selector */}
            <div className="pt-2 space-y-2">
              <div className="text-xs font-bold text-slate-900">
                Video Canvas Style (Visible Layout Variation)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {VIDEO_STYLE_OPTIONS.map((opt) => {
                  const active = videoStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleVideoStyleChange(opt.id)}
                      className={`rounded-lg border p-2.5 text-left transition-colors ${
                        active
                          ? 'border-blue-700 bg-blue-50 text-blue-950 ring-1 ring-blue-700/20'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-bold leading-snug">{opt.label}</div>
                      <div className="mt-1 text-[11px] text-slate-500 leading-snug">
                        {opt.description}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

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
              {format === 'Short Promo Video'
                ? ` · Duration: ${Math.min(60, Math.max(3, Math.round(videoDurationSeconds || 15)))}s · Cast: ${selectedCastInfo.shortLabel} · Audio: ${enhancements.musicMood}`
                : ''}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {format !== 'Text Caption Only' && (
              <button
                type="button"
                onClick={handleRegenerateVisualsOnly}
                disabled={loadingImage}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {loadingImage ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ImageIcon className="h-3.5 w-3.5" />
                )}
                {format === 'Short Promo Video' ? 'Regenerate 4 Ad Scenes' : 'New AI Visual Only'}
              </button>
            )}
            <button
              type="submit"
              disabled={loadingCopy || loadingImage}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {loadingCopy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {loadingCopy
                ? format === 'Short Promo Video'
                  ? 'Creating 4 Realistic Scenes...'
                  : 'Generating with Gemini...'
                : 'Generate Copy & Creative'}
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
              Click any variation to bind its headline & captions to the Poster / Video Canvas
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {captions.map((cap, idx) => {
              const isSelected = selectedIdx === idx;
              return (
                <div
                  key={cap.id}
                  onClick={() => handleSelectCaption(idx)}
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

      {/* Visual Creative Canvas: Photo Poster OR 4-Scene Commercial Short Promo Video */}
      {format === 'Photo Banner' && (
        <BrandOverlayCanvas
          business={business}
          imageUrl={posterImageUrl}
          headline={activeCaption?.headline || topic}
          subtext={activeCaption?.cta || `${business.category} · ${business.address}`}
          customPrompt={customPrompt}
          generationSeed={generationSeed}
          enhancements={enhancements}
          onAspectChange={(ratio) =>
            setEnhancements((prev) => ({ ...prev, aspectRatio: ratio }))
          }
          onImageBackdropChange={setPosterImageUrl}
          onCustomPromptChange={setCustomPrompt}
          onOfferBadgeChange={(badge) =>
            setEnhancements((prev) => ({ ...prev, offerBadge: badge }))
          }
          onNotify={onNotify}
          onExportForSocial={(dataUrl) => {
            const text = activeCaption ? formatFullCaption(activeCaption) : topic;
            onSendToSocialTab(text, dataUrl);
          }}
        />
      )}

      {format === 'Short Promo Video' && (
        <div className="space-y-5">
          {/* 4-Scene Photorealistic Commercial Storyboard Strip */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900">
                  4-Scene Realistic Commercial Storyboard ({selectedCastInfo.shortLabel})
                </h3>
                <p className="text-xs text-slate-500">
                  Edit any scene’s lower-third commercial subtitle or regenerate all 4 photorealistic scenes
                </p>
              </div>
              <button
                type="button"
                onClick={handleRegenerateVisualsOnly}
                disabled={loadingImage}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 self-start sm:self-auto whitespace-nowrap shrink-0"
              >
                {loadingImage ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                Regenerate 4 Ad Scenes
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {videoScenes.slice(0, 4).map((scene, sIdx) => (
                <div
                  key={`${scene.sceneNumber}_${sIdx}`}
                  className="rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 space-y-2"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden rounded-md bg-slate-900">
                    {loadingImage ? (
                      <div className="w-full h-full animate-pulse bg-slate-200 flex items-center justify-center">
                        <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
                      </div>
                    ) : (
                      <img
                        src={scene.imageUrl}
                        alt={scene.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                      <span className="font-semibold text-slate-800 truncate">
                        {scene.title}
                      </span>
                      <span className="shrink-0">
                        {scene.sourceType === 'ai' ? 'Live AI' : 'Studio'}
                      </span>
                    </div>
                    <input
                      type="text"
                      value={scene.lowerThirdCaption}
                      onChange={(e) => handleUpdateSceneCaption(sIdx, e.target.value)}
                      placeholder="Lower-third commercial caption..."
                      className="w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <PromoVideoCanvas
            business={business}
            imageUrl={posterImageUrl}
            scenes={videoScenes}
            adCastTheme={adCastTheme}
            videoStyle={videoStyle}
            onVideoStyleChange={handleVideoStyleChange}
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
            durationSeconds={videoDurationSeconds}
            customPrompt={customPrompt}
            storyBody={activeCaption?.body}
            generationSeed={generationSeed}
          />
        </div>
      )}
    </div>
  );
}
