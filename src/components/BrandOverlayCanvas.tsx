import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  Dices,
  Download,
  Eraser,
  Loader2,
  Palette,
  Send,
  Shuffle,
  Sliders,
  Sparkles,
  Tag,
  Upload,
  UserCheck,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AgencyTemplateId,
  AgencyThemeId,
  BadgePlacement,
  BusinessProfile,
  CreativeEnhancements,
  CreativeFormatRatio,
  TypographyPairing,
} from '../types';
import {
  AGENCY_TEMPLATE_OPTIONS,
  AGENCY_THEME_PRESETS,
  renderAgencyPosterTemplate,
} from '../services/agencyPosterRenderer';
import { apiService } from '../services/apiService';
import {
  derivePromptTheme,
  generateDynamicPromptBackdrop,
} from '../services/dynamicBackdropGenerator';
import { PRESET_BACKDROPS } from '../services/festivalData';
import { JIT_DEFAULT_LOGO_URL } from '../services/storageService';
import { processSubjectCutout } from '../utils/cutoutProcessor';

export type OverlayLayout =
  | AgencyTemplateId
  | 'bottom-bar'
  | 'top-bottom'
  | 'floating-card'
  | 'corner-badge'
  | 'split-showcase'
  | 'diagonal-modern'
  | 'cinematic-spotlight'
  | 'glassmorphism-card'
  | 'bold-magazine'
  | 'neon-tech';

export const OVERLAY_LAYOUT_OPTIONS: ReadonlyArray<{ id: OverlayLayout; label: string }> = [
  ...AGENCY_TEMPLATE_OPTIONS.map((t) => ({ id: t.id, label: `${t.code}: ${t.label}` })),
  { id: 'bottom-bar', label: 'Bottom Bar' },
  { id: 'top-bottom', label: 'Top & Bottom' },
  { id: 'floating-card', label: 'Floating Card' },
  { id: 'corner-badge', label: 'Corner Logo' },
  { id: 'split-showcase', label: 'Split Showcase' },
  { id: 'diagonal-modern', label: 'Diagonal Modern' },
  { id: 'cinematic-spotlight', label: 'Cinematic Spotlight' },
  { id: 'glassmorphism-card', label: 'Glassmorphism Card' },
  { id: 'bold-magazine', label: 'Bold Magazine' },
  { id: 'neon-tech', label: 'Neon Tech' },
];

const CLASSIC_OVERLAY_OPTIONS = OVERLAY_LAYOUT_OPTIONS.filter(
  (o) => !o.id.startsWith('agency-')
);

const AGENCY_OFFER_PRESETS = [
  'ADMISSIONS OPEN',
  '50% OFF',
  'FREE DEMO CLASS',
  'ENROLL NOW',
] as const;

const PRESENTER_ROLES = [
  {
    id: 'student',
    label: 'Student Pointing',
    prompt:
      'Isolated studio portrait photograph of a smiling young Indian college student wearing smart casual attire pointing hand sideways toward the left, clean solid pure white studio background, sharp commercial key lighting',
  },
  {
    id: 'teacher',
    label: 'Teacher / Mentor',
    prompt:
      'Isolated studio portrait photograph of a confident friendly Indian teacher holding a tablet and gesturing toward the left, clean solid pure white studio background, crisp studio lighting',
  },
  {
    id: 'shopper',
    label: 'Happy Shopper',
    prompt:
      'Isolated studio portrait photograph of an excited Indian shopper holding colorful shopping bags smiling brightly, clean solid pure white studio background, crisp commercial studio photography',
  },
  {
    id: 'executive',
    label: 'Tech Executive',
    prompt:
      'Isolated studio portrait photograph of a modern Indian tech professional holding a sleek laptop smiling warmly, clean solid pure white studio background, studio rim light',
  },
] as const;

const TYPOGRAPHY_OPTIONS: ReadonlyArray<{
  id: TypographyPairing;
  label: string;
  headlineFont: string;
  bodyFont: string;
}> = [
  {
    id: 'modern-jakarta',
    label: 'Modern Sans',
    headlineFont: '"Plus Jakarta Sans", sans-serif',
    bodyFont: '"DM Sans", sans-serif',
  },
  {
    id: 'editorial-serif',
    label: 'Editorial Serif',
    headlineFont: 'Georgia, "Times New Roman", serif',
    bodyFont: '"DM Sans", sans-serif',
  },
  {
    id: 'tech-mono',
    label: 'Tech Studio',
    headlineFont: '"Plus Jakarta Sans", sans-serif',
    bodyFont: '"JetBrains Mono", monospace',
  },
  {
    id: 'bold-condensed',
    label: 'Bold Poster',
    headlineFont: '"Plus Jakarta Sans", Impact, sans-serif',
    bodyFont: '"DM Sans", sans-serif',
  },
];

const BADGE_PLACEMENTS: ReadonlyArray<{ id: BadgePlacement; label: string }> = [
  { id: 'top-right', label: 'Top Right' },
  { id: 'top-left', label: 'Top Left' },
  { id: 'bottom-right', label: 'Bottom Right' },
  { id: 'top-center', label: 'Top Center' },
];

const STYLE_PALETTES = [
  { accent: '#2563eb', text: '#ffffff' },
  { accent: '#f59e0b', text: '#fffbeb' },
  { accent: '#10b981', text: '#ecfdf5' },
  { accent: '#06b6d4', text: '#ecfeff' },
  { accent: '#e11d48', text: '#ffffff' },
  { accent: '#7c3aed', text: '#f5f3ff' },
  { accent: '#ea580c', text: '#fff7ed' },
] as const;

const SURPRISE_STYLE_MODIFIERS = [
  'golden hour editorial studio photography with dramatic warm rim lighting',
  'vibrant ultra-clean modern gradient stage with crisp studio reflections',
  'bright sunlit Indian lifestyle photography with creamy DSLR bokeh',
  'rich dark luxury spotlight showcase with glowing amber and cobalt accents',
  'energetic festive celebration backdrop with glowing warm bokeh lights',
  'clean minimalist architectural studio set with natural daylight shadows',
] as const;

interface RecentArtworkItem {
  id: string;
  url: string;
  label: string;
}

interface BrandOverlayCanvasProps {
  business: BusinessProfile;
  imageUrl: string;
  headline: string;
  subtext: string;
  customPrompt?: string;
  generationSeed?: number;
  enhancements?: CreativeEnhancements;
  onAspectChange?: (ratio: CreativeFormatRatio) => void;
  onImageBackdropChange?: (url: string) => void;
  onCustomPromptChange?: (prompt: string) => void;
  onOfferBadgeChange?: (badge: string) => void;
  onExportForSocial?: (dataUrl: string) => void;
  onNotify?: (type: 'success' | 'error' | 'info', title: string, desc?: string) => void;
}

