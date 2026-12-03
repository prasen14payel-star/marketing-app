import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Film,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Sliders,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  BusinessProfile,
  CommercialSceneSlide,
  CreativeEnhancements,
  CreativeFormatRatio,
  RealisticAdCastTheme,
  VideoMusicMood,
  VideoVisualStyle,
} from '../types';
import { VIDEO_STYLE_OPTIONS } from '../services/commercialScenes';
import { derivePromptTheme } from '../services/dynamicBackdropGenerator';
import {
  buildFourIllustratedCommercialScenes,
  generateDistinctIllustratedScene,
} from '../services/illustratedSceneGenerator';
import { startSynthAudio, type SynthSessionHandle } from '../services/synthAudioService';
import { JIT_DEFAULT_LOGO_URL } from '../services/storageService';

type CameraMotionMode =
  | 'auto'
  | 'gimbal-push'
  | 'ken-burns-out'
  | 'pan-horizontal'
  | 'rack-focus-drift'
  | 'dynamic-parallax';

const CAMERA_MOTION_OPTIONS: ReadonlyArray<{ id: CameraMotionMode; label: string }> = [
  { id: 'auto', label: 'Auto Vary' },
  { id: 'gimbal-push', label: 'Gimbal Push-In' },
  { id: 'ken-burns-out', label: 'Pull Back' },
  { id: 'pan-horizontal', label: 'Lateral Pan' },
  { id: 'rack-focus-drift', label: 'Handheld Drift' },
  { id: 'dynamic-parallax', label: 'Parallax' },
];

const MOTION_ROTATION: ReadonlyArray<Exclude<CameraMotionMode, 'auto'>> = [
  'gimbal-push',
  'pan-horizontal',
  'rack-focus-drift',
  'ken-burns-out',
  'dynamic-parallax',
];

interface SceneSegment {
  sceneIdx: number;
  kicker: string;
  label: string;
  start: number;
  end: number;
}

const FOUR_SCENE_SEGMENTS: ReadonlyArray<SceneSegment> = [
  {
    sceneIdx: 0,
    kicker: 'Scene 1 · Hook',
    label: 'Everyday Utility & Setup',
    start: 0,
    end: 0.24,
  },
  {
    sceneIdx: 1,
    kicker: 'Scene 2 · Moment',
    label: 'Human & Mascot Reaction',
    start: 0.24,
    end: 0.49,
  },
  {
    sceneIdx: 2,
    kicker: 'Scene 3 · Solution',
    label: 'Teacher & Live Classroom',
    start: 0.49,
    end: 0.74,
  },
  {
    sceneIdx: 3,
    kicker: 'Scene 4 · Success & Outro',
    label: 'Achiever & Brand End-Card',
    start: 0.74,
    end: 1,
  },
];

