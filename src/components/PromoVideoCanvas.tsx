import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Film,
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
  VideoMusicMood,
} from '../types';
import { derivePromptTheme } from '../services/dynamicBackdropGenerator';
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

type SceneKind = 'hook' | 'story' | 'highlights' | 'trust' | 'cta';

interface SceneSegment {
  kind: SceneKind;
  sceneIdx: number; // maps to 0..3 commercial scene photo
  kicker: string;
  label: string;
  start: number;
  end: number;
}

function getCommercialTimeline(
  durationSeconds: number,
  hasFourScenes: boolean
): SceneSegment[] {
  if (hasFourScenes) {
    return [
      {
        kind: 'hook',
        sceneIdx: 0,
        kicker: 'Scene 1 · Hook',
        label: 'Everyday Utility & Setup',
        start: 0,
        end: 0.23,
      },
      {
        kind: 'story',
        sceneIdx: 1,
        kicker: 'Scene 2 · Moment',
        label: 'Human & Mascot Reaction',
        start: 0.23,
        end: 0.48,
      },
      {
        kind: 'highlights',
        sceneIdx: 2,
        kicker: 'Scene 3 · Solution',
        label: 'Teacher & Live Classroom',
        start: 0.48,
        end: 0.74,
      },
      {
        kind: 'cta',
        sceneIdx: 3,
        kicker: 'Scene 4 · Success & Outro',
        label: 'Achiever & Brand End-Card',
        start: 0.74,
        end: 1,
      },
    ];
  }

  if (durationSeconds <= 7) {
    return [
      { kind: 'hook', sceneIdx: 0, kicker: 'Scene 1', label: 'Opening Hook', start: 0, end: 0.34 },
      {
        kind: 'highlights',
        sceneIdx: 0,
        kicker: 'Scene 2',
        label: 'Key Highlights',
        start: 0.34,
        end: 0.68,
      },
      { kind: 'cta', sceneIdx: 0, kicker: 'Scene 3', label: 'Call To Action', start: 0.68, end: 1 },
    ];
  }
  if (durationSeconds <= 24) {
    return [
      { kind: 'hook', sceneIdx: 0, kicker: 'Scene 1', label: 'Opening Hook', start: 0, end: 0.24 },
      {
        kind: 'story',
        sceneIdx: 0,
        kicker: 'Scene 2',
        label: 'Offer & Showcase',
        start: 0.24,
        end: 0.52,
      },
      {
        kind: 'highlights',
        sceneIdx: 0,
        kicker: 'Scene 3',
        label: 'Key Highlights',
        start: 0.52,
        end: 0.78,
      },
      {
        kind: 'cta',
        sceneIdx: 0,
        kicker: 'Scene 4',
        label: 'High-Impact CTA',
        start: 0.78,
        end: 1,
      },
    ];
  }
  return [
    {
      kind: 'hook',
      sceneIdx: 0,
      kicker: 'Scene 1',
      label: 'Brand Intro & Hook',
      start: 0,
      end: 0.18,
    },
    {
      kind: 'story',
      sceneIdx: 0,
      kicker: 'Scene 2',
      label: 'Story & Offer Value',
      start: 0.18,
      end: 0.38,
    },
    {
      kind: 'highlights',
      sceneIdx: 0,
      kicker: 'Scene 3',
      label: 'Key Highlights',
      start: 0.38,
      end: 0.62,
    },
    { kind: 'trust', sceneIdx: 0, kicker: 'Scene 4', label: 'Why Choose Us', start: 0.62, end: 0.82 },
    {
      kind: 'cta',
      sceneIdx: 0,
      kicker: 'Scene 5',
      label: 'Urgent CTA Finale',
      start: 0.82,
      end: 1,
    },
  ];
}

interface PromoVideoCanvasProps {
  business: BusinessProfile;
  imageUrl: string;
  scenes?: CommercialSceneSlide[];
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
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  const sceneImagesRef = useRef<Array<HTMLImageElement | null>>([null, null, null, null]);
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
  const hasMultiSceneMode = Boolean(scenes && scenes.length >= 2);

  const sceneTimeline = useMemo(
    () => getCommercialTimeline(safeDuration, hasMultiSceneMode),
    [safeDuration, hasMultiSceneMode]
  );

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