export function BrandOverlayCanvas({
  business,
  imageUrl,
  headline,
  subtext,
  customPrompt,
  generationSeed = 0,
  enhancements,
  onAspectChange,
  onImageBackdropChange,
  onCustomPromptChange,
  onOfferBadgeChange,
  onExportForSocial,
  onNotify,
}: BrandOverlayCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastAppliedSeedRef = useRef<number>(generationSeed);

  const [localImageUrl, setLocalImageUrl] = useState<string>(imageUrl);
  const [localPrompt, setLocalPrompt] = useState<string>(customPrompt || '');
  const [generatingAiImage, setGeneratingAiImage] = useState<boolean>(false);
  const [aiGenError, setAiGenError] = useState<string>('');
  const [recentArtworks, setRecentArtworks] = useState<RecentArtworkItem[]>(() =>
    imageUrl ? [{ id: 'art_initial', url: imageUrl, label: 'Initial' }] : []
  );

  // Commercial Agency Template, Theme, Cutout Subject & Offer Badge State
  const [layout, setLayout] = useState<OverlayLayout>('agency-dual-curve');
  const [agencyThemeId, setAgencyThemeId] = useState<AgencyThemeId>(
    enhancements?.agencyTheme || 'royal-purple-gold'
  );
  const [localOfferBadge, setLocalOfferBadge] = useState<string>(
    enhancements?.offerBadge || 'ADMISSIONS OPEN'
  );
  const [rawSubjectUrl, setRawSubjectUrl] = useState<string>(
    enhancements?.featureImageUrl || ''
  );
  const [processedSubjectUrl, setProcessedSubjectUrl] = useState<string>(
    enhancements?.featureImageUrl || ''
  );
  const [autoRemoveBg, setAutoRemoveBg] = useState<boolean>(true);
  const [processingCutout, setProcessingCutout] = useState<boolean>(false);
  const [generatingPresenter, setGeneratingPresenter] = useState<boolean>(false);
  const [presenterRole, setPresenterRole] = useState<(typeof PRESENTER_ROLES)[number]['id']>('student');
  const [showClassicLayouts, setShowClassicLayouts] = useState<boolean>(false);

  const [typography, setTypography] = useState<TypographyPairing>('modern-jakarta');
  const [badgePlacement, setBadgePlacement] = useState<BadgePlacement>('top-right');
  const [overlayText, setOverlayText] = useState(headline);
  const [overlaySubtext, setOverlaySubtext] = useState(subtext);
  const [textColor, setTextColor] = useState('#ffffff');
  const [accentColor, setAccentColor] = useState(business.brandColor || '#1d4ed8');
  const [fontScale, setFontScale] = useState(1);
  const [localRatio, setLocalRatio] = useState<CreativeFormatRatio>(
    enhancements?.aspectRatio || '1:1'
  );

  const activeRatio: CreativeFormatRatio = enhancements?.aspectRatio || localRatio;
  const activeAgencyTheme =
    AGENCY_THEME_PRESETS.find((t) => t.id === agencyThemeId) || AGENCY_THEME_PRESETS[0];
  const isAgencyTemplate = layout.startsWith('agency-');
  const W = 1080;
  const H = activeRatio === '9:16' ? 1920 : 1080;

  function pushRecentArtwork(url: string, label: string) {
    if (!url) return;
    setRecentArtworks((prev) => {
      const deduped = prev.filter((item) => item.url !== url);
      return [
        {
          id: `art_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          url,
          label,
        },
        ...deduped,
      ].slice(0, 4);
    });
  }

  useEffect(() => {
    if (imageUrl) {
      setLocalImageUrl(imageUrl);
      pushRecentArtwork(imageUrl, 'Generated');
    }
  }, [imageUrl]);

  useEffect(() => {
    if (typeof customPrompt === 'string') {
      setLocalPrompt(customPrompt);
    }
  }, [customPrompt]);

  useEffect(() => {
    setOverlayText(headline);
  }, [headline]);

  useEffect(() => {
    setOverlaySubtext(subtext);
  }, [subtext]);

  useEffect(() => {
    if (enhancements?.aspectRatio) {
      setLocalRatio(enhancements.aspectRatio);
    }
  }, [enhancements?.aspectRatio]);

  useEffect(() => {
    if (enhancements?.offerBadge !== undefined && enhancements.offerBadge.trim() !== '') {
      setLocalOfferBadge(enhancements.offerBadge);
    }
  }, [enhancements?.offerBadge]);

  useEffect(() => {
    if (enhancements?.featureImageUrl) {
      setRawSubjectUrl(enhancements.featureImageUrl);
    }
  }, [enhancements?.featureImageUrl]);

  // Process solid/white background cutout whenever subject photo or toggle updates
  useEffect(() => {
    let active = true;
    if (!rawSubjectUrl) {
      setProcessedSubjectUrl('');
      setProcessingCutout(false);
      return;
    }

    setProcessingCutout(true);
    void processSubjectCutout(rawSubjectUrl, autoRemoveBg)
      .then((resUrl) => {
        if (active) setProcessedSubjectUrl(resUrl);
      })
      .catch(() => {
        if (active) setProcessedSubjectUrl(rawSubjectUrl);
      })
      .finally(() => {
        if (active) setProcessingCutout(false);
      });

    return () => {
      active = false;
    };
  }, [rawSubjectUrl, autoRemoveBg]);

  function applyThemePreset(themeId: AgencyThemeId) {
    setAgencyThemeId(themeId);
    const preset = AGENCY_THEME_PRESETS.find((t) => t.id === themeId);
    if (preset) {
      setAccentColor(preset.accentColor);
      setTextColor(preset.textPrimary);
    }
  }

  function applyFreshStyleFromSeed(seedNum: number) {
    const promptTheme = derivePromptTheme({
      topic: headline,
      customPrompt: localPrompt || customPrompt,
      category: business.category,
      brandColor: business.brandColor,
      seed: seedNum,
    });

    // Cycle across all 4 Commercial Agency Templates on new generation / Surprise Me
    const agencyIds = AGENCY_TEMPLATE_OPTIONS.map((t) => t.id).filter((id) => id !== layout);
    const chosenLayout = agencyIds[Math.abs(seedNum) % agencyIds.length];

    const themePool = AGENCY_THEME_PRESETS.map((t) => t.id).filter(
      (id) => id !== agencyThemeId
    );
    const chosenTheme = themePool[Math.abs(seedNum * 3) % themePool.length];
    const presetObj =
      AGENCY_THEME_PRESETS.find((t) => t.id === chosenTheme) || AGENCY_THEME_PRESETS[0];

    const typoPool = TYPOGRAPHY_OPTIONS.map((t) => t.id).filter((id) => id !== typography);
    const chosenTypo = typoPool[Math.abs(seedNum * 3) % typoPool.length];

    const badgePool = BADGE_PLACEMENTS.map((b) => b.id).filter((id) => id !== badgePlacement);
    const chosenBadge = badgePool[Math.abs(seedNum * 7) % badgePool.length];

    // Also allow classic palette updates
    const paletteChoice = STYLE_PALETTES[Math.abs(seedNum * 5) % STYLE_PALETTES.length];
    const usePromptTheme = Math.abs(seedNum) % 2 === 0;

    setLayout(chosenLayout);
    setAgencyThemeId(chosenTheme);
    setTypography(chosenTypo);
    setBadgePlacement(chosenBadge);
    setAccentColor(
      chosenLayout.startsWith('agency-')
        ? presetObj.accentColor
        : usePromptTheme
        ? promptTheme.accentColor
        : paletteChoice.accent
    );
    setTextColor(
      chosenLayout.startsWith('agency-')
        ? presetObj.textPrimary
        : usePromptTheme
        ? promptTheme.textColor
        : paletteChoice.text
    );
  }

  // Automatically vary layout, typography, badge placement, and color palette on every new generation
  useEffect(() => {
    if (generationSeed > 0 && generationSeed !== lastAppliedSeedRef.current) {
      lastAppliedSeedRef.current = generationSeed;
      applyFreshStyleFromSeed(generationSeed);
    }
  }, [generationSeed]);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = W;
    canvas.height = H;

    const typoConfig =
      TYPOGRAPHY_OPTIONS.find((t) => t.id === typography) || TYPOGRAPHY_OPTIONS[0];

    function loadImg(src: string): Promise<HTMLImageElement | null> {
      return new Promise((resolve) => {
        if (!src) {
          resolve(null);
          return;
        }
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });
    }

    function wrapLines(
      context: CanvasRenderingContext2D,
      text: string,
      maxWidth: number
    ): string[] {
      const words = text.trim().split(/\s+/);
      const lines: string[] = [];
      let current = '';
      for (const word of words) {
        const next = current ? `${current} ${word}` : word;
        if (context.measureText(next).width > maxWidth && current) {
          lines.push(current);
          current = word;
        } else {
          current = next;
        }
      }
      if (current) lines.push(current);
      return lines;
    }

    function drawStarburstBadge(
      context: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      label: string
    ) {
      context.save();
      context.translate(cx, cy);
      context.rotate(-0.14);

      const points = 16;
      const outerR = 104;
      const innerR = 86;
      context.shadowColor = 'rgba(0, 0, 0, 0.48)';
      context.shadowBlur = 24;
      context.shadowOffsetY = 10;

      context.beginPath();
      for (let i = 0; i < points * 2; i++) {
        const r = i % 2 === 0 ? outerR : innerR;
        const angle = (i * Math.PI) / points;
        const x = Math.cos(angle) * r;
        const y = Math.sin(angle) * r;
        if (i === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.closePath();

      const grad = context.createLinearGradient(-outerR, -outerR, outerR, outerR);
      grad.addColorStop(0, '#f59e0b');
      grad.addColorStop(0.5, '#ef4444');
      grad.addColorStop(1, '#b91c1c');
      context.fillStyle = grad;
      context.fill();

      context.shadowBlur = 0;
      context.shadowOffsetY = 0;
      context.lineWidth = 4;
      context.strokeStyle = '#fef08a';
      context.stroke();

      context.beginPath();
      context.arc(0, 0, innerR - 10, 0, Math.PI * 2);
      context.strokeStyle = 'rgba(255,255,255,0.45)';
      context.lineWidth = 2;
      context.stroke();

      context.fillStyle = '#ffffff';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      const words = label.trim().toUpperCase().split(/\s+/);
      if (words.length >= 2 && label.length > 9) {
        context.font = `800 22px ${typoConfig.headlineFont}`;
        const mid = Math.ceil(words.length / 2);
        context.fillText(words.slice(0, mid).join(' '), 0, -13);
        context.fillText(words.slice(mid).join(' '), 0, 15);
      } else {
        context.font =
          label.length > 9
            ? `800 21px ${typoConfig.headlineFont}`
            : `800 26px ${typoConfig.headlineFont}`;
        context.fillText(label.toUpperCase(), 0, 0);
      }
      context.restore();
    }

    function drawGlobeIcon(
      context: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      r: number,
      color: string
    ) {
      context.save();
      context.strokeStyle = color;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(cx, cy, r, 0, Math.PI * 2);
      context.stroke();

      context.beginPath();
      context.ellipse(cx, cy, r * 0.48, r, 0, 0, Math.PI * 2);
      context.stroke();

      context.beginPath();
      context.moveTo(cx - r, cy);
      context.lineTo(cx + r, cy);
      context.stroke();
      context.restore();
    }

    async function draw() {
      if (!ctx || cancelled) return;
      const [bgImg, subjectImg, logoImg, featureImg] = await Promise.all([
        loadImg(localImageUrl),
        processedSubjectUrl ? loadImg(processedSubjectUrl) : Promise.resolve(null),
        loadImg(business.logoDataUrl || JIT_DEFAULT_LOGO_URL),
        enhancements?.featureImageUrl
          ? loadImg(enhancements.featureImageUrl)
          : Promise.resolve(null),
      ]);
      if (cancelled) return;

      const activeHighlights = (enhancements?.highlights ?? [])
        .map((h) => h.trim())
        .filter(Boolean)
        .slice(0, 3);
      const customCtaLabel = enhancements?.ctaLabel?.trim() || '';
      const websiteHandle = enhancements?.websiteHandle?.trim() || '';

      // Route to Commercial Graphic Agency Poster Templates (A/B/C/D)
      if (
        layout === 'agency-dual-curve' ||
        layout === 'agency-circular-badge' ||
        layout === 'agency-chalkboard-split' ||
        layout === 'agency-geometric-neon'
      ) {
        renderAgencyPosterTemplate({
          ctx,
          W,
          H,
          templateId: layout,
          theme: activeAgencyTheme,
          business,
          headline: overlayText || business.name,
          subtext: overlaySubtext,
          offerBadge: localOfferBadge || enhancements?.offerBadge || 'ADMISSIONS OPEN',
          ctaLabel: customCtaLabel,
          websiteHandle,
          highlights: activeHighlights,
          headlineFont: typoConfig.headlineFont,
          bodyFont: typoConfig.bodyFont,
          fontScale,
          bgImg,
          subjectImg: subjectImg || featureImg,
          logoImg,
        });
        return;
      }

      // 1. Background cover (or Split Showcase top/left visual framing)
      if (layout === 'split-showcase') {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, W, H);
        const visualH = activeRatio === '9:16' ? Math.round(H * 0.44) : Math.round(H * 0.46);
        if (bgImg) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, W, visualH);
          ctx.clip();
          const scale = Math.max(W / bgImg.width, visualH / bgImg.height);
          const dw = bgImg.width * scale;
          const dh = bgImg.height * scale;
          ctx.drawImage(bgImg, (W - dw) / 2, (visualH - dh) / 2, dw, dh);
          ctx.restore();
        } else {
          const grad = ctx.createLinearGradient(0, 0, W, visualH);
          grad.addColorStop(0, '#0f172a');
          grad.addColorStop(1, accentColor);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, W, visualH);
        }
        // Crisp angled divider line
        ctx.fillStyle = accentColor;
        ctx.fillRect(0, visualH - 6, W, 10);
      } else if (bgImg) {
        const scale = Math.max(W / bgImg.width, H / bgImg.height);
        const dw = bgImg.width * scale;
        const dh = bgImg.height * scale;
        ctx.drawImage(bgImg, (W - dw) / 2, (H - dh) / 2, dw, dh);
      } else {
        const grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, '#0f172a');
        grad.addColorStop(1, accentColor);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
      }

      const offerBadgeText = (localOfferBadge || enhancements?.offerBadge || '').trim();

      // 2. Style-specific Scrim & Atmospheric Framing
      if (layout === 'bottom-bar') {
        const scrim = ctx.createLinearGradient(0, H * 0.28, 0, H);
        scrim.addColorStop(0, 'rgba(15, 23, 42, 0.08)');
        scrim.addColorStop(0.5, 'rgba(15, 23, 42, 0.78)');
        scrim.addColorStop(1, 'rgba(15, 23, 42, 0.96)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, W, H);
      } else if (layout === 'top-bottom') {
        const topScrim = ctx.createLinearGradient(0, 0, 0, 280);
        topScrim.addColorStop(0, 'rgba(15, 23, 42, 0.92)');
        topScrim.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = topScrim;
        ctx.fillRect(0, 0, W, 280);

        const bottomH = activeRatio === '9:16' ? 760 : 520;
        const bottomGrad = ctx.createLinearGradient(0, H - bottomH - 80, 0, H);
        bottomGrad.addColorStop(0, 'rgba(15, 23, 42, 0)');
        bottomGrad.addColorStop(0.25, 'rgba(15, 23, 42, 0.9)');
        bottomGrad.addColorStop(1, 'rgba(15, 23, 42, 0.96)');
        ctx.fillStyle = bottomGrad;
        ctx.fillRect(0, H - bottomH - 80, W, bottomH + 80);
      } else if (layout === 'floating-card' || layout === 'glassmorphism-card') {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.34)';
        ctx.fillRect(0, 0, W, H);
      } else if (layout === 'diagonal-modern') {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, H * 0.42);
        ctx.lineTo(W, H * 0.31);
        ctx.lineTo(W, H);
        ctx.lineTo(0, H);
        ctx.closePath();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.93)';
        ctx.fill();
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(0, H * 0.42);
        ctx.lineTo(W, H * 0.31);
        ctx.stroke();
        ctx.restore();
      } else if (layout === 'cinematic-spotlight') {
        const radial = ctx.createRadialGradient(
          W / 2,
          H * 0.34,
          60,
          W / 2,
          H * 0.45,
          H * 0.72
        );
        radial.addColorStop(0, 'rgba(15, 23, 42, 0.12)');
        radial.addColorStop(0.65, 'rgba(15, 23, 42, 0.78)');
        radial.addColorStop(1, 'rgba(2, 6, 23, 0.97)');
        ctx.fillStyle = radial;
        ctx.fillRect(0, 0, W, H);
      } else if (layout === 'bold-magazine') {
        const scrim = ctx.createLinearGradient(0, 0, 0, H);
        scrim.addColorStop(0, 'rgba(15, 23, 42, 0.55)');
        scrim.addColorStop(0.42, 'rgba(15, 23, 42, 0.25)');
        scrim.addColorStop(0.75, 'rgba(15, 23, 42, 0.94)');
        scrim.addColorStop(1, 'rgba(15, 23, 42, 0.98)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, W, H);

        // Magazine cover frame rule
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 3;
        ctx.strokeRect(28, 28, W - 56, H - 56);
      } else if (layout === 'neon-tech') {
        ctx.fillStyle = 'rgba(2, 6, 23, 0.62)';
        ctx.fillRect(0, 0, W, H);

        // Subtle tech grid + neon border glow
        ctx.save();
        ctx.strokeStyle = `${accentColor}30`;
        ctx.lineWidth = 1;
        for (let gx = 0; gx < W; gx += 72) {
          ctx.beginPath();
          ctx.moveTo(gx, 0);
          ctx.lineTo(gx, H);
          ctx.stroke();
        }
        ctx.shadowColor = accentColor;
        ctx.shadowBlur = 22;
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 4;
        ctx.strokeRect(32, 32, W - 64, H - 64);
        ctx.restore();
      } else if (layout === 'corner-badge') {
        const scrim = ctx.createLinearGradient(0, H * 0.38, 0, H);
        scrim.addColorStop(0, 'rgba(15, 23, 42, 0.05)');
        scrim.addColorStop(1, 'rgba(15, 23, 42, 0.94)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, W, H);
      }

      // 3. Top Header Brand Strip / Logo (auto-avoids badge if badge is top-left)
      const pad = 64;
      const logoOnRight = layout === 'corner-badge' || badgePlacement === 'top-left';
      if (logoImg) {
        const logoSize = 94;
        const lx = logoOnRight ? W - pad - logoSize : pad;
        const ly = pad;
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.35)';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(lx - 8, ly - 8, logoSize + 16, logoSize + 16, 18);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.drawImage(logoImg, lx, ly, logoSize, logoSize);
        ctx.restore();
      }

      if (layout === 'top-bottom' || layout === 'bold-magazine') {
        ctx.fillStyle = textColor;
        ctx.font = `700 34px ${typoConfig.headlineFont}`;
        const textStartX = !logoOnRight && logoImg ? pad + 126 : pad;
        ctx.fillText(business.name.slice(0, 32), textStartX, pad + 42);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = `500 22px ${typoConfig.bodyFont}`;
        ctx.fillText(business.category, textStartX, pad + 76);
      }

      // 4. Optional Feature / Product Showcase Photo
      if (featureImg) {
        ctx.save();
        const frameW = activeRatio === '9:16' ? 660 : 380;
        const frameH = activeRatio === '9:16' ? 440 : 270;
        const frameCenterX =
          activeRatio === '9:16'
            ? W / 2
            : logoOnRight
            ? pad + frameW / 2 + 12
            : W - pad - frameW / 2 - 12;
        const frameCenterY =
          activeRatio === '9:16'
            ? 470
            : layout === 'top-bottom' || layout === 'split-showcase'
            ? 320
            : 255;

        ctx.translate(frameCenterX, frameCenterY);
        ctx.rotate(activeRatio === '9:16' ? -0.025 : 0.04);

        ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
        ctx.shadowBlur = 32;
        ctx.shadowOffsetY = 14;

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(-frameW / 2 - 10, -frameH / 2 - 10, frameW + 20, frameH + 20, 26);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        ctx.beginPath();
        ctx.roundRect(-frameW / 2, -frameH / 2, frameW, frameH, 18);
        ctx.clip();

        const imgScale = Math.max(frameW / featureImg.width, frameH / featureImg.height);
        const idw = featureImg.width * imgScale;
        const idh = featureImg.height * imgScale;
        ctx.drawImage(featureImg, -idw / 2, -idh / 2, idw, idh);
        ctx.restore();
      }

      // 5. Measure dynamic vertical layout from bottom up so highlights & CTA never overflow
      const isCardLayout = layout === 'floating-card' || layout === 'glassmorphism-card';
      const contentX = isCardLayout ? 104 : pad;
      const maxTextW = isCardLayout ? W - 208 : W - pad * 2;
      const headlineSize = Math.round((activeRatio === '9:16' ? 58 : 50) * fontScale);

      ctx.font = `800 ${headlineSize}px ${typoConfig.headlineFont}`;
      const headlineLines = wrapLines(ctx, overlayText || business.name, maxTextW).slice(0, 3);
      const headlineBlockH = headlineLines.length * Math.round(headlineSize * 1.18);

      ctx.font = `500 ${Math.round(24 * fontScale)}px ${typoConfig.bodyFont}`;
      const subLines = overlaySubtext.trim()
        ? wrapLines(ctx, overlaySubtext, maxTextW).slice(0, 2)
        : [];
      const subBlockH = subLines.length > 0 ? 12 + subLines.length * Math.round(32 * fontScale) : 0;

      const highlightsBlockH = activeHighlights.length > 0 ? 22 + activeHighlights.length * 48 : 0;
      const ctaBlockH = customCtaLabel ? 92 : 0;

      const footerHeight = websiteHandle ? 132 : 104;
      const footerTopY = H - (isCardLayout ? 64 : 44) - footerHeight;

      const contentBottomY = footerTopY - 24;
      const totalStackH = headlineBlockH + subBlockH + highlightsBlockH + ctaBlockH;
      let cursorY = contentBottomY - totalStackH + headlineSize;

      if (layout === 'floating-card') {
        const cardTop = Math.max(220, cursorY - headlineSize - 52);
        const cardH = H - 56 - cardTop;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        ctx.beginPath();
        ctx.roundRect(64, cardTop, W - 128, cardH, 28);
        ctx.fill();
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 4;
        ctx.stroke();
      } else if (layout === 'glassmorphism-card') {
        const cardTop = Math.max(220, cursorY - headlineSize - 52);
        const cardH = H - 56 - cardTop;
        ctx.save();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.68)';
        ctx.beginPath();
        ctx.roundRect(64, cardTop, W - 128, cardH, 32);
        ctx.fill();
        const sheen = ctx.createLinearGradient(64, cardTop, W - 64, cardTop + cardH);
        sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
        sheen.addColorStop(0.5, 'rgba(255,255,255,0.04)');
        sheen.addColorStop(1, `${accentColor}30`);
        ctx.fillStyle = sheen;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.36)';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      }

      // Accent rule / Left magazine bar above headline
      if (layout === 'bold-magazine') {
        ctx.fillStyle = accentColor;
        ctx.fillRect(contentX - 18, cursorY - headlineSize + 4, 8, headlineBlockH);
      } else {
        ctx.fillStyle = accentColor;
        ctx.fillRect(contentX, cursorY - headlineSize - 18, 96, 8);
      }

      // Headline
      ctx.fillStyle = textColor;
      ctx.font = `800 ${headlineSize}px ${typoConfig.headlineFont}`;
      if (layout === 'neon-tech') {
        ctx.save();
        ctx.shadowColor = accentColor;
        ctx.shadowBlur = 16;
      }
      for (const line of headlineLines) {
        ctx.fillText(line, contentX, cursorY);
        cursorY += Math.round(headlineSize * 1.18);
      }
      if (layout === 'neon-tech') {
        ctx.restore();
      }

      // Subtext
      if (subLines.length > 0) {
        ctx.fillStyle = '#e2e8f0';
        ctx.font = `500 ${Math.round(24 * fontScale)}px ${typoConfig.bodyFont}`;
        cursorY += 8;
        for (const sLine of subLines) {
          ctx.fillText(sLine, contentX, cursorY);
          cursorY += Math.round(32 * fontScale);
        }
      }

      // 6. Optional 3 Quick Key Highlights
      if (activeHighlights.length > 0) {
        cursorY += 16;
        for (const hl of activeHighlights) {
          ctx.save();
          ctx.font = `600 22px ${typoConfig.bodyFont}`;
          const pillTextW = Math.min(maxTextW - 60, ctx.measureText(hl).width);
          const pillW = pillTextW + 64;
          const pillH = 38;
          const pillY = cursorY - 26;

          ctx.shadowColor = `${accentColor}44`;
          ctx.shadowBlur = 12;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.beginPath();
          ctx.roundRect(contentX, pillY, pillW, pillH, 10);
          ctx.fill();

          ctx.shadowBlur = 0;
          ctx.strokeStyle = layout === 'neon-tech' ? accentColor : 'rgba(52, 211, 153, 0.72)';
          ctx.lineWidth = 1.8;
          ctx.stroke();

          ctx.fillStyle = layout === 'neon-tech' ? accentColor : '#10b981';
          ctx.beginPath();
          ctx.arc(contentX + 20, pillY + pillH / 2, 10, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(contentX + 15, pillY + pillH / 2);
          ctx.lineTo(contentX + 19, pillY + pillH / 2 + 4);
          ctx.lineTo(contentX + 25, pillY + pillH / 2 - 4);
          ctx.stroke();

          ctx.fillStyle = '#f8fafc';
          ctx.fillText(hl.slice(0, 46), contentX + 40, pillY + 26);
          ctx.restore();
          cursorY += 48;
        }
      }

      // 7. Optional Custom 3D CTA Button Pill
      if (customCtaLabel) {
        cursorY += 12;
        ctx.save();
        ctx.font = `800 25px ${typoConfig.headlineFont}`;
        const btnText = `${customCtaLabel.toUpperCase()}  →`;
        const btnW = Math.min(maxTextW, Math.max(250, ctx.measureText(btnText).width + 64));
        const btnH = 58;
        const btnY = cursorY - 32;

        ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetY = 8;

        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.roundRect(contentX, btnY + 5, btnW, btnH, 16);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;

        const ctaGrad = ctx.createLinearGradient(contentX, btnY, contentX + btnW, btnY + btnH);
        ctaGrad.addColorStop(0, accentColor);
        ctaGrad.addColorStop(1, '#ea580c');
        ctx.fillStyle = ctaGrad;
        ctx.beginPath();
        ctx.roundRect(contentX, btnY, btnW, btnH, 16);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.fillText(btnText, contentX + 32, btnY + 38);
        ctx.restore();
      }

      // 8. Business Footer Bar
      ctx.strokeStyle = 'rgba(255,255,255,0.24)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(contentX, footerTopY);
      ctx.lineTo(W - contentX, footerTopY);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = `700 26px ${typoConfig.headlineFont}`;
      const phoneLabel = business.whatsappNumber || business.contactPhone;
      const brandLabel =
        layout === 'top-bottom' ? `Call / WhatsApp: ${phoneLabel}` : business.name;
      ctx.fillText(brandLabel.slice(0, 44), contentX, footerTopY + 38);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = `500 22px ${typoConfig.bodyFont}`;
      const contactLine =
        layout === 'top-bottom'
          ? business.address
          : `${phoneLabel}  ·  ${business.address}`;
      ctx.fillText(contactLine.slice(0, 62), contentX, footerTopY + 72);

      if (websiteHandle) {
        drawGlobeIcon(ctx, contentX + 10, footerTopY + 104, 10, '#93c5fd');
        ctx.fillStyle = '#93c5fd';
        ctx.font = `600 21px ${typoConfig.bodyFont}`;
        ctx.fillText(websiteHandle.slice(0, 48), contentX + 30, footerTopY + 111);
      }

      // 9. Optional 3D Offer Starburst Badge (respects auto-varied or user-selected placement)
      if (offerBadgeText) {
        const badgePos =
          badgePlacement === 'top-left'
            ? { x: pad + 110, y: pad + 110 }
            : badgePlacement === 'bottom-right'
            ? { x: W - pad - 110, y: footerTopY - 115 }
            : badgePlacement === 'top-center'
            ? { x: W / 2, y: pad + 106 }
            : { x: W - pad - 110, y: pad + 110 };
        drawStarburstBadge(ctx, badgePos.x, badgePos.y, offerBadgeText);
      }
    }

    void draw();
    return () => {
      cancelled = true;
    };
  }, [
    business,
    localImageUrl,
    processedSubjectUrl,
    localOfferBadge,
    agencyThemeId,
    activeAgencyTheme,
    overlayText,
    overlaySubtext,
    layout,
    typography,
    badgePlacement,
    textColor,
    accentColor,
    fontScale,
    enhancements,
    W,
    H,
    activeRatio,
  ]);

  function handleDownloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    try {
      const url = canvas.toDataURL('image/png', 1.0);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${business.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${activeRatio.replace(':', 'x')}-poster.png`;
      a.click();
    } catch {
      onNotify?.(
        'error',
        'Export blocked on external image',
        'Please switch to a newly generated AI image or uploaded PNG cutout for clean HD download.'
      );
    }
  }

  function handleSendToAutopost() {
    const canvas = canvasRef.current;
    if (!canvas || !onExportForSocial) return;
    try {
      onExportForSocial(canvas.toDataURL('image/png', 0.92));
    } catch {
      onNotify?.(
        'error',
        'Export blocked on external image',
        'Please switch to a newly generated AI image or uploaded PNG cutout before exporting.'
      );
    }
  }

  function handleOfferBadgeInput(val: string) {
    setLocalOfferBadge(val);
    onOfferBadgeChange?.(val);
  }

  function handleCutoutFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) return;
      const img = new Image();
      img.onload = () => {
        const maxSide = 960;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * scale));
        c.height = Math.max(1, Math.round(img.height * scale));
        const cctx = c.getContext('2d');
        if (cctx) {
          cctx.drawImage(img, 0, 0, c.width, c.height);
          setRawSubjectUrl(c.toDataURL('image/png'));
        } else {
          setRawSubjectUrl(dataUrl);
        }
        onNotify?.(
          'success',
          'Subject Cutout Loaded',
          autoRemoveBg
            ? 'Automatic background removal applied so your subject blends seamlessly.'
            : 'Uploaded subject photo placed on your poster.'
        );
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  async function handleGeneratePresenterCutout() {
    if (generatingPresenter) return;
    setGeneratingPresenter(true);
    const roleCfg = PRESENTER_ROLES.find((r) => r.id === presenterRole) || PRESENTER_ROLES[0];
    const freshSeed = Date.now() + Math.floor(Math.random() * 1000000);

    try {
      const cutoutSrc = await apiService.generatePosterImage({
        topic: `${roleCfg.label} ${business.category}`,
        customPrompt: `${roleCfg.prompt} for ${business.name}, shot #${freshSeed % 10000}`,
        variationSeed: freshSeed,
        businessName: business.name,
        category: business.category,
        tone: 'Exciting',
        aspectRatio: '1:1',
      });
      setRawSubjectUrl(cutoutSrc);
      pushRecentArtwork(cutoutSrc, roleCfg.label);
      onNotify?.(
        'success',
        'Studio Presenter Cutout Ready',
        autoRemoveBg
          ? 'Generated studio-lit presenter with automatic background removal.'
          : 'Generated studio presenter visual on your poster.'
      );
    } catch (err) {
      onNotify?.(
        'error',
        'Presenter generation issue',
        err instanceof Error ? err.message : 'Unable to generate studio presenter right now.'
      );
    } finally {
      setGeneratingPresenter(false);
    }
  }

  function handleSelectRatio(ratio: CreativeFormatRatio) {
    setLocalRatio(ratio);
    onAspectChange?.(ratio);
  }

  function handleSelectBackdropUrl(nextUrl: string) {
    setLocalImageUrl(nextUrl);
    onImageBackdropChange?.(nextUrl);
  }

  async function handleGenerateAiImage(surprise = false) {
    if (generatingAiImage) return;
    setGeneratingAiImage(true);
    setAiGenError('');

    const freshSeed = Date.now() + Math.floor(Math.random() * 1000000);
    const baseSubject =
      localPrompt.trim() ||
      overlayText.trim() ||
      headline.trim() ||
      `${business.name} ${business.category}`;

    if (surprise) {
      applyFreshStyleFromSeed(freshSeed);
    }

    const styleModifier =
      SURPRISE_STYLE_MODIFIERS[Math.abs(freshSeed) % SURPRISE_STYLE_MODIFIERS.length];
    const effectivePrompt = surprise
      ? `${baseSubject}, ${styleModifier}, unique shot #${freshSeed % 10000}`
      : `${baseSubject}, high resolution commercial visual, unique variation #${freshSeed % 10000}`;

    try {
      const nextUrl = await apiService.generatePosterImage({
        topic: baseSubject,
        customPrompt: effectivePrompt,
        variationSeed: freshSeed,
        businessName: business.name,
        category: business.category,
        tone: surprise ? 'Exciting' : 'Professional',
        aspectRatio: activeRatio,
      });

      setLocalImageUrl(nextUrl);
      onImageBackdropChange?.(nextUrl);
      pushRecentArtwork(nextUrl, surprise ? 'Surprise AI' : 'AI Artwork');
      onNotify?.(
        'success',
        surprise ? 'Surprise AI Artwork & Style Ready' : 'New AI Artwork Generated',
        'Applied to your poster canvas and saved in your recent 4-artwork gallery.'
      );
    } catch (err) {
      const fallbackUrl = generateDynamicPromptBackdrop({
        topic: baseSubject,
        customPrompt: effectivePrompt,
        category: business.category,
        brandColor: accentColor,
        aspectRatio: activeRatio,
        seed: freshSeed,
      });
      setLocalImageUrl(fallbackUrl);
      onImageBackdropChange?.(fallbackUrl);
      pushRecentArtwork(fallbackUrl, 'Studio Art');
      setAiGenError(
        err instanceof Error
          ? `Rendered prompt studio backdrop (${err.message}).`
          : 'Rendered prompt studio backdrop.'
      );
    } finally {
      setGeneratingAiImage(false);
    }
  }

  function handleGenerateFreshProceduralArt() {
    const freshSeed = Date.now() + Math.floor(Math.random() * 100000);
    const freshUrl = generateDynamicPromptBackdrop({
      topic: overlayText || headline,
      customPrompt: localPrompt || customPrompt,
      category: business.category,
      brandColor: accentColor,
      aspectRatio: activeRatio,
      seed: freshSeed,
    });
    if (freshUrl) {
      setLocalImageUrl(freshUrl);
      onImageBackdropChange?.(freshUrl);
      pushRecentArtwork(freshUrl, 'Studio Art');
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 bg-slate-900 rounded-xl p-4 flex items-center justify-center border border-slate-200">
        <canvas
          ref={canvasRef}
          className={`rounded-lg shadow-lg bg-slate-950 ${
            activeRatio === '9:16'
              ? 'w-full max-w-[290px] aspect-[9/16]'
              : 'w-full max-w-[480px] aspect-square'
          }`}
        />
      </div>

      <div className="lg:col-span-5 space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-blue-700" />
            <h4 className="font-display text-sm font-bold text-slate-900">
              Brand Overlay Studio ({activeRatio})
            </h4>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyFreshStyleFromSeed(Date.now() + Math.floor(Math.random() * 9999))}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-800 hover:bg-blue-100"
              title="Randomize layout, font, badge & colors"
            >
              <Shuffle className="h-3 w-3" />
              Shuffle Style
            </button>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 text-[11px] font-semibold">
              {(['1:1', '9:16'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => handleSelectRatio(r)}
                  className={`rounded-md px-2 py-1 transition-colors ${
                    activeRatio === r
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 1. Commercial Agency Graphic Poster Templates (Pro Ad Posters) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-bold text-slate-900">
              Commercial Graphic Poster Templates
            </label>
            <button
              type="button"
              onClick={() => setShowClassicLayouts((prev) => !prev)}
              className="text-[11px] font-semibold text-blue-700 hover:underline"
            >
              {showClassicLayouts ? 'Hide Classic Overlays' : 'Classic Photo Overlays'}
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {AGENCY_TEMPLATE_OPTIONS.map((tpl) => {
              const active = layout === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setLayout(tpl.id)}
                  className={`rounded-lg border p-2.5 text-left transition-all ${
                    active
                      ? 'border-blue-700 bg-blue-50 text-blue-950 ring-1 ring-blue-700/20'
                      : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-[11px] font-bold text-blue-700">{tpl.code}</div>
                  <div className="text-xs font-bold leading-snug truncate">{tpl.label}</div>
                  <div className="mt-0.5 text-[10px] text-slate-500 truncate">{tpl.subtitle}</div>
                </button>
              );
            })}
          </div>

          {showClassicLayouts && (
            <div className="pt-1.5 grid grid-cols-2 gap-1.5 max-h-36 overflow-y-auto pr-0.5">
              {CLASSIC_OVERLAY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLayout(opt.id)}
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold text-left truncate transition-colors ${
                    layout === opt.id
                      ? 'border-blue-700 bg-blue-50 text-blue-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 2. Color Theme Presets & Editable Offer Badge */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-3">
          <div className="space-y-1.5">
            <label className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <Palette className="h-3.5 w-3.5 text-blue-700" />
              Color Theme Presets
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {AGENCY_THEME_PRESETS.map((preset) => {
                const active = agencyThemeId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyThemePreset(preset.id)}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold text-left transition-colors ${
                      active
                        ? 'border-blue-700 bg-white text-slate-950 ring-1 ring-blue-700/20'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span className="flex items-center -space-x-1 shrink-0">
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-white shadow-xs"
                        style={{ backgroundColor: preset.swatchTop }}
                      />
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-white shadow-xs"
                        style={{ backgroundColor: preset.swatchAccent }}
                      />
                    </span>
                    <span className="truncate">{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5 border-t border-slate-200/80 pt-2.5">
            <label
              htmlFor="studio-offer-badge"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900"
            >
              <Tag className="h-3.5 w-3.5 text-blue-700" />
              Offer Badge Text ({isAgencyTemplate ? 'Ribbon / 3D Sphere' : 'Starburst'})
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="studio-offer-badge"
                type="text"
                maxLength={24}
                value={localOfferBadge}
                onChange={(e) => handleOfferBadgeInput(e.target.value)}
                placeholder="e.g. ADMISSIONS OPEN, 50% OFF, FREE DEMO"
                className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-blue-600 focus:outline-none"
              />
              {localOfferBadge && (
                <button
                  type="button"
                  onClick={() => handleOfferBadgeInput('')}
                  className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 hover:text-slate-800"
                  title="Clear badge"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1">
              {AGENCY_OFFER_PRESETS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => handleOfferBadgeInput(chip)}
                  className={`rounded-md border px-2 py-0.5 text-[10px] font-bold transition-colors ${
                    localOfferBadge.toUpperCase() === chip
                      ? 'border-amber-500 bg-amber-100 text-amber-950'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 3. Cutout Subject / Presenter Integration (Upload + Auto BG Removal + AI) */}
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900">
              <UserCheck className="h-3.5 w-3.5 text-blue-700" />
              Cutout Subject / Presenter
            </span>
            <button
              type="button"
              onClick={() => setAutoRemoveBg((prev) => !prev)}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                autoRemoveBg
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                  : 'border-slate-300 bg-slate-50 text-slate-600'
              }`}
              title="Automatically strip white or solid studio backgrounds"
            >
              <Eraser className="h-3 w-3" />
              {autoRemoveBg ? 'Auto Remove BG: ON' : 'Auto Remove BG: OFF'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="cursor-pointer inline-flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 hover:border-blue-600 hover:bg-blue-50/40 transition-colors whitespace-nowrap shrink-0">
              <Upload className="h-3.5 w-3.5 text-slate-600" />
              {rawSubjectUrl ? 'Replace Upload PNG/Photo' : 'Upload Subject PNG/Photo'}
              <input
                type="file"
                accept="image/*"
                onChange={handleCutoutFileUpload}
                className="hidden"
              />
            </label>

            <div className="flex items-center gap-1.5">
              <select
                value={presenterRole}
                onChange={(e) =>
                  setPresenterRole(e.target.value as (typeof PRESENTER_ROLES)[number]['id'])
                }
                aria-label="Studio presenter role"
                className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-2 text-[11px] font-semibold text-slate-800"
              >
                {PRESENTER_ROLES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void handleGeneratePresenterCutout()}
                disabled={generatingPresenter}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-2.5 py-2 text-[11px] font-semibold text-white hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0"
                title="Generate studio presenter visual"
              >
                {generatingPresenter ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                AI Presenter
              </button>
            </div>
          </div>

          {rawSubjectUrl && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className="h-11 w-11 rounded-md border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center"
                  style={{
                    backgroundImage:
                      'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)',
                    backgroundSize: '12px 12px',
                    backgroundPosition: '0 0, 0 6px, 6px -6px, -6px 0',
                    backgroundColor: '#ffffff',
                  }}
                >
                  {processingCutout ? (
                    <Loader2 className="h-4 w-4 animate-spin text-blue-700" />
                  ) : (
                    <img
                      src={processedSubjectUrl || rawSubjectUrl}
                      alt="Cutout subject preview"
                      crossOrigin="anonymous"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain"
                    />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-slate-900 truncate">
                    {processingCutout ? 'Removing solid background...' : 'Active Poster Subject'}
                  </p>
                  <p className="text-[10px] text-slate-500 truncate">
                    {autoRemoveBg
                      ? 'Transparent cutout blended onto curves'
                      : 'Original framed subject photo'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRawSubjectUrl('');
                  setProcessedSubjectUrl('');
                }}
                className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:text-red-700 shrink-0"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        {/* 4. Direct Custom AI Image Prompt, Unlimited Regeneration & 4-Artwork Gallery */}
        <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="brand-studio-ai-prompt"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900"
            >
              <Wand2 className="h-3.5 w-3.5 text-blue-700" />
              Custom AI Scene / Backdrop Prompt
            </label>
            <span className="text-[11px] font-medium text-slate-500">
              Unique seed every click
            </span>
          </div>

          <textarea
            id="brand-studio-ai-prompt"
            rows={2}
            value={localPrompt}
            onChange={(e) => {
              const nextVal = e.target.value;
              setLocalPrompt(nextVal);
              onCustomPromptChange?.(nextVal);
            }}
            placeholder="Describe any scene, product, lighting, or mood (e.g., Golden hour computer lab with students, or vibrant neon stock trading workspace)..."
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void handleGenerateAiImage(false)}
              disabled={generatingAiImage}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {generatingAiImage ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {generatingAiImage ? 'Generating AI Art...' : 'Generate New AI Image'}
            </button>

            <button
              type="button"
              onClick={() => void handleGenerateAiImage(true)}
              disabled={generatingAiImage}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              <Dices className="h-3.5 w-3.5 text-amber-700" />
              Surprise Me (New Template + Art)
            </button>
          </div>

          {aiGenError && (
            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5">
              {aiGenError}
            </p>
          )}

          {recentArtworks.length > 0 && (
            <div className="pt-1 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                <span>Recent Generated AI Artworks (Last {recentArtworks.length})</span>
                <span className="text-slate-400">Click to switch</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {recentArtworks.map((art, idx) => {
                  const isActive = localImageUrl === art.url;
                  return (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => handleSelectBackdropUrl(art.url)}
                      className={`group rounded-lg border overflow-hidden text-left transition-all ${
                        isActive
                          ? 'border-blue-700 ring-2 ring-blue-700/25 bg-white'
                          : 'border-slate-200 bg-white hover:border-blue-400'
                      }`}
                      title={`Switch to ${art.label}`}
                    >
                      <img
                        src={art.url}
                        alt={art.label}
                        crossOrigin="anonymous"
                        referrerPolicy="no-referrer"
                        className="h-12 w-full object-cover bg-slate-900"
                      />
                      <span className="block truncate px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                        #{idx + 1} {art.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Typography Pairing
            </label>
            <select
              value={typography}
              onChange={(e) => setTypography(e.target.value as TypographyPairing)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              {TYPOGRAPHY_OPTIONS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Badge Placement
            </label>
            <select
              value={badgePlacement}
              onChange={(e) => setBadgePlacement(e.target.value as BadgePlacement)}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              {BADGE_PLACEMENTS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Poster Headline
          </label>
          <input
            type="text"
            value={overlayText}
            onChange={(e) => setOverlayText(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Offer Subtext
          </label>
          <input
            type="text"
            value={overlaySubtext}
            onChange={(e) => setOverlaySubtext(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-semibold text-slate-700">
              Preset Backdrop Options
            </label>
            <button
              type="button"
              onClick={handleGenerateFreshProceduralArt}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:underline"
            >
              <Sparkles className="h-3 w-3" />
              Fresh Studio Art
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {PRESET_BACKDROPS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectBackdropUrl(item.url)}
                className="rounded-lg border border-slate-200 overflow-hidden text-left hover:border-blue-600 transition-colors"
              >
                <img
                  src={item.url}
                  alt={item.label}
                  referrerPolicy="no-referrer"
                  className="h-10 w-full object-cover bg-slate-900"
                />
                <span className="block truncate px-1.5 py-1 text-[11px] font-medium text-slate-700">
                  {item.label}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Text Color
            </label>
            <input
              type="color"
              value={textColor}
              onChange={(e) => setTextColor(e.target.value)}
              className="h-8 w-full cursor-pointer rounded border border-slate-300 bg-white p-0.5"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Accent Color
            </label>
            <input
              type="color"
              value={accentColor}
              onChange={(e) => setAccentColor(e.target.value)}
              className="h-8 w-full cursor-pointer rounded border border-slate-300 bg-white p-0.5"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Size ({Math.round(fontScale * 100)}%)
            </label>
            <input
              type="range"
              min="0.75"
              max="1.25"
              step="0.05"
              value={fontScale}
              onChange={(e) => setFontScale(Number(e.target.value))}
              className="w-full mt-1.5"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 pt-2">
          <button
            type="button"
            onClick={handleDownloadPng}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-800 transition-colors"
          >
            <Download className="h-4 w-4" />
            Download HD PNG
          </button>
          {onExportForSocial && (
            <button
              type="button"
              onClick={handleSendToAutopost}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <Send className="h-3.5 w-3.5" />
              Use in Auto-Post
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
