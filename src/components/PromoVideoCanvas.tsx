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
  CreativeEnhancements,
  CreativeFormatRatio,
  VideoMusicMood,
} from '../types';
import { derivePromptTheme } from '../services/dynamicBackdropGenerator';
import { startSynthAudio, type SynthSessionHandle } from '../services/synthAudioService';
import { JIT_DEFAULT_LOGO_URL } from '../services/storageService';

type CameraMotionMode =
  | 'auto'
  | 'ken-burns-in'
  | 'ken-burns-out'
  | 'pan-horizontal'
  | 'pan-vertical'
  | 'dynamic-parallax';

const CAMERA_MOTION_OPTIONS: ReadonlyArray<{ id: CameraMotionMode; label: string }> = [
  { id: 'auto', label: 'Auto Vary' },
  { id: 'ken-burns-in', label: 'Zoom In' },
  { id: 'ken-burns-out', label: 'Zoom Out' },
  { id: 'pan-horizontal', label: 'Pan Slide' },
  { id: 'pan-vertical', label: 'Tilt Pan' },
  { id: 'dynamic-parallax', label: 'Parallax' },
];

const MOTION_ROTATION: ReadonlyArray<Exclude<CameraMotionMode, 'auto'>> = [
  'ken-burns-in',
  'pan-horizontal',
  'ken-burns-out',
  'dynamic-parallax',
  'pan-vertical',
];

type SceneKind = 'hook' | 'story' | 'highlights' | 'trust' | 'cta';

interface SceneSegment {
  kind: SceneKind;
  label: string;
  start: number;
  end: number;
}

function getSceneTimeline(durationSeconds: number): SceneSegment[] {
  if (durationSeconds <= 7) {
    return [
      { kind: 'hook', label: 'Opening Hook', start: 0, end: 0.34 },
      { kind: 'highlights', label: 'Key Highlights', start: 0.34, end: 0.68 },
      { kind: 'cta', label: 'Call To Action', start: 0.68, end: 1 },
    ];
  }
  if (durationSeconds <= 24) {
    return [
      { kind: 'hook', label: 'Opening Hook', start: 0, end: 0.24 },
      { kind: 'story', label: 'Offer & Showcase', start: 0.24, end: 0.52 },
      { kind: 'highlights', label: 'Key Highlights', start: 0.52, end: 0.78 },
      { kind: 'cta', label: 'High-Impact CTA', start: 0.78, end: 1 },
    ];
  }
  return [
    { kind: 'hook', label: 'Brand Intro & Hook', start: 0, end: 0.18 },
    { kind: 'story', label: 'Story & Offer Value', start: 0.18, end: 0.38 },
    { kind: 'highlights', label: 'Key Highlights', start: 0.38, end: 0.62 },
    { kind: 'trust', label: 'Why Choose Us', start: 0.62, end: 0.82 },
    { kind: 'cta', label: 'Urgent CTA Finale', start: 0.82, end: 1 },
  ];
}

interface PromoVideoCanvasProps {
  business: BusinessProfile;
  imageUrl: string;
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

  // Reset timeline cleanly when duration changes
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

  const sceneTimeline = useMemo(() => getSceneTimeline(safeDuration), [safeDuration]);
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

  // Clean up active export recorder on unmount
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

  // Manage optional live synth audio preview cleanly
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