  useEffect(() => {
    bgImageRef.current = null;
    if (imageUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        bgImageRef.current = img;
      };
      img.src = imageUrl;
    }
  }, [imageUrl]);

  // Preload 4 commercial scene images cleanly
  useEffect(() => {
    if (!scenes || scenes.length === 0) {
      sceneImagesRef.current = [null, null, null, null];
      return;
    }
    const slots: Array<HTMLImageElement | null> = [null, null, null, null];
    sceneImagesRef.current = slots;

    scenes.slice(0, 4).forEach((slide, idx) => {
      if (!slide?.imageUrl) return;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        sceneImagesRef.current[idx] = img;
      };
      img.src = slide.imageUrl;
    });
  }, [scenes]);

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
      const popT = Math.min(1, (elapsedMs % DURATION_MS) / 520);
      const bounceScale =
        popT < 0.7 ? (popT / 0.7) * 1.14 : 1.14 - ((popT - 0.7) / 0.3) * 0.14;
      const idleWiggle = Math.sin(elapsedMs * 0.0045) * 0.04;

      context.save();
      context.translate(cx, cy);
      context.scale(bounceScale, bounceScale);
      context.rotate(-0.12 + idleWiggle);

      const points = 16;
      const outerR = 104;
      const innerR = 85;
      context.shadowColor = 'rgba(0, 0, 0, 0.5)';
      context.shadowBlur = 22;
      context.shadowOffsetY = 8;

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
        context.font = '800 22px "Plus Jakarta Sans", sans-serif';
        const mid = Math.ceil(words.length / 2);
        context.fillText(words.slice(0, mid).join(' '), 0, -13);
        context.fillText(words.slice(mid).join(' '), 0, 14);
      } else {
        context.font =
          label.length > 9
            ? '800 21px "Plus Jakarta Sans", sans-serif'
            : '800 26px "Plus Jakarta Sans", sans-serif';
        context.fillText(label.toUpperCase(), 0, 0);
      }
      context.restore();
    }

    function computeCameraTransform(
      mode: Exclude<CameraMotionMode, 'auto'>,
      localT: number,
      elapsedMs: number,
      seedVal: number
    ) {
      const dir = seedVal % 2 === 0 ? 1 : -1;
      // Subtle realistic handheld / gimbal micro-breathing
      const driftX = Math.sin(elapsedMs * 0.0017) * 6;
      const driftY = Math.cos(elapsedMs * 0.0013) * 4;

      switch (mode) {
        case 'ken-burns-out':
          return {
            zoom: 1.15 - localT * 0.13,
            panX: (localT - 0.5) * 16 * dir + driftX,
            panY: (localT - 0.5) * 10 + driftY,
          };
        case 'pan-horizontal':
          return {
            zoom: 1.14,
            panX: (0.5 - localT) * 76 * dir + driftX * 0.6,
            panY: driftY,
          };
        case 'rack-focus-drift':
          return {
            zoom: 1.07 + Math.sin(localT * Math.PI) * 0.07,
            panX: Math.sin(localT * Math.PI) * 18 * dir + driftX,
            panY: Math.cos(localT * Math.PI) * 14 + driftY,
          };
        case 'dynamic-parallax':
          return {
            zoom: 1.08 + Math.sin(localT * Math.PI) * 0.08,
            panX: Math.cos(localT * Math.PI) * 28 * dir + driftX,
            panY: Math.sin(localT * Math.PI * 0.8) * 22 + driftY,
          };
        case 'gimbal-push':
        default:
          return {
            zoom: 1.01 + localT * 0.14,
            panX: (localT - 0.5) * 18 * dir + driftX,
            panY: (0.5 - localT) * 12 + driftY,
          };
      }
    }

    function drawCoverPhoto(
      context: CanvasRenderingContext2D,
      img: HTMLImageElement | null,
      zoom: number,
      panX: number,
      panY: number,
      alpha = 1
    ) {
      if (!img) return;
      context.save();
      context.globalAlpha = alpha;
      const scale = Math.max(W / img.width, H / img.height) * zoom;
      const dw = img.width * scale;
      const dh = img.height * scale;
      context.drawImage(img, (W - dw) / 2 + panX, (H - dh) / 2 + panY, dw, dh);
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
        sceneTimeline.findIndex((seg, idx) =>
          idx === sceneTimeline.length - 1 ? t >= seg.start : t >= seg.start && t < seg.end
        )
      );
      const activeScene = sceneTimeline[activeSceneIndex];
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
        localSeed + activeSceneIndex
      );

      const getPhotoForSeg = (segIdx: number): HTMLImageElement | null => {
        if (hasMultiSceneMode) {
          const mappedIdx = sceneTimeline[segIdx]?.sceneIdx ?? 0;
          return sceneImagesRef.current[mappedIdx] || bgImageRef.current;
        }
        return bgImageRef.current;
      };

      const activePhoto = getPhotoForSeg(activeSceneIndex);
      const prevPhoto = activeSceneIndex > 0 ? getPhotoForSeg(activeSceneIndex - 1) : null;

      // 1. Background Base & Cinematic Dissolve Transition
      ctx.fillStyle = promptTheme.bgStart;
      ctx.fillRect(0, 0, W, H);

      if (activePhoto) {
        if (activeSceneIndex > 0 && prevPhoto && localT < 0.14) {
          const fadeIn = Math.min(1, localT / 0.14);
          drawCoverPhoto(ctx, prevPhoto, 1.12, 0, 0, 1);
          drawCoverPhoto(ctx, activePhoto, cam.zoom, cam.panX, cam.panY, fadeIn);
        } else {
          drawCoverPhoto(ctx, activePhoto, cam.zoom, cam.panX, cam.panY, 1);
        }
      } else {
        const grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, promptTheme.bgStart);
        grad.addColorStop(0.55, promptTheme.bgMid);
        grad.addColorStop(1, promptTheme.bgEnd);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
      }

      const pad = 64;
      const accent = business.brandColor || promptTheme.accentColor || '#2563eb';
      const customHighlights = (enhancements?.highlights ?? [])
        .map((h) => h.trim())
        .filter(Boolean)
        .slice(0, 3);
      const offerBadgeText = enhancements?.offerBadge?.trim() || '';
      const customCtaLabel = enhancements?.ctaLabel?.trim() || '';
      const websiteHandle = enhancements?.websiteHandle?.trim() || '';
      const footerH = websiteHandle ? 190 : 156;

      // 2. Measured Scrims (Keep upper-middle subject clear in multi-scene live action, deepen in Outro End-Card)
      const isBrandOutroEndCard = hasMultiSceneMode ? t >= 0.85 : activeScene.kind === 'cta';
      const endCardBlend = hasMultiSceneMode
        ? Math.min(1, Math.max(0, (t - 0.84) / 0.06))
        : isBrandOutroEndCard
        ? 1
        : 0;

      if (hasMultiSceneMode) {
        // Light natural top scrim + crisp bottom gradient scrim for legible lower-third commercial captions
        const scrim = ctx.createLinearGradient(0, 0, 0, H);
        scrim.addColorStop(0, `rgba(15, 23, 42, ${0.52 + endCardBlend * 0.3})`);
        scrim.addColorStop(0.32, `rgba(15, 23, 42, ${0.08 + endCardBlend * 0.56})`);
        scrim.addColorStop(0.62, `rgba(15, 23, 42, ${0.32 + endCardBlend * 0.48})`);
        scrim.addColorStop(1, 'rgba(10, 15, 30, 0.94)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, W, H);
      } else {
        const scrim = ctx.createLinearGradient(0, 0, 0, H);
        scrim.addColorStop(0, `${promptTheme.bgStart}cf`);
        scrim.addColorStop(0.46, 'rgba(15, 23, 42, 0.56)');
        scrim.addColorStop(1, 'rgba(10, 15, 30, 0.96)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, W, H);
      }

      // Subtle cinema vignette & rack-focus flash at scene entry
      if (activeSceneIndex > 0 && localT < 0.08) {
        ctx.save();
        ctx.fillStyle = `rgba(255, 255, 255, ${(1 - localT / 0.08) * 0.14})`;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }

      // 3. Top Segmented Timeline Bar
      const barW = W - pad * 2;
      const segGap = 6;
      const totalGaps = (sceneTimeline.length - 1) * segGap;
      const usableBarW = barW - totalGaps;
      let cursorX = pad;
      for (let i = 0; i < sceneTimeline.length; i++) {
        const seg = sceneTimeline[i];
        const segW = usableBarW * (seg.end - seg.start);
        ctx.fillStyle = 'rgba(255,255,255,0.25)';
        ctx.beginPath();
        ctx.roundRect(cursorX, 36, segW, 7, 4);
        ctx.fill();

        const segFill =
          t >= seg.end ? 1 : t <= seg.start ? 0 : (t - seg.start) / (seg.end - seg.start);
        if (segFill > 0) {
          ctx.fillStyle = i === activeSceneIndex ? accent : '#ffffff';
          ctx.beginPath();
          ctx.roundRect(cursorX, 36, Math.max(4, segW * segFill), 7, 4);
          ctx.fill();
        }
        cursorX += segW + segGap;
      }

      // 4. Compact Brand Header Bar
      if (logoImageRef.current) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(pad, 68, 78, 78, 16);
        ctx.fill();
        ctx.drawImage(logoImageRef.current, pad + 6, 74, 66, 66);
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
      const brandX = logoImageRef.current ? pad + 98 : pad;
      ctx.fillText(business.name.slice(0, 28), brandX, 102);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '500 20px "DM Sans", sans-serif';
      ctx.fillText(business.category, brandX, 132);

      // Optional Feature Photo card in Scene 3 or right corner (keeps center portrait clear)
      const featImg = featureImageRef.current;
      if (featImg && (!hasMultiSceneMode || activeScene.sceneIdx === 2)) {
        const frameW = activeRatio === '9:16' ? 320 : 280;
        const frameH = activeRatio === '9:16' ? 230 : 190;
        const frameX = W - pad - frameW;
        const frameY = 178;

        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.48)';
        ctx.shadowBlur = 24;
        ctx.shadowOffsetY = 10;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(frameX - 6, frameY - 6, frameW + 12, frameH + 12, 18);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        ctx.beginPath();
        ctx.roundRect(frameX, frameY, frameW, frameH, 14);
        ctx.clip();
        const kbScale = Math.max(frameW / featImg.width, frameH / featImg.height) * (1 + localT * 0.1);
        ctx.drawImage(
          featImg,
          frameX + (frameW - featImg.width * kbScale) / 2,
          frameY + (frameH - featImg.height * kbScale) / 2,
          featImg.width * kbScale,
          featImg.height * kbScale
        );
        ctx.restore();
      }

      // 5. Lower-Third Commercial Captions OR Brand Outro End-Card
      const enterAlpha = Math.min(1, localT * 4);
      const slideUp = (1 - Math.min(1, localT * 4)) * 28;

      if (hasMultiSceneMode && !isBrandOutroEndCard) {
        // Sleek broadcast lower-third card right above the footer — leaves faces, pets, teacher & classroom unobstructed!
        const slideMeta = scenes?.[activeScene.sceneIdx];
        const lowerTitle =
          activeScene.sceneIdx === 0
            ? headline || slideMeta?.lowerThirdCaption || activeScene.label
            : activeScene.sceneIdx === 1
            ? slideMeta?.lowerThirdCaption ||
              (storyBody ? storyBody.split(/[.!?]/)[0] : '') ||
              'Real skills start with a spark of curiosity'
            : activeScene.sceneIdx === 2
            ? customHighlights[0] ||
              bullets[0] ||
              slideMeta?.lowerThirdCaption ||
              'Guided hands-on classroom training'
            : slideMeta?.lowerThirdCaption || `Build your bright future with ${business.name}`;

        const subHighlight =
          activeScene.sceneIdx === 0
            ? slideMeta?.title || 'Practical Training & Career Growth'
            : activeScene.sceneIdx === 1
            ? customHighlights[0] || bullets[0] || `Designed for ${business.category}`
            : activeScene.sceneIdx === 2
            ? customHighlights[1] || bullets[1] || 'Practical Labs · Personal Mentorship'
            : `Call / WhatsApp: ${business.whatsappNumber || business.contactPhone}`;

        ctx.save();
        ctx.globalAlpha = enterAlpha;
        const cardH = activeRatio === '9:16' ? 255 : 210;
        const cardY = H - footerH - cardH - 36 + slideUp;

        ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
        ctx.beginPath();
        ctx.roundRect(pad, cardY, W - pad * 2, cardH, 22);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Accent strip inside lower-third card
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.roundRect(pad + 24, cardY + 26, 8, cardH - 52, 4);
        ctx.fill();

        // Role kicker
        ctx.fillStyle = promptTheme.secondaryGlow;
        ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(activeScene.kicker.toUpperCase(), pad + 52, cardY + 52);

        // Main commercial caption
        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${activeRatio === '9:16' ? 38 : 32}px "Plus Jakarta Sans", sans-serif`;
        const cLines = wrap(ctx, lowerTitle, W - pad * 2 - 84).slice(0, 2);
        let cy = cardY + 104;
        for (const cl of cLines) {
          ctx.fillText(cl, pad + 52, cy);
          cy += activeRatio === '9:16' ? 48 : 40;
        }

        // Crisp supporting subline
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '500 25px "DM Sans", sans-serif';
        const sLines = wrap(ctx, subHighlight, W - pad * 2 - 84).slice(0, 1);
        if (sLines[0]) {
          ctx.fillText(sLines[0], pad + 52, cardY + cardH - 32);
        }
        ctx.restore();
      } else if (isBrandOutroEndCard) {
        // High-Impact Branded Commercial End-Card
        ctx.save();
        ctx.globalAlpha = hasMultiSceneMode ? Math.min(1, endCardBlend * 1.4) : enterAlpha;
        const topStart = activeRatio === '9:16' ? H * 0.24 : H * 0.21;

        if (logoImageRef.current) {
          const lSize = 112;
          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = 'rgba(0,0,0,0.4)';
          ctx.shadowBlur = 24;
          ctx.beginPath();
          ctx.roundRect(W / 2 - lSize / 2, topStart, lSize, lSize, 24);
          ctx.fill();
          ctx.shadowBlur = 0;
          ctx.drawImage(
            logoImageRef.current,
            W / 2 - lSize / 2 + 12,
            topStart + 12,
            lSize - 24,
            lSize - 24
          );
        }

        const boxY = topStart + (logoImageRef.current ? 148 : 20);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.beginPath();
        ctx.roundRect(pad, boxY, W - pad * 2, activeRatio === '9:16' ? 320 : 240, 26);
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = promptTheme.secondaryGlow;
        ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(business.name.toUpperCase().slice(0, 32), W / 2, boxY + 48);

        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${activeRatio === '9:16' ? 44 : 36}px "Plus Jakarta Sans", sans-serif`;
        const outroHeadLines = wrap(
          ctx,
          headline || cta || `Join ${business.name} Today!`,
          W - pad * 2 - 64
        ).slice(0, 3);
        let oy = boxY + 108;
        for (const ol of outroHeadLines) {
          ctx.fillText(ol, W / 2, oy);
          oy += activeRatio === '9:16' ? 54 : 44;
        }

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '600 26px "DM Sans", sans-serif';
        const ctaSub = wrap(
          ctx,
          cta || `Call or WhatsApp ${business.whatsappNumber || business.contactPhone}`,
          W - pad * 2 - 72
        ).slice(0, 1);
        if (ctaSub[0]) {
          ctx.fillText(ctaSub[0], W / 2, boxY + (activeRatio === '9:16' ? 280 : 208));
        }
        ctx.textAlign = 'left';

        // Pulsing Commercial CTA Button
        const buttonText = (customCtaLabel || 'Enroll Now').toUpperCase() + '  →';
        const pulse = 1 + 0.045 * Math.sin(elapsedMs * 0.0085);
        const btnW = Math.min(W - pad * 2, 500);
        const btnH = 86;
        const btnCx = W / 2;
        const btnCy = boxY + (activeRatio === '9:16' ? 405 : 300);

        ctx.save();
        ctx.translate(btnCx, btnCy);
        ctx.scale(pulse, pulse);
        ctx.shadowColor = `${promptTheme.secondaryGlow}88`;
        ctx.shadowBlur = 24;
        ctx.shadowOffsetY = 8;

        const ctaGrad = ctx.createLinearGradient(-btnW / 2, -btnH / 2, btnW / 2, btnH / 2);
        ctaGrad.addColorStop(0, accent);
        ctaGrad.addColorStop(1, '#ea580c');
        ctx.fillStyle = ctaGrad;
        ctx.beginPath();
        ctx.roundRect(-btnW / 2, -btnH / 2, btnW, btnH, 20);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        ctx.strokeStyle = 'rgba(255,255,255,0.75)';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(buttonText, 0, 2);
        ctx.restore();
        ctx.restore();
      } else {
        // Fallback single-image non-multi-scene choreography (AuthScreen Demo Studio, etc.)
        const contentTopRatio = featImg ? (activeRatio === '9:16' ? 0.44 : 0.49) : 0.31;
        ctx.save();
        ctx.globalAlpha = enterAlpha;

        if (activeScene.kind === 'hook') {
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.roundRect(pad, H * contentTopRatio + slideUp, 124, 11, 5);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.font = `800 ${activeRatio === '9:16' ? 62 : 52}px "Plus Jakarta Sans", sans-serif`;
          const lines = wrap(ctx, headline || business.name, W - pad * 2).slice(0, 4);
          let y = H * (contentTopRatio + 0.065) + slideUp;
          for (const l of lines) {
            ctx.fillText(l, pad, y);
            y += activeRatio === '9:16' ? 78 : 66;
          }
        } else if (activeScene.kind === 'story') {
          const cardY = H * contentTopRatio + slideUp;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
          ctx.beginPath();
          ctx.roundRect(pad, cardY, W - pad * 2, 310, 24);
          ctx.fill();
          ctx.strokeStyle = accent;
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.fillStyle = '#f8fafc';
          ctx.font = '600 32px "DM Sans", sans-serif';
          const sLines = wrap(
            ctx,
            storyBody?.trim() || customPrompt?.trim() || headline,
            W - pad * 2 - 64
          ).slice(0, 5);
          let sy = cardY + 78;
          for (const sl of sLines) {
            ctx.fillText(sl, pad + 32, sy);
            sy += 44;
          }
        } else {
          ctx.fillStyle = promptTheme.secondaryGlow;
          ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
          ctx.fillText('KEY HIGHLIGHTS', pad, H * contentTopRatio + slideUp);

          const activeList =
            customHighlights.length > 0
              ? customHighlights
              : bullets.length > 0
              ? bullets.slice(0, 3)
              : ['100% Practical Training', 'Experienced Faculty', 'Limited Seats Available'];

          let y = H * (contentTopRatio + 0.07) + slideUp;
          activeList.forEach((b) => {
            ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
            ctx.beginPath();
            ctx.roundRect(pad, y - 40, W - pad * 2, 98, 18);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.font = '600 30px "DM Sans", sans-serif';
            ctx.fillText(`• ${b.slice(0, 44)}`, pad + 28, y + 16);
            y += 120;
          });
        }
        ctx.restore();
      }

      // 6. Animated Offer Badge (if user added one)
      if (offerBadgeText) {
        drawAnimatedStarburstBadge(
          ctx,
          W - pad - 104,
          172,
          offerBadgeText,
          elapsedMs,
          accent,
          '#b91c1c'
        );
      }

      // 7. Persistent Business Footer
      ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
      ctx.fillRect(0, H - footerH, W, footerH);
      ctx.fillStyle = accent;
      ctx.fillRect(0, H - footerH, W, 5);

      const phoneNum = business.whatsappNumber || business.contactPhone;
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`WhatsApp / Call: ${phoneNum}`, pad, H - footerH + 54);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 23px "DM Sans", sans-serif';
      ctx.fillText(business.address.slice(0, 56), pad, H - footerH + 94);

      if (websiteHandle) {
        drawGlobeIcon(ctx, pad + 12, H - footerH + 132, 11, '#93c5fd');
        ctx.fillStyle = '#93c5fd';
        ctx.font = '600 23px "DM Sans", sans-serif';
        ctx.fillText(websiteHandle.slice(0, 50), pad + 34, H - footerH + 140);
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
    scenes,
    hasMultiSceneMode,
    activeRatio,
    enhancements,
    W,
    H,
    DURATION_MS,
    safeDuration,
    sceneTimeline,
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
        .replace(/[^a-z0-9]+/g, '-')}-${safeDuration}s-${activeRatio.replace(':', 'x')}-promo-reel.webm`;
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
    sceneTimeline.findIndex((seg, idx) =>
      idx === sceneTimeline.length - 1
        ? progressDisplay >= seg.start
        : progressDisplay >= seg.start && progressDisplay < seg.end
    )
  );
  const activeSceneMeta = sceneTimeline[activeSceneIdx];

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
              AI Commercial Promo Video ({safeDuration}s · {activeRatio} · {W}×{H})
            </h4>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-600">
            {(progressDisplay * safeDuration).toFixed(1)}s / {safeDuration}.0s
          </span>
        </div>

        {/* Interactive Scrubbable Scene Timeline */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-semibold text-blue-700">
              {activeSceneMeta?.kicker || 'Scene 1'}: {activeSceneMeta?.label || 'Opening'}
            </span>
            <span className="text-slate-500">
              {hasMultiSceneMode ? '4-Scene Live-Action Cut' : promptTheme.themeName}
            </span>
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
            {sceneTimeline.slice(1).map((seg) => (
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

        <p className="text-xs text-slate-600 leading-relaxed">
          Multi-scene commercial sequencing across {safeDuration}s with smooth dissolves, handheld
          gimbal push-ins, clean lower-third captions, branded end-card, and audio ({activeMood}).
        </p>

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