function darkenHex(hex: string, factor = 0.45): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(clean)) return '#0f172a';
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * factor));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * factor));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * factor));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b
    .toString(16)
    .padStart(2, '0')}`;
}

interface PromoVideoCanvasProps {
  business: BusinessProfile;
  imageUrl: string;
  scenes?: CommercialSceneSlide[];
  adCastTheme?: RealisticAdCastTheme;
  videoStyle?: VideoVisualStyle;
  onVideoStyleChange?: (style: VideoVisualStyle) => void;
  headline: string;
  bullets: string[];
  cta: string;
  aspect?: CreativeFormatRatio;
  enhancements?: CreativeEnhancements;
  durationSeconds?: number;
  customPrompt?: string;
  storyBody?: string;
  generationSeed?: number;
  onShuffleMotion?: () => void;
}

export function PromoVideoCanvas({
  business,
  imageUrl,
  scenes,
  adCastTheme = 'all-in-one',
  videoStyle,
  onVideoStyleChange,
  headline,
  bullets,
  cta,
  aspect,
  enhancements,
  durationSeconds,
  customPrompt,
  storyBody,
  generationSeed = 0,
  onShuffleMotion,
}: PromoVideoCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sceneUrlCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const logoImageRef = useRef<HTMLImageElement | null>(null);
  const featureImageRef = useRef<HTMLImageElement | null>(null);
  const previewAudioRef = useRef<SynthSessionHandle | null>(null);
  const exportTimerRef = useRef<number | null>(null);
  const exportRecorderRef = useRef<MediaRecorder | null>(null);
  const exportSynthRef = useRef<SynthSessionHandle | null>(null);

  const safeDuration = Math.min(
    60,
    Math.max(3, Math.round(durationSeconds ?? enhancements?.videoDurationSeconds ?? 15))
  );
  const DURATION_MS = safeDuration * 1000;

  const [isPlaying, setIsPlaying] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [previewAudioOn, setPreviewAudioOn] = useState(false);
  const [progressDisplay, setProgressDisplay] = useState(0);
  const [localSeed, setLocalSeed] = useState<number>(generationSeed || 101);
  const [motionOverride, setMotionOverride] = useState<CameraMotionMode>('auto');
  const [internalStyle, setInternalStyle] = useState<VideoVisualStyle>(
    videoStyle || enhancements?.videoStyle || 'cinematic-full-frame'
  );
  const [, setImagesLoadedTick] = useState(0);

  const activeStyle: VideoVisualStyle =
    videoStyle || enhancements?.videoStyle || internalStyle;

  useEffect(() => {
    if (videoStyle) {
      setInternalStyle(videoStyle);
    } else if (enhancements?.videoStyle) {
      setInternalStyle(enhancements.videoStyle);
    }
  }, [videoStyle, enhancements?.videoStyle]);

  const isPlayingRef = useRef(isPlaying);
  const isRecordingRef = useRef(isRecording);
  const progressRef = useRef(0);
  const lastUiProgressRef = useRef(0);
  const startTimeRef = useRef<number>(performance.now());

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    isRecordingRef.current = isRecording;
  }, [isRecording]);

  useEffect(() => {
    if (generationSeed && generationSeed > 0) {
      setLocalSeed(generationSeed);
      startTimeRef.current = performance.now();
      progressRef.current = 0;
      lastUiProgressRef.current = 0;
      setProgressDisplay(0);
    }
  }, [generationSeed]);

  useEffect(() => {
    startTimeRef.current = performance.now();
    progressRef.current = 0;
    lastUiProgressRef.current = 0;
    setProgressDisplay(0);
  }, [safeDuration]);

  const activeRatio: CreativeFormatRatio = enhancements?.aspectRatio || aspect || '9:16';
  const activeMood: VideoMusicMood = enhancements?.musicMood || 'Upbeat Corporate';
  const W = 1080;
  const H = activeRatio === '9:16' ? 1920 : 1080;

  // Guarantee 4 completely distinct scene visuals even if scenes prop is omitted or has duplicate URLs
  const effectiveScenes = useMemo<CommercialSceneSlide[]>(() => {
    const fallbackFour = buildFourIllustratedCommercialScenes({
      topic: headline || business.name,
      customPrompt,
      businessName: business.name,
      category: business.category,
      brandColor: business.brandColor,
      adCastTheme,
      aspectRatio: activeRatio,
      variationSeed: localSeed,
    });

    if (!scenes || scenes.length === 0) {
      return fallbackFour;
    }

    const seenUrls = new Set<string>();
    return [0, 1, 2, 3].map((idx) => {
      const provided = scenes[idx];
      const baseFallback = fallbackFour[idx];
      if (provided && provided.imageUrl && !seenUrls.has(provided.imageUrl)) {
        seenUrls.add(provided.imageUrl);
        return provided;
      }
      // Replace duplicate or missing image slot with unique procedural illustrated visual
      const freshUrl = generateDistinctIllustratedScene({
        sceneNumber: idx + 1,
        role: baseFallback.role,
        adCastTheme,
        topic: headline || business.name,
        customPrompt,
        brandColor: business.brandColor,
        aspectRatio: activeRatio,
        variationSeed: localSeed + idx * 31,
      });
      seenUrls.add(freshUrl);
      return {
        ...baseFallback,
        ...(provided || {}),
        imageUrl: freshUrl || baseFallback.imageUrl,
      };
    });
  }, [
    scenes,
    headline,
    business.name,
    business.category,
    business.brandColor,
    customPrompt,
    adCastTheme,
    activeRatio,
    localSeed,
  ]);

  const promptTheme = useMemo(
    () =>
      derivePromptTheme({
        topic: headline,
        customPrompt,
        category: business.category,
        brandColor: business.brandColor,
        seed: localSeed,
      }),
    [headline, customPrompt, business.category, business.brandColor, localSeed]
  );

  useEffect(() => {
    return () => {
      if (exportTimerRef.current !== null) {
        window.clearTimeout(exportTimerRef.current);
      }
      if (exportRecorderRef.current && exportRecorderRef.current.state !== 'inactive') {
        try {
          exportRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      exportSynthRef.current?.stop();
    };
  }, []);

  // Preload all 4 distinct scene images + optional poster imageUrl into cache keyed by exact URL
  useEffect(() => {
    const urls = effectiveScenes.map((s) => s.imageUrl).filter(Boolean);
    if (imageUrl) urls.push(imageUrl);

    urls.forEach((url) => {
      if (sceneUrlCacheRef.current.has(url)) return;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        sceneUrlCacheRef.current.set(url, img);
        setImagesLoadedTick((n) => n + 1);
      };
      img.src = url;
    });
  }, [effectiveScenes, imageUrl]);

  useEffect(() => {
    logoImageRef.current = null;
    const logoSrc = business.logoDataUrl || JIT_DEFAULT_LOGO_URL;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      logoImageRef.current = img;
    };
    img.src = logoSrc;
  }, [business.logoDataUrl]);

  useEffect(() => {
    featureImageRef.current = null;
    if (enhancements?.featureImageUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        featureImageRef.current = img;
      };
      img.src = enhancements.featureImageUrl;
    }
  }, [enhancements?.featureImageUrl]);

  useEffect(() => {
    previewAudioRef.current?.stop();
    previewAudioRef.current = null;

    if (previewAudioOn && isPlaying && activeMood !== 'Mute' && !isRecording) {
      previewAudioRef.current = startSynthAudio(activeMood, {
        outputToSpeakers: true,
        createMediaStream: false,
      });
    }

    return () => {
      previewAudioRef.current?.stop();
      previewAudioRef.current = null;
    };
  }, [previewAudioOn, isPlaying, activeMood, isRecording]);

  useEffect(() => {
    let rafId = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    function wrap(
      context: CanvasRenderingContext2D,
      text: string,
      maxWidth: number
    ): string[] {
      const words = text.trim().split(/\s+/).filter(Boolean);
      const out: string[] = [];
      let line = '';
      for (const word of words) {
        const next = line ? `${line} ${word}` : word;
        if (context.measureText(next).width > maxWidth && line) {
          out.push(line);
          line = word;
        } else {
          line = next;
        }
      }
      if (line) out.push(line);
      return out;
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
      context.lineWidth = 2.2;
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

    function drawAnimatedStarburstBadge(
      context: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      label: string,
      elapsedMs: number,
      accentA: string,
      accentB: string
    ) {
      const popT = Math.min(1, (elapsedMs % DURATION_MS) / 480);
      const bounceScale =
        popT < 0.7 ? (popT / 0.7) * 1.14 : 1.14 - ((popT - 0.7) / 0.3) * 0.14;
      const idleWiggle = Math.sin(elapsedMs * 0.0045) * 0.04;

      context.save();
      context.translate(cx, cy);
      context.scale(bounceScale, bounceScale);
      context.rotate(-0.12 + idleWiggle);

      const points = 16;
      const outerR = 96;
      const innerR = 78;
      context.shadowColor = 'rgba(0, 0, 0, 0.35)';
      context.shadowBlur = 18;
      context.shadowOffsetY = 6;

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
      grad.addColorStop(0, accentA);
      grad.addColorStop(0.55, '#ef4444');
      grad.addColorStop(1, accentB);
      context.fillStyle = grad;
      context.fill();

      context.shadowBlur = 0;
      context.shadowOffsetY = 0;
      context.lineWidth = 4;
      context.strokeStyle = '#fef08a';
      context.stroke();

      context.fillStyle = '#ffffff';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      const words = label.trim().toUpperCase().split(/\s+/);
      if (words.length >= 2 && label.length > 9) {
        context.font = '800 20px "Plus Jakarta Sans", sans-serif';
        const mid = Math.ceil(words.length / 2);
        context.fillText(words.slice(0, mid).join(' '), 0, -12);
        context.fillText(words.slice(mid).join(' '), 0, 13);
      } else {
        context.font =
          label.length > 9
            ? '800 19px "Plus Jakarta Sans", sans-serif'
            : '800 24px "Plus Jakarta Sans", sans-serif';
        context.fillText(label.toUpperCase(), 0, 0);
      }
      context.restore();
    }

    function computeCameraTransform(
      mode: Exclude<CameraMotionMode, 'auto'>,
      localT: number,
      elapsedMs: number,
      seedVal: number,
      snapPop = false
    ) {
      const dir = seedVal % 2 === 0 ? 1 : -1;
      const driftX = Math.sin(elapsedMs * 0.0017) * 5;
      const driftY = Math.cos(elapsedMs * 0.0013) * 4;

      if (snapPop) {
        // Fast punchy Reels/Shorts pop cut zoom-in ease-out
        const snapT = Math.min(1, localT / 0.18);
        const snapScale = 1.18 - snapT * 0.15 + localT * 0.04;
        return {
          zoom: snapScale,
          panX: (0.5 - localT) * 28 * dir + driftX,
          panY: driftY,
        };
      }

      switch (mode) {
        case 'ken-burns-out':
          return {
            zoom: 1.14 - localT * 0.12,
            panX: (localT - 0.5) * 16 * dir + driftX,
            panY: (localT - 0.5) * 10 + driftY,
          };
        case 'pan-horizontal':
          return {
            zoom: 1.12,
            panX: (0.5 - localT) * 68 * dir + driftX * 0.5,
            panY: driftY,
          };
        case 'rack-focus-drift':
          return {
            zoom: 1.06 + Math.sin(localT * Math.PI) * 0.07,
            panX: Math.sin(localT * Math.PI) * 16 * dir + driftX,
            panY: Math.cos(localT * Math.PI) * 12 + driftY,
          };
        case 'dynamic-parallax':
          return {
            zoom: 1.07 + Math.sin(localT * Math.PI) * 0.07,
            panX: Math.cos(localT * Math.PI) * 24 * dir + driftX,
            panY: Math.sin(localT * Math.PI * 0.8) * 18 + driftY,
          };
        case 'gimbal-push':
        default:
          return {
            zoom: 1.0 + localT * 0.12,
            panX: (localT - 0.5) * 14 * dir + driftX,
            panY: (0.5 - localT) * 10 + driftY,
          };
      }
    }

    function drawCoverIntoBox(
      context: CanvasRenderingContext2D,
      img: HTMLImageElement | null,
      bx: number,
      by: number,
      bw: number,
      bh: number,
      zoom: number,
      panX: number,
      panY: number,
      alpha = 1
    ) {
      if (!img) return;
      context.save();
      context.globalAlpha = alpha;
      context.beginPath();
      context.rect(bx, by, bw, bh);
      context.clip();
      const scale = Math.max(bw / img.width, bh / img.height) * zoom;
      const dw = img.width * scale;
      const dh = img.height * scale;
      context.drawImage(img, bx + (bw - dw) / 2 + panX, by + (bh - dh) / 2 + panY, dw, dh);
      context.restore();
    }

    function drawTopSegmentedBars(
      context: CanvasRenderingContext2D,
      t: number,
      activeSceneIndex: number,
      pad: number,
      accent: string
    ) {
      const barW = W - pad * 2;
      const segGap = 8;
      const totalGaps = (FOUR_SCENE_SEGMENTS.length - 1) * segGap;
      const usableBarW = barW - totalGaps;
      let cursorX = pad;
      for (let i = 0; i < FOUR_SCENE_SEGMENTS.length; i++) {
        const seg = FOUR_SCENE_SEGMENTS[i];
        const segW = usableBarW * (seg.end - seg.start);
        context.fillStyle = 'rgba(255,255,255,0.42)';
        context.beginPath();
        context.roundRect(cursorX, 26, segW, 8, 4);
        context.fill();

        const segFill =
          t >= seg.end ? 1 : t <= seg.start ? 0 : (t - seg.start) / (seg.end - seg.start);
        if (segFill > 0) {
          context.fillStyle = i === activeSceneIndex ? accent : '#ffffff';
          context.beginPath();
          context.roundRect(cursorX, 26, Math.max(4, segW * segFill), 8, 4);
          context.fill();
        }
        cursorX += segW + segGap;
      }
    }

    function drawFloatingBrandPill(
      context: CanvasRenderingContext2D,
      pad: number,
      yPos: number
    ) {
      const pillH = 74;
      const textW = Math.min(440, business.name.length * 16 + 110);
      context.save();
      context.shadowColor = 'rgba(15, 23, 42, 0.22)';
      context.shadowBlur = 16;
      context.shadowOffsetY = 6;
      context.fillStyle = 'rgba(255, 255, 255, 0.94)';
      context.beginPath();
      context.roundRect(pad, yPos, textW, pillH, 18);
      context.fill();
      context.restore();

      if (logoImageRef.current) {
        context.drawImage(logoImageRef.current, pad + 10, yPos + 9, 56, 56);
      }

      const tx = logoImageRef.current ? pad + 78 : pad + 18;
      context.fillStyle = '#0f172a';
      context.font = '800 24px "Plus Jakarta Sans", sans-serif';
      context.fillText(business.name.slice(0, 24), tx, yPos + 34);
      context.fillStyle = '#475569';
      context.font = '600 17px "DM Sans", sans-serif';
      context.fillText(business.category.slice(0, 30), tx, yPos + 57);
    }

    function drawPersistentFooter(
      context: CanvasRenderingContext2D,
      pad: number,
      footerH: number,
      accent: string,
      websiteHandle: string
    ) {
      context.fillStyle = 'rgba(15, 23, 42, 0.96)';
      context.fillRect(0, H - footerH, W, footerH);
      context.fillStyle = accent;
      context.fillRect(0, H - footerH, W, 5);

      const phoneNum = business.whatsappNumber || business.contactPhone;
      context.fillStyle = '#ffffff';
      context.font = '700 28px "Plus Jakarta Sans", sans-serif';
      context.fillText(`WhatsApp / Call: ${phoneNum}`, pad, H - footerH + 48);
      context.fillStyle = '#cbd5e1';
      context.font = '500 22px "DM Sans", sans-serif';
      context.fillText(business.address.slice(0, 56), pad, H - footerH + 84);

      if (websiteHandle) {
        drawGlobeIcon(context, pad + 12, H - footerH + 118, 10, '#93c5fd');
        context.fillStyle = '#93c5fd';
        context.font = '600 21px "DM Sans", sans-serif';
        context.fillText(websiteHandle.slice(0, 50), pad + 32, H - footerH + 125);
      }
    }

    function drawBrandEndCardContent(
      context: CanvasRenderingContext2D,
      pad: number,
      footerH: number,
      accent: string,
      customCtaLabel: string,
      elapsedMs: number,
      alpha: number
    ) {
      context.save();
      context.globalAlpha = alpha;
      const topStart = activeRatio === '9:16' ? H * 0.2 : H * 0.16;

      if (logoImageRef.current) {
        const lSize = 110;
        context.fillStyle = '#ffffff';
        context.shadowColor = 'rgba(0,0,0,0.35)';
        context.shadowBlur = 22;
        context.beginPath();
        context.roundRect(W / 2 - lSize / 2, topStart, lSize, lSize, 24);
        context.fill();
        context.shadowBlur = 0;
        context.drawImage(
          logoImageRef.current,
          W / 2 - lSize / 2 + 11,
          topStart + 11,
          lSize - 22,
          lSize - 22
        );
      }

      const boxY = topStart + (logoImageRef.current ? 140 : 16);
      const boxH = activeRatio === '9:16' ? 320 : 240;
      context.fillStyle = 'rgba(255, 255, 255, 0.96)';
      context.shadowColor = 'rgba(15, 23, 42, 0.35)';
      context.shadowBlur = 32;
      context.beginPath();
      context.roundRect(pad, boxY, W - pad * 2, boxH, 26);
      context.fill();
      context.shadowBlur = 0;
      context.strokeStyle = accent;
      context.lineWidth = 5;
      context.stroke();

      context.textAlign = 'center';
      context.fillStyle = accent;
      context.font = '800 22px "Plus Jakarta Sans", sans-serif';
      context.fillText(business.name.toUpperCase().slice(0, 32), W / 2, boxY + 46);

      context.fillStyle = '#0f172a';
      context.font = `800 ${activeRatio === '9:16' ? 42 : 34}px "Plus Jakarta Sans", sans-serif`;
      const outroHeadLines = wrap(
        context,
        headline || cta || `Join ${business.name} Today!`,
        W - pad * 2 - 64
      ).slice(0, 3);
      let oy = boxY + 102;
      for (const ol of outroHeadLines) {
        context.fillText(ol, W / 2, oy);
        oy += activeRatio === '9:16' ? 52 : 42;
      }

      context.fillStyle = '#334155';
      context.font = '600 24px "DM Sans", sans-serif';
      const ctaSub = wrap(
        context,
        cta || `Call or WhatsApp ${business.whatsappNumber || business.contactPhone}`,
        W - pad * 2 - 72
      ).slice(0, 1);
      if (ctaSub[0]) {
        context.fillText(ctaSub[0], W / 2, boxY + boxH - 36);
      }
      context.textAlign = 'left';

      // Pulsing Commercial CTA Button
      const buttonText = (customCtaLabel || 'Enroll Now').toUpperCase() + '  →';
      const pulse = 1 + 0.045 * Math.sin(elapsedMs * 0.0085);
      const btnW = Math.min(W - pad * 2, 500);
      const btnH = 82;
      const btnCx = W / 2;
      const btnCy = Math.min(H - footerH - 72, boxY + boxH + 74);

      context.save();
      context.translate(btnCx, btnCy);
      context.scale(pulse, pulse);
      context.shadowColor = 'rgba(234, 88, 12, 0.45)';
      context.shadowBlur = 22;
      context.shadowOffsetY = 8;

      const ctaGrad = context.createLinearGradient(-btnW / 2, -btnH / 2, btnW / 2, btnH / 2);
      ctaGrad.addColorStop(0, accent);
      ctaGrad.addColorStop(1, '#ea580c');
      context.fillStyle = ctaGrad;
      context.beginPath();
      context.roundRect(-btnW / 2, -btnH / 2, btnW, btnH, 20);
      context.fill();

      context.shadowBlur = 0;
      context.shadowOffsetY = 0;
      context.fillStyle = '#ffffff';
      context.font = '800 30px "Plus Jakarta Sans", sans-serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(buttonText, 0, 2);
      context.restore();
      context.restore();
    }

    function renderFrame(elapsedMs: number) {
      if (!ctx) return;

      const t = isRecordingRef.current
        ? Math.min(0.9999, Math.max(0, elapsedMs / DURATION_MS))
        : (Math.max(0, elapsedMs) % DURATION_MS) / DURATION_MS;

      progressRef.current = t;
      if (Math.abs(t - lastUiProgressRef.current) > 0.008 || !isPlayingRef.current) {
        lastUiProgressRef.current = t;
        setProgressDisplay(t);
      }

      const activeSceneIndex = Math.max(
        0,
        FOUR_SCENE_SEGMENTS.findIndex((seg, idx) =>
          idx === FOUR_SCENE_SEGMENTS.length - 1
            ? t >= seg.start
            : t >= seg.start && t < seg.end
        )
      );
      const activeScene = FOUR_SCENE_SEGMENTS[activeSceneIndex];
      const segSpan = Math.max(0.01, activeScene.end - activeScene.start);
      const localT = Math.min(1, Math.max(0, (t - activeScene.start) / segSpan));

      const activeCameraMode: Exclude<CameraMotionMode, 'auto'> =
        motionOverride !== 'auto'
          ? motionOverride
          : MOTION_ROTATION[(Math.abs(localSeed) + activeSceneIndex) % MOTION_ROTATION.length];

      const cam = computeCameraTransform(
        activeCameraMode,
        localT,
        elapsedMs,
        localSeed + activeSceneIndex,
        activeStyle === 'reels-pop-cut'
      );

      const getSceneImage = (idx: number): HTMLImageElement | null => {
        const slide = effectiveScenes[idx];
        if (!slide?.imageUrl) return null;
        return sceneUrlCacheRef.current.get(slide.imageUrl) || null;
      };

      const activeImg = getSceneImage(activeSceneIndex);
      const prevImg = activeSceneIndex > 0 ? getSceneImage(activeSceneIndex - 1) : null;

      const pad = 56;
      const accent = business.brandColor || promptTheme.accentColor || '#2563eb';
      const darkAccent = darkenHex(accent, 0.55);
      const customHighlights = (enhancements?.highlights ?? [])
        .map((h) => h.trim())
        .filter(Boolean)
        .slice(0, 3);
      const offerBadgeText = enhancements?.offerBadge?.trim() || '';
      const customCtaLabel = enhancements?.ctaLabel?.trim() || '';
      const websiteHandle = enhancements?.websiteHandle?.trim() || '';
      const footerH = websiteHandle ? 148 : 116;

      const slideMeta = effectiveScenes[activeSceneIndex];
      const sceneHeadline =
        activeSceneIndex === 0
          ? headline || slideMeta?.lowerThirdCaption || activeScene.label
          : activeSceneIndex === 1
          ? slideMeta?.lowerThirdCaption ||
            (storyBody ? storyBody.split(/[.!?।]/)[0] : '') ||
            'Relatable skills that spark real growth'
          : activeSceneIndex === 2
          ? customHighlights[0] ||
            bullets[0] ||
            slideMeta?.lowerThirdCaption ||
            'Hands-on guidance in a smart classroom'
          : slideMeta?.lowerThirdCaption || `Join ${business.name} Today`;

      const sceneSubline =
        activeSceneIndex === 0
          ? slideMeta?.title || 'Practical Skills · Modern Careers'
          : activeSceneIndex === 1
          ? customHighlights[0] || bullets[0] || `Designed for ${business.category}`
          : activeSceneIndex === 2
          ? customHighlights[1] || bullets[1] || 'Live Labs · Personal Mentorship'
          : `Call / WhatsApp: ${business.whatsappNumber || business.contactPhone}`;

      const isEndCard = t >= 0.87;
      const endCardAlpha = Math.min(1, Math.max(0, (t - 0.86) / 0.06));
      const enterEase = Math.min(1, localT * 4.5);
      const slideUp = (1 - enterEase) * 28;

      // Clear background brightly
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, W, H);

      // =========================================================================
      // LAYOUT 1: CINEMATIC FULL-FRAME COMMERCIAL (100% Bright Full-Screen + TV Lower-Third)
      // =========================================================================
      if (activeStyle === 'cinematic-full-frame') {
        if (activeSceneIndex > 0 && prevImg && localT < 0.14) {
          drawCoverIntoBox(ctx, prevImg, 0, 0, W, H, 1.1, 0, 0, 1);
          drawCoverIntoBox(
            ctx,
            activeImg,
            0,
            0,
            W,
            H,
            cam.zoom,
            cam.panX,
            cam.panY,
            Math.min(1, localT / 0.14)
          );
        } else {
          drawCoverIntoBox(ctx, activeImg, 0, 0, W, H, cam.zoom, cam.panX, cam.panY, 1);
        }

        // Bottom-only subtle readability scrim starting below 64% so top/center stays 100% bright
        const bottomScrim = ctx.createLinearGradient(0, H * 0.62, 0, H);
        bottomScrim.addColorStop(0, 'rgba(15, 23, 42, 0)');
        bottomScrim.addColorStop(0.55, 'rgba(15, 23, 42, 0.45)');
        bottomScrim.addColorStop(1, 'rgba(15, 23, 42, 0.88)');
        ctx.fillStyle = bottomScrim;
        ctx.fillRect(0, H * 0.62, W, H * 0.38);

        drawTopSegmentedBars(ctx, t, activeSceneIndex, pad, accent);
        drawFloatingBrandPill(ctx, pad, 56);

        if (!isEndCard) {
          // Clean Crisp White Broadcast Lower-Third Caption Bar
          ctx.save();
          ctx.globalAlpha = enterEase;
          const cardH = activeRatio === '9:16' ? 215 : 185;
          const cardY = H - footerH - cardH - 28 + slideUp;
          ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
          ctx.shadowBlur = 24;
          ctx.shadowOffsetY = 8;
          ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
          ctx.beginPath();
          ctx.roundRect(pad, cardY, W - pad * 2, cardH, 20);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.shadowOffsetY = 0;

          // Colored left accent tab
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.roundRect(pad + 20, cardY + 22, 9, cardH - 44, 5);
          ctx.fill();

          ctx.fillStyle = accent;
          ctx.font = '800 20px "Plus Jakarta Sans", sans-serif';
          ctx.fillText(activeScene.kicker.toUpperCase(), pad + 46, cardY + 46);

          ctx.fillStyle = '#0f172a';
          ctx.font = `800 ${activeRatio === '9:16' ? 35 : 30}px "Plus Jakarta Sans", sans-serif`;
          const cLines = wrap(ctx, sceneHeadline, W - pad * 2 - 76).slice(0, 2);
          let cy = cardY + 94;
          for (const cl of cLines) {
            ctx.fillText(cl, pad + 46, cy);
            cy += activeRatio === '9:16' ? 44 : 38;
          }

          ctx.fillStyle = '#475569';
          ctx.font = '600 22px "DM Sans", sans-serif';
          ctx.fillText(sceneSubline.slice(0, 48), pad + 46, cardY + cardH - 24);
          ctx.restore();
        } else {
          ctx.fillStyle = `rgba(15, 23, 42, ${endCardAlpha * 0.55})`;
          ctx.fillRect(0, 0, W, H);
          drawBrandEndCardContent(
            ctx,
            pad,
            footerH,
            accent,
            customCtaLabel,
            elapsedMs,
            endCardAlpha
          );
        }

        drawPersistentFooter(ctx, pad, footerH, accent, websiteHandle);

        // =========================================================================
        // LAYOUT 2: SPLIT-SCREEN STORYTELLER (Top/Left 62% Bright Visual + Bottom/Right Vibrant Brand Card)
        // =========================================================================
      } else if (activeStyle === 'split-screen-storyteller') {
        if (activeRatio === '9:16') {
          const splitY = Math.round(H * 0.6); // 1152px top visual stage
          // Top 60% Bright Unfiltered Visual
          if (activeSceneIndex > 0 && prevImg && localT < 0.14) {
            drawCoverIntoBox(ctx, prevImg, 0, 0, W, splitY, 1.08, 0, 0, 1);
            drawCoverIntoBox(
              ctx,
              activeImg,
              0,
              0,
              W,
              splitY,
              cam.zoom,
              cam.panX,
              cam.panY,
              Math.min(1, localT / 0.14)
            );
          } else {
            drawCoverIntoBox(ctx, activeImg, 0, 0, W, splitY, cam.zoom, cam.panX, cam.panY, 1);
          }

          // Bottom 40% Solid Vibrant Brand Card
          const panelGrad = ctx.createLinearGradient(0, splitY, W, H);
          panelGrad.addColorStop(0, accent);
          panelGrad.addColorStop(1, darkAccent);
          ctx.fillStyle = panelGrad;
          ctx.fillRect(0, splitY, W, H - splitY);

          // Crisp bright divider accent line
          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(0, splitY, W, 10);

          drawTopSegmentedBars(ctx, t, activeSceneIndex, pad, '#fbbf24');
          drawFloatingBrandPill(ctx, pad, 56);

          ctx.save();
          ctx.globalAlpha = enterEase;
          // Kicker sticker badge inside vibrant brand panel
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.roundRect(pad, splitY + 46 + slideUp, 280, 42, 21);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.font = '800 20px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(activeScene.kicker.toUpperCase(), pad + 140, splitY + 74 + slideUp);
          ctx.textAlign = 'left';

          // Bold white kinetic headline
          ctx.fillStyle = '#ffffff';
          ctx.font = '800 48px "Plus Jakarta Sans", sans-serif';
          const hLines = wrap(ctx, isEndCard ? headline : sceneHeadline, W - pad * 2).slice(0, 3);
          let hy = splitY + 150 + slideUp;
          for (const hl of hLines) {
            ctx.fillText(hl, pad, hy);
            hy += 60;
          }

          // Supporting pill/sticker highlight + CTA Pill
          ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
          ctx.beginPath();
          ctx.roundRect(pad, splitY + 355 + slideUp, W - pad * 2, 74, 16);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.font = '700 26px "DM Sans", sans-serif';
          ctx.fillText(
            (isEndCard ? cta : sceneSubline).slice(0, 46),
            pad + 24,
            splitY + 402 + slideUp
          );

          // Bottom CTA Action Bar
          const pulse = 1 + 0.03 * Math.sin(elapsedMs * 0.008);
          ctx.save();
          ctx.translate(W / 2, splitY + 505);
          ctx.scale(pulse, pulse);
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.roundRect(-(W - pad * 2) / 2, -38, W - pad * 2, 76, 18);
          ctx.fill();
          ctx.fillStyle = accent;
          ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(
            `${(customCtaLabel || 'Enroll Now').toUpperCase()}  ·  ${
              business.whatsappNumber || business.contactPhone
            }`,
            0,
            2
          );
          ctx.restore();
          ctx.restore();
        } else {
          // 1:1 Square: Left 58% Bright Scene Visual + Right 42% Vibrant Brand Panel
          const splitX = Math.round(W * 0.58);
          const stageH = H - footerH;
          if (activeSceneIndex > 0 && prevImg && localT < 0.14) {
            drawCoverIntoBox(ctx, prevImg, 0, 0, splitX, stageH, 1.08, 0, 0, 1);
            drawCoverIntoBox(
              ctx,
              activeImg,
              0,
              0,
              splitX,
              stageH,
              cam.zoom,
              cam.panX,
              cam.panY,
              Math.min(1, localT / 0.14)
            );
          } else {
            drawCoverIntoBox(ctx, activeImg, 0, 0, splitX, stageH, cam.zoom, cam.panX, cam.panY, 1);
          }

          const panelGrad = ctx.createLinearGradient(splitX, 0, W, stageH);
          panelGrad.addColorStop(0, accent);
          panelGrad.addColorStop(1, darkAccent);
          ctx.fillStyle = panelGrad;
          ctx.fillRect(splitX, 0, W - splitX, stageH);

          ctx.fillStyle = '#fbbf24';
          ctx.fillRect(splitX, 0, 8, stageH);

          drawTopSegmentedBars(ctx, t, activeSceneIndex, pad, '#fbbf24');
          drawFloatingBrandPill(ctx, 28, 56);

          ctx.save();
          ctx.globalAlpha = enterEase;
          const rx = splitX + 34;
          const rw = W - splitX - 68;

          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.roundRect(rx, 110 + slideUp, 240, 38, 19);
          ctx.fill();
          ctx.fillStyle = '#0f172a';
          ctx.font = '800 18px "Plus Jakarta Sans", sans-serif';
          ctx.fillText(activeScene.kicker.toUpperCase(), rx + 20, 136 + slideUp);

          ctx.fillStyle = '#ffffff';
          ctx.font = '800 38px "Plus Jakarta Sans", sans-serif';
          const rLines = wrap(ctx, isEndCard ? headline : sceneHeadline, rw).slice(0, 4);
          let ry = 205 + slideUp;
          for (const rl of rLines) {
            ctx.fillText(rl, rx, ry);
            ry += 48;
          }

          ctx.fillStyle = '#fef08a';
          ctx.font = '600 23px "DM Sans", sans-serif';
          const sLines = wrap(ctx, isEndCard ? cta : sceneSubline, rw).slice(0, 3);
          let sy = ry + 32;
          for (const sl of sLines) {
            ctx.fillText(sl, rx, sy);
            sy += 32;
          }

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.roundRect(rx, stageH - 110, rw, 68, 16);
          ctx.fill();
          ctx.fillStyle = accent;
          ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(
            `${(customCtaLabel || 'Enroll Now').toUpperCase()} →`,
            rx + rw / 2,
            stageH - 68
          );
          ctx.textAlign = 'left';
          ctx.restore();
        }

        drawPersistentFooter(ctx, pad, footerH, '#fbbf24', websiteHandle);

        // =========================================================================
        // LAYOUT 3: DYNAMIC REELS / SHORTS POP-CUT (Snap Zoom Cuts + Floating White/Gold Pill Captions)
        // =========================================================================
      } else if (activeStyle === 'reels-pop-cut') {
        // 100% Bright crisp photo with snappy pop zoom cuts
        drawCoverIntoBox(ctx, activeImg, 0, 0, W, H, cam.zoom, cam.panX, cam.panY, 1);

        drawTopSegmentedBars(ctx, t, activeSceneIndex, pad, '#f59e0b');
        drawFloatingBrandPill(ctx, pad, 56);

        if (!isEndCard) {
          // Floating White & Gold Pill Captions in lower-center viral Reels style
          const centerY = activeRatio === '9:16' ? H * 0.67 : H * 0.58;
          const pop = Math.min(1, localT * 6);
          const pillScale = 0.85 + pop * 0.15;

          ctx.save();
          ctx.translate(W / 2, centerY);
          ctx.scale(pillScale, pillScale);

          // Gold accent kicker pill
          const goldText = (offerBadgeText || activeScene.kicker).toUpperCase().slice(0, 26);
          ctx.save();
          ctx.rotate(-0.025);
          ctx.fillStyle = '#f59e0b';
          ctx.shadowColor = 'rgba(0,0,0,0.28)';
          ctx.shadowBlur = 16;
          ctx.beginPath();
          ctx.roundRect(-210, -108, 420, 50, 25);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#0f172a';
          ctx.font = '800 22px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(goldText, 0, -83);
          ctx.restore();

          // Pure White Floating Main Caption Pill Card
          ctx.font = `800 ${activeRatio === '9:16' ? 38 : 32}px "Plus Jakarta Sans", sans-serif`;
          const pLines = wrap(ctx, sceneHeadline, W - 180).slice(0, 2);
          const pillBoxH = pLines.length === 2 ? 140 : 88;
          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = 'rgba(15, 23, 42, 0.32)';
          ctx.shadowBlur = 24;
          ctx.shadowOffsetY = 8;
          ctx.beginPath();
          ctx.roundRect(-(W - 120) / 2, -46, W - 120, pillBoxH, 26);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.shadowOffsetY = 0;

          ctx.fillStyle = '#0f172a';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          if (pLines.length === 2) {
            ctx.fillText(pLines[0], 0, 2);
            ctx.fillText(pLines[1], 0, 48);
          } else {
            ctx.fillText(pLines[0] || '', 0, 0);
          }

          // Crisp Dark Pill Sub-Highlight below
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.roundRect(-340, pillBoxH - 28, 680, 52, 26);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.font = '700 23px "DM Sans", sans-serif';
          ctx.fillText(sceneSubline.slice(0, 46), 0, pillBoxH - 2);
          ctx.restore();
        } else {
          ctx.fillStyle = `rgba(15, 23, 42, ${endCardAlpha * 0.48})`;
          ctx.fillRect(0, 0, W, H);
          drawBrandEndCardContent(
            ctx,
            pad,
            footerH,
            '#f59e0b',
            customCtaLabel,
            elapsedMs,
            endCardAlpha
          );
        }

        drawPersistentFooter(ctx, pad, footerH, '#f59e0b', websiteHandle);

        // =========================================================================
        // LAYOUT 4: 3D FLOATING SHOWCASE FRAME (Colorful Blurred Backdrop + Sliding Tilted 3D Card)
        // =========================================================================
      } else {
        // Colorful bright studio gradient + soft colorful blurred scene wash
        const grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, '#eff6ff');
        grad.addColorStop(0.5, `${accent}30`);
        grad.addColorStop(1, '#fef3c7');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        if (activeImg) {
          ctx.save();
          ctx.filter = 'blur(26px) brightness(1.06)';
          drawCoverIntoBox(ctx, activeImg, 0, 0, W, H, 1.15, 0, 0, 0.45);
          ctx.filter = 'none';
          ctx.restore();
        }

        drawTopSegmentedBars(ctx, t, activeSceneIndex, pad, accent);
        drawFloatingBrandPill(ctx, pad, 56);

        if (!isEndCard) {
          // Sliding & tilted 3D foreground studio card
          const dir = activeSceneIndex % 2 === 0 ? -1 : 1;
          const slideEase = 1 - Math.pow(1 - Math.min(1, localT / 0.25), 3);
          const slideX = (1 - slideEase) * 380 * dir;
          const exitEase = localT > 0.9 ? (localT - 0.9) / 0.1 : 0;
          const exitX = exitEase * -320 * dir;

          const cardW = activeRatio === '9:16' ? 840 : 660;
          const cardH = activeRatio === '9:16' ? 920 : 480;
          const cardCx = W / 2 + slideX + exitX;
          const cardCy = (activeRatio === '9:16' ? 660 : 415) + Math.sin(elapsedMs * 0.0025) * 10;
          const tiltAngle = (activeSceneIndex % 2 === 0 ? -0.028 : 0.028) * (1 - exitEase * 0.4);

          ctx.save();
          ctx.translate(cardCx, cardCy);
          ctx.rotate(tiltAngle);

          // Deep 3D multi-layer card shadow & crisp white studio frame
          ctx.shadowColor = 'rgba(15, 23, 42, 0.28)';
          ctx.shadowBlur = 42;
          ctx.shadowOffsetY = 22;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.roundRect(-cardW / 2 - 18, -cardH / 2 - 18, cardW + 36, cardH + 36, 30);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.shadowOffsetY = 0;

          // Bright clipped visual inside 3D card
          ctx.beginPath();
          ctx.roundRect(-cardW / 2, -cardH / 2, cardW, cardH, 20);
          ctx.clip();
          drawCoverIntoBox(
            ctx,
            activeImg,
            -cardW / 2,
            -cardH / 2,
            cardW,
            cardH,
            cam.zoom,
            cam.panX * 0.5,
            cam.panY * 0.5,
            1
          );
          ctx.restore();

          // Clean Headline Card neatly below the tilted 3D frame
          ctx.save();
          ctx.globalAlpha = enterEase;
          const textBoxY = activeRatio === '9:16' ? H * 0.68 : H * 0.68;
          ctx.fillStyle = '#0f172a';
          ctx.beginPath();
          ctx.roundRect(pad, textBoxY + slideUp, W - pad * 2, activeRatio === '9:16' ? 230 : 175, 22);
          ctx.fill();
          ctx.strokeStyle = accent;
          ctx.lineWidth = 4;
          ctx.stroke();

          ctx.fillStyle = '#fbbf24';
          ctx.font = '800 20px "Plus Jakarta Sans", sans-serif';
          ctx.fillText(activeScene.kicker.toUpperCase(), pad + 32, textBoxY + 46 + slideUp);

          ctx.fillStyle = '#ffffff';
          ctx.font = `800 ${activeRatio === '9:16' ? 38 : 30}px "Plus Jakarta Sans", sans-serif`;
          const tLines = wrap(ctx, sceneHeadline, W - pad * 2 - 64).slice(0, 2);
          let ty = textBoxY + 96 + slideUp;
          for (const tl of tLines) {
            ctx.fillText(tl, pad + 32, ty);
            ty += activeRatio === '9:16' ? 48 : 38;
          }

          ctx.fillStyle = '#cbd5e1';
          ctx.font = '500 22px "DM Sans", sans-serif';
          ctx.fillText(sceneSubline.slice(0, 48), pad + 32, textBoxY + (activeRatio === '9:16' ? 202 : 154) + slideUp);
          ctx.restore();
        } else {
          drawBrandEndCardContent(
            ctx,
            pad,
            footerH,
            accent,
            customCtaLabel,
            elapsedMs,
            endCardAlpha
          );
        }

        drawPersistentFooter(ctx, pad, footerH, accent, websiteHandle);
      }

      // Optional Feature Photo Corner Inset (for Photo Banner / Classroom highlight add-on)
      const featImg = featureImageRef.current;
      if (featImg && !isEndCard && activeSceneIndex === 2 && activeStyle !== 'split-screen-storyteller') {
        const fw = activeRatio === '9:16' ? 280 : 230;
        const fh = activeRatio === '9:16' ? 195 : 160;
        const fx = W - pad - fw;
        const fy = 150;
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.28)';
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(fx - 6, fy - 6, fw + 12, fh + 12, 16);
        ctx.fill();
        ctx.shadowBlur = 0;
        drawCoverIntoBox(ctx, featImg, fx, fy, fw, fh, 1 + localT * 0.08, 0, 0, 1);
        ctx.restore();
      }

      // Animated Offer Stamp Badge (if user selected one)
      if (offerBadgeText) {
        drawAnimatedStarburstBadge(
          ctx,
          W - pad - 92,
          140,
          offerBadgeText,
          elapsedMs,
          accent,
          '#b91c1c'
        );
      }
    }

    function loop(now: number) {
      if (isPlayingRef.current || isRecordingRef.current) {
        renderFrame(now - startTimeRef.current);
      } else {
        renderFrame(progressRef.current * DURATION_MS);
      }
      rafId = requestAnimationFrame(loop);
    }

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [
    business,
    headline,
    bullets,
    cta,
    customPrompt,
    storyBody,
    effectiveScenes,
    activeStyle,
    activeRatio,
    enhancements,
    W,
    H,
    DURATION_MS,
    safeDuration,
    promptTheme,
    localSeed,
    motionOverride,
  ]);

  function handleSeek(nextFraction: number) {
    const clamped = Math.min(0.999, Math.max(0, nextFraction));
    progressRef.current = clamped;
    lastUiProgressRef.current = clamped;
    startTimeRef.current = performance.now() - clamped * DURATION_MS;
    setProgressDisplay(clamped);
  }

  function handleShuffleMotion() {
    setLocalSeed((prev) => prev + Math.floor(17 + Math.random() * 83));
    setMotionOverride('auto');
    onShuffleMotion?.();
  }

  function handleSelectStyle(nextStyle: VideoVisualStyle) {
    setInternalStyle(nextStyle);
    onVideoStyleChange?.(nextStyle);
  }

  async function handleExportVideo() {
    const canvas = canvasRef.current;
    if (!canvas || typeof canvas.captureStream !== 'function') return;

    isRecordingRef.current = true;
    isPlayingRef.current = true;
    setIsRecording(true);
    setIsPlaying(true);
    progressRef.current = 0;
    lastUiProgressRef.current = 0;
    setProgressDisplay(0);
    startTimeRef.current = performance.now();

    const videoStream = canvas.captureStream(30);
    const synthHandle = startSynthAudio(activeMood, {
      outputToSpeakers: false,
      createMediaStream: true,
    });
    exportSynthRef.current = synthHandle;

    const combinedStream = synthHandle.stream
      ? new MediaStream([
          ...videoStream.getVideoTracks(),
          ...synthHandle.stream.getAudioTracks(),
        ])
      : videoStream;

    const preferredTypes = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
    const recorder = mimeType
      ? new MediaRecorder(combinedStream, { mimeType })
      : new MediaRecorder(combinedStream);
    exportRecorderRef.current = recorder;

    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onstop = () => {
      synthHandle.stop();
      exportSynthRef.current = null;
      exportRecorderRef.current = null;
      isRecordingRef.current = false;
      setIsRecording(false);

      const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${business.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')}-${safeDuration}s-${activeStyle}-${activeRatio.replace(':', 'x')}.webm`;
      a.click();
      URL.revokeObjectURL(url);
    };

    recorder.start();
    exportTimerRef.current = window.setTimeout(() => {
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      exportTimerRef.current = null;
    }, DURATION_MS + 80);
  }

  const activeSceneIdx = Math.max(
    0,
    FOUR_SCENE_SEGMENTS.findIndex((seg, idx) =>
      idx === FOUR_SCENE_SEGMENTS.length - 1
        ? progressDisplay >= seg.start
        : progressDisplay >= seg.start && progressDisplay < seg.end
    )
  );
  const activeSceneMeta = FOUR_SCENE_SEGMENTS[activeSceneIdx];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-6 bg-slate-900 rounded-xl p-4 flex items-center justify-center border border-slate-200">
        <canvas
          ref={canvasRef}
          className={`rounded-lg shadow-lg bg-slate-950 ${
            activeRatio === '9:16'
              ? 'w-full max-w-[290px] aspect-[9/16]'
              : 'w-full max-w-[440px] aspect-square'
          }`}
        />
      </div>

      <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Film className="h-4 w-4 text-blue-700" />
            <h4 className="font-display text-sm font-bold text-slate-900">
              AI Commercial Video ({safeDuration}s · {activeRatio} · {W}×{H})
            </h4>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-600">
            {(progressDisplay * safeDuration).toFixed(1)}s / {safeDuration}.0s
          </span>
        </div>

        {/* Video Visual Layout Style Switcher */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
            <Layers className="h-3.5 w-3.5 text-blue-700" />
            Video Canvas Layout Style
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {VIDEO_STYLE_OPTIONS.map((opt) => {
              const selected = activeStyle === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={isRecording}
                  onClick={() => handleSelectStyle(opt.id)}
                  className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                    selected
                      ? 'border-blue-700 bg-blue-50 text-blue-900'
                      : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div className="text-xs font-bold leading-snug">{opt.label}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Scrubbable Scene Timeline */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-semibold text-blue-700">
              {activeSceneMeta?.kicker}: {activeSceneMeta?.label}
            </span>
            <span className="text-slate-500">4 Distinct Scene Visuals</span>
          </div>

          <div
            role="slider"
            aria-label="Video Timeline Scrubber"
            aria-valuemin={0}
            aria-valuemax={safeDuration}
            aria-valuenow={Math.round(progressDisplay * safeDuration)}
            tabIndex={0}
            onClick={(e) => {
              if (isRecording) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const frac = (e.clientX - rect.left) / rect.width;
              handleSeek(frac);
            }}
            className="relative h-3 w-full rounded-full bg-slate-100 overflow-hidden cursor-pointer border border-slate-200"
          >
            <div
              className="h-full bg-blue-600 transition-[width] duration-75"
              style={{ width: `${Math.min(100, progressDisplay * 100)}%` }}
            />
            {FOUR_SCENE_SEGMENTS.slice(1).map((seg) => (
              <span
                key={seg.label}
                style={{ left: `${seg.start * 100}%` }}
                className="absolute top-0 bottom-0 w-0.5 bg-white/90"
              />
            ))}
          </div>
        </div>

        {/* Camera Motion & Variety Controls */}
        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Sliders className="h-3.5 w-3.5 text-slate-500" />
              Camera Motion & Pacing
            </div>
            <button
              type="button"
              onClick={handleShuffleMotion}
              disabled={isRecording}
              className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-100 disabled:opacity-50"
            >
              <Shuffle className="h-3 w-3" />
              Shuffle Motion
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CAMERA_MOTION_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={isRecording}
                onClick={() => setMotionOverride(opt.id)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                  motionOverride === opt.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            disabled={isRecording}
            onClick={() => setIsPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isPlaying ? 'Pause' : 'Play'}
          </button>

          <button
            type="button"
            disabled={isRecording}
            onClick={() => {
              handleSeek(0);
              setIsPlaying(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restart
          </button>

          <button
            type="button"
            disabled={activeMood === 'Mute' || isRecording}
            onClick={() => setPreviewAudioOn((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 ${
              previewAudioOn && activeMood !== 'Mute'
                ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {previewAudioOn && activeMood !== 'Mute' ? (
              <Volume2 className="h-3.5 w-3.5" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" />
            )}
            {activeMood === 'Mute'
              ? 'Audio Muted'
              : previewAudioOn
              ? `Playing: ${activeMood}`
              : `Preview Audio (${activeMood})`}
          </button>

          <button
            type="button"
            onClick={handleExportVideo}
            disabled={isRecording}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            {isRecording
              ? `Recording ${(progressDisplay * safeDuration).toFixed(1)}s / ${safeDuration}s...`
              : `Export ${safeDuration}s Video (.webm)`}
          </button>
        </div>
      </div>
    </div>
  );
}