    const particles = Array.from({ length: 18 }, (_, idx) => {
      const s = ((localSeed + idx * 7919) % 1000) / 1000;
      const s2 = ((localSeed * 3 + idx * 3571) % 1000) / 1000;
      return {
        x: s,
        y: s2,
        r: 4 + (idx % 6) * 3.5,
        speed: 0.04 + (idx % 4) * 0.025,
        alpha: 0.14 + (idx % 3) * 0.09,
      };
    });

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
      const outerR = 110;
      const innerR = 90;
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
        context.font = '800 23px "Plus Jakarta Sans", sans-serif';
        const mid = Math.ceil(words.length / 2);
        context.fillText(words.slice(0, mid).join(' '), 0, -14);
        context.fillText(words.slice(mid).join(' '), 0, 15);
      } else {
        context.font =
          label.length > 9
            ? '800 22px "Plus Jakarta Sans", sans-serif'
            : '800 27px "Plus Jakarta Sans", sans-serif';
        context.fillText(label.toUpperCase(), 0, 0);
      }
      context.restore();
    }

    function computeCameraTransform(
      mode: Exclude<CameraMotionMode, 'auto'>,
      localT: number,
      seedVal: number
    ) {
      const dir = seedVal % 2 === 0 ? 1 : -1;
      switch (mode) {
        case 'ken-burns-out':
          return {
            zoom: 1.16 - localT * 0.14,
            panX: (localT - 0.5) * 18 * dir,
            panY: (localT - 0.5) * 10,
          };
        case 'pan-horizontal':
          return {
            zoom: 1.15,
            panX: (0.5 - localT) * 90 * dir,
            panY: Math.sin(localT * Math.PI) * 14,
          };
        case 'pan-vertical':
          return {
            zoom: 1.15,
            panX: Math.sin(localT * Math.PI) * 16 * dir,
            panY: (0.5 - localT) * 75 * dir,
          };
        case 'dynamic-parallax':
          return {
            zoom: 1.08 + Math.sin(localT * Math.PI) * 0.08,
            panX: Math.cos(localT * Math.PI) * 32 * dir,
            panY: Math.sin(localT * Math.PI * 0.8) * 26,
          };
        case 'ken-burns-in':
        default:
          return {
            zoom: 1.0 + localT * 0.16,
            panX: (localT - 0.5) * 22 * dir,
            panY: (0.5 - localT) * 14,
          };
      }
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

      const cam = computeCameraTransform(activeCameraMode, localT, localSeed + activeSceneIndex);

      // 1. Background image with varied Ken Burns / Pan / Parallax motion
      const bg = bgImageRef.current;
      if (bg) {
        const scale = Math.max(W / bg.width, H / bg.height) * cam.zoom;
        const dw = bg.width * scale;
        const dh = bg.height * scale;
        ctx.drawImage(bg, (W - dw) / 2 + cam.panX, (H - dh) / 2 + cam.panY, dw, dh);
      } else {
        const grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, promptTheme.bgStart);
        grad.addColorStop(0.55, promptTheme.bgMid);
        grad.addColorStop(1, promptTheme.bgEnd);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
      }

      // 2. Prompt-matched atmospheric color grading & readability scrim
      const scrim = ctx.createLinearGradient(0, 0, 0, H);
      scrim.addColorStop(0, `${promptTheme.bgStart}cf`);
      scrim.addColorStop(0.46, 'rgba(15, 23, 42, 0.56)');
      scrim.addColorStop(1, 'rgba(10, 15, 30, 0.96)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, W, H);

      // Subtle moving prompt-accent spotlight
      const spotX = W * (0.5 + Math.cos(t * Math.PI * 2 + localSeed) * 0.25);
      const spotY = H * (0.35 + Math.sin(t * Math.PI * 2) * 0.14);
      const spotGrad = ctx.createRadialGradient(spotX, spotY, 20, spotX, spotY, W * 0.72);
      spotGrad.addColorStop(0, `${promptTheme.accentColor}36`);
      spotGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = spotGrad;
      ctx.fillRect(0, 0, W, H);

      // Floating parallax light particles
      ctx.save();
      for (const pt of particles) {
        const py = ((pt.y - t * pt.speed * (safeDuration / 8) + 1) % 1) * H;
        const px = ((pt.x + Math.sin(t * Math.PI * 2 + pt.y * 8) * 0.03 + 1) % 1) * W;
        ctx.fillStyle = promptTheme.secondaryGlow;
        ctx.globalAlpha = pt.alpha;
        ctx.beginPath();
        ctx.arc(px, py, pt.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      const pad = 64;
      const accent = promptTheme.accentColor || business.brandColor || '#2563eb';
      const customHighlights = (enhancements?.highlights ?? [])
        .map((h) => h.trim())
        .filter(Boolean)
        .slice(0, 3);
      const offerBadgeText = enhancements?.offerBadge?.trim() || '';
      const customCtaLabel = enhancements?.ctaLabel?.trim() || '';
      const websiteHandle = enhancements?.websiteHandle?.trim() || '';

      // 3. Top segmented scene timeline progress bar
      const barW = W - pad * 2;
      const segGap = 6;
      const totalGaps = (sceneTimeline.length - 1) * segGap;
      const usableBarW = barW - totalGaps;
      let cursorX = pad;
      for (let i = 0; i < sceneTimeline.length; i++) {
        const seg = sceneTimeline[i];
        const segW = usableBarW * (seg.end - seg.start);
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath();
        ctx.roundRect(cursorX, 38, segW, 8, 4);
        ctx.fill();

        const segFill =
          t >= seg.end ? 1 : t <= seg.start ? 0 : (t - seg.start) / (seg.end - seg.start);
        if (segFill > 0) {
          ctx.fillStyle = i === activeSceneIndex ? accent : '#ffffff';
          ctx.beginPath();
          ctx.roundRect(cursorX, 38, Math.max(4, segW * segFill), 8, 4);
          ctx.fill();
        }
        cursorX += segW + segGap;
      }

      // Top brand header + subtle scene pill
      if (logoImageRef.current) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(pad, 74, 84, 84, 16);
        ctx.fill();
        ctx.drawImage(logoImageRef.current, pad + 7, 81, 70, 70);
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
      const brandX = logoImageRef.current ? pad + 106 : pad;
      ctx.fillText(business.name.slice(0, 28), brandX, 112);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 22px "DM Sans", sans-serif';
      ctx.fillText(business.category, brandX, 146);

      // 4. Optional Feature Photo inside animated showcase frame
      const featImg = featureImageRef.current;
      if (featImg) {
        const isStoryFocus = activeScene.kind === 'story';
        const frameW =
          activeRatio === '9:16'
            ? W - pad * 2
            : isStoryFocus
            ? 460
            : 400;
        const frameH =
          activeRatio === '9:16'
            ? isStoryFocus
              ? 460
              : 380
            : isStoryFocus
            ? 300
            : 250;
        const frameX = activeRatio === '9:16' ? pad : W - pad - frameW;
        const frameY = activeRatio === '9:16' ? 215 : 195;

        const frameScale = isStoryFocus ? 1 + Math.sin(localT * Math.PI) * 0.025 : 1;

        ctx.save();
        ctx.translate(frameX + frameW / 2, frameY + frameH / 2);
        ctx.scale(frameScale, frameScale);
        ctx.translate(-(frameX + frameW / 2), -(frameY + frameH / 2));

        ctx.shadowColor = 'rgba(0,0,0,0.48)';
        ctx.shadowBlur = 28;
        ctx.shadowOffsetY = 12;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(frameX - 8, frameY - 8, frameW + 16, frameH + 16, 22);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        ctx.beginPath();
        ctx.roundRect(frameX, frameY, frameW, frameH, 16);
        ctx.clip();

        const kbZoom = 1 + localT * 0.14;
        const kbScale = Math.max(frameW / featImg.width, frameH / featImg.height) * kbZoom;
        const kdw = featImg.width * kbScale;
        const kdh = featImg.height * kbScale;
        ctx.drawImage(
          featImg,
          frameX + (frameW - kdw) / 2,
          frameY + (frameH - kdh) / 2,
          kdw,
          kdh
        );
        ctx.restore();
      }

      // 5. Kinetic Scene Content Rendering
      const enterAlpha = Math.min(1, localT * 3.8);
      const exitAlpha = localT > 0.88 ? Math.max(0.15, (1 - localT) / 0.12) : 1;
      const slideOffsetY = (1 - Math.min(1, localT * 3.6)) * 34;
      const contentTopRatio = featImg ? (activeRatio === '9:16' ? 0.44 : 0.49) : 0.31;

      ctx.save();
      ctx.globalAlpha = Math.min(enterAlpha, exitAlpha);

      if (activeScene.kind === 'hook') {
        const barRevealW = 124 * Math.min(1, localT * 4);
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.roundRect(pad, H * contentTopRatio + slideOffsetY, barRevealW, 11, 5);
        ctx.fill();

        ctx.fillStyle = promptTheme.secondaryGlow;
        ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(
          `${business.name.toUpperCase().slice(0, 26)} PRESENTS`,
          pad,
          H * contentTopRatio - 18 + slideOffsetY
        );

        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${activeRatio === '9:16' ? 66 : 54}px "Plus Jakarta Sans", sans-serif`;
        const lines = wrap(ctx, headline || business.name, W - pad * 2).slice(0, 4);
        let y = H * (contentTopRatio + 0.065) + slideOffsetY;
        lines.forEach((l, idx) => {
          const linePop = Math.min(1, Math.max(0, (localT - idx * 0.09) * 4.5));
          ctx.save();
          ctx.globalAlpha *= linePop;
          ctx.fillText(l, pad + (1 - linePop) * 24, y);
          ctx.restore();
          y += activeRatio === '9:16' ? 82 : 68;
        });
      } else if (activeScene.kind === 'story') {
        const cardY = H * contentTopRatio + slideOffsetY;
        const maxCardW = !featImg || activeRatio === '9:16' ? W - pad * 2 : W - pad * 2 - 480;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
        ctx.beginPath();
        ctx.roundRect(pad, cardY, maxCardW, activeRatio === '9:16' ? 350 : 280, 24);
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = promptTheme.secondaryGlow;
        ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('FEATURED STORY & OFFER', pad + 32, cardY + 52);

        const bodyCopy =
          storyBody?.trim() ||
          customPrompt?.trim() ||
          `${headline} — exclusively designed by ${business.name} with expert guidance and practical value.`;
        ctx.fillStyle = '#f8fafc';
        ctx.font = `600 ${activeRatio === '9:16' ? 34 : 28}px "DM Sans", sans-serif`;
        const storyLines = wrap(ctx, bodyCopy, maxCardW - 64).slice(0, 5);
        let sy = cardY + 104;
        storyLines.forEach((sl, idx) => {
          const sAlpha = Math.min(1, Math.max(0, (localT - idx * 0.08) * 4.5));
          ctx.save();
          ctx.globalAlpha *= sAlpha;
          ctx.fillText(sl, pad + 32, sy);
          ctx.restore();
          sy += activeRatio === '9:16' ? 48 : 39;
        });
      } else if (activeScene.kind === 'highlights') {
        ctx.fillStyle = promptTheme.secondaryGlow;
        ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('KEY HIGHLIGHTS', pad, H * contentTopRatio + slideOffsetY);

        const activeList =
          customHighlights.length > 0
            ? customHighlights
            : bullets.length > 0
            ? bullets.slice(0, 3)
            : ['100% Practical Training', 'Experienced Faculty', 'Limited Seats Available'];

        let y = H * (contentTopRatio + 0.07) + slideOffsetY;
        activeList.forEach((b, idx) => {
          const itemAlpha = Math.min(1, Math.max(0, (localT - idx * 0.14) * 4));
          const slideX = (1 - itemAlpha) * 32;
          ctx.save();
          ctx.globalAlpha *= itemAlpha;

          ctx.shadowColor = `${accent}44`;
          ctx.shadowBlur = 16;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
          ctx.beginPath();
          ctx.roundRect(pad + slideX, y - 44, W - pad * 2, 102, 18);
          ctx.fill();

          ctx.shadowBlur = 0;
          ctx.strokeStyle = `${accent}aa`;
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = '#10b981';
          ctx.beginPath();
          ctx.arc(pad + 34 + slideX, y + 7, 16, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(pad + 26 + slideX, y + 7);
          ctx.lineTo(pad + 32 + slideX, y + 13);
          ctx.lineTo(pad + 42 + slideX, y);
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.font = '600 31px "DM Sans", sans-serif';
          const bLines = wrap(ctx, b, W - pad * 2 - 96).slice(0, 2);
          bLines.forEach((bl, bIdx) => {
            ctx.fillText(
              bl,
              pad + 68 + slideX,
              y + 14 + bIdx * 35 - (bLines.length > 1 ? 14 : 0)
            );
          });
          ctx.restore();
          y += 124;
        });
      } else if (activeScene.kind === 'trust') {
        const trustY = H * contentTopRatio + slideOffsetY;
        ctx.fillStyle = promptTheme.secondaryGlow;
        ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(`WHY ${business.name.toUpperCase().slice(0, 22)}?`, pad, trustY);

        const trustCards = [
          { title: 'Trusted Local Brand', sub: business.address.slice(0, 42) },
          {
            title: 'Direct Support & Guidance',
            sub: `WhatsApp / Call: ${business.whatsappNumber || business.contactPhone}`,
          },
          {
            title: customCtaLabel || 'Fast Registration',
            sub: enhancements?.offerBadge ? `Active Offer: ${enhancements.offerBadge}` : 'Limited Batch Seats Open',
          },
        ];

        let ty = trustY + 58;
        trustCards.forEach((tc, idx) => {
          const itemAlpha = Math.min(1, Math.max(0, (localT - idx * 0.14) * 4));
          ctx.save();
          ctx.globalAlpha *= itemAlpha;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
          ctx.beginPath();
          ctx.roundRect(pad, ty - 34, W - pad * 2, 108, 18);
          ctx.fill();
          ctx.strokeStyle = `${promptTheme.secondaryGlow}99`;
          ctx.lineWidth = 2;
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
          ctx.fillText(tc.title, pad + 28, ty + 6);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = '500 24px "DM Sans", sans-serif';
          ctx.fillText(tc.sub, pad + 28, ty + 46);
          ctx.restore();
          ty += 126;
        });
      } else {
        // CTA Finale Scene
        const boxY = H * contentTopRatio + slideOffsetY;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
        ctx.beginPath();
        ctx.roundRect(pad, boxY, W - pad * 2, 230, 24);
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 41px "Plus Jakarta Sans", sans-serif';
        const ctaLines = wrap(
          ctx,
          cta || `Call or WhatsApp ${business.whatsappNumber} Today!`,
          W - pad * 2 - 64
        ).slice(0, 3);
        let y = boxY + 72;
        for (const cl of ctaLines) {
          ctx.fillText(cl, pad + 32, y);
          y += 52;
        }

        const buttonText = (customCtaLabel || 'Enroll Now').toUpperCase() + '  →';
        const pulse = 1 + 0.045 * Math.sin(elapsedMs * 0.0085);
        const btnW = Math.min(W - pad * 2, 480);
        const btnH = 84;
        const btnCx = W / 2;
        const btnCy = boxY + 296;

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
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 32px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(buttonText, 0, 2);
        ctx.restore();
      }

      ctx.restore();

      // Subtle scene cut flash
      if (activeSceneIndex > 0 && localT < 0.1) {
        ctx.save();
        ctx.fillStyle = `rgba(255, 255, 255, ${(1 - localT / 0.1) * 0.16})`;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }

      // Animated Pop-in Starburst Offer Badge
      if (offerBadgeText) {
        drawAnimatedStarburstBadge(
          ctx,
          W - pad - 110,
          190,
          offerBadgeText,
          elapsedMs,
          accent,
          '#b91c1c'
        );
      }

      // Persistent Business Footer
      const footerH = websiteHandle ? 195 : 160;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
      ctx.fillRect(0, H - footerH, W, footerH);
      ctx.fillStyle = accent;
      ctx.fillRect(0, H - footerH, W, 5);

      const phoneNum = business.whatsappNumber || business.contactPhone;
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`WhatsApp / Call: ${phoneNum}`, pad, H - footerH + 54);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 24px "DM Sans", sans-serif';
      ctx.fillText(business.address.slice(0, 56), pad, H - footerH + 96);

      if (websiteHandle) {
        drawGlobeIcon(ctx, pad + 12, H - footerH + 136, 11, '#93c5fd');
        ctx.fillStyle = '#93c5fd';
        ctx.font = '600 24px "DM Sans", sans-serif';
        ctx.fillText(websiteHandle.slice(0, 50), pad + 34, H - footerH + 144);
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
  const activeSceneLabel = sceneTimeline[activeSceneIdx]?.label || 'Scene 1';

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
              AI Short Promo Video ({safeDuration}s · {activeRatio} · {W}×{H})
            </h4>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-600">
            {(progressDisplay * safeDuration).toFixed(1)}s / {safeDuration}.0s
          </span>
        </div>

        {/* Interactive Scrubbable Scene Timeline */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] text-slate-600">
            <span className="font-semibold text-blue-700">
              Scene {activeSceneIdx + 1}/{sceneTimeline.length}: {activeSceneLabel}
            </span>
            <span className="text-slate-500">Grade: {promptTheme.themeName}</span>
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
              Shuffle Motion & Grade
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CAMERA_MOTION_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={isRecording}
                onClick={() => setMotionOverride(opt.id)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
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
          Multi-scene choreography ({sceneTimeline.length} timed scenes across {safeDuration}s) with
          prompt-matched color grading, kinetic text reveals, animated offer badge, and Web Audio (
          {activeMood}).
        </p>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            disabled={isRecording}
            onClick={() => setIsPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restart
          </button>

          <button
            type="button"
            disabled={activeMood === 'Mute' || isRecording}
            onClick={() => setPreviewAudioOn((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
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
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60 transition-colors"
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
