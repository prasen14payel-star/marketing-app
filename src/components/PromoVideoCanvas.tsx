import { useEffect, useRef, useState } from 'react';
import {
  Download,
  Film,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  BusinessProfile,
  CreativeEnhancements,
  CreativeFormatRatio,
  VideoMusicMood,
} from '../types';
import { startSynthAudio, type SynthSessionHandle } from '../services/synthAudioService';
import { JIT_DEFAULT_LOGO_URL } from '../services/storageService';

interface PromoVideoCanvasProps {
  business: BusinessProfile;
  imageUrl: string;
  headline: string;
  bullets: string[];
  cta: string;
  aspect?: CreativeFormatRatio;
  enhancements?: CreativeEnhancements;
}

export function PromoVideoCanvas({
  business,
  imageUrl,
  headline,
  bullets,
  cta,
  aspect,
  enhancements,
}: PromoVideoCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  const logoImageRef = useRef<HTMLImageElement | null>(null);
  const featureImageRef = useRef<HTMLImageElement | null>(null);
  const previewAudioRef = useRef<SynthSessionHandle | null>(null);

  const [isPlaying, setIsPlaying] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [previewAudioOn, setPreviewAudioOn] = useState(false);
  const [progress, setProgress] = useState(0);
  const startTimeRef = useRef<number>(performance.now());

  const activeRatio: CreativeFormatRatio = enhancements?.aspectRatio || aspect || '9:16';
  const activeMood: VideoMusicMood = enhancements?.musicMood || 'Upbeat Corporate';
  const DURATION_MS = 9000;
  const W = 1080;
  const H = activeRatio === '9:16' ? 1920 : 1080;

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

    function wrap(
      context: CanvasRenderingContext2D,
      text: string,
      maxWidth: number
    ): string[] {
      const words = text.trim().split(/\s+/);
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
      elapsedMs: number
    ) {
      const popT = Math.min(1, (elapsedMs % DURATION_MS) / 550);
      // Slight elastic overshoot
      const bounceScale =
        popT < 0.7 ? (popT / 0.7) * 1.12 : 1.12 - ((popT - 0.7) / 0.3) * 0.12;
      const idleWiggle = Math.sin(elapsedMs * 0.004) * 0.03;

      context.save();
      context.translate(cx, cy);
      context.scale(bounceScale, bounceScale);
      context.rotate(-0.14 + idleWiggle);

      const points = 16;
      const outerR = 112;
      const innerR = 92;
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

      context.fillStyle = '#ffffff';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      const words = label.trim().toUpperCase().split(/\s+/);
      if (words.length >= 2 && label.length > 9) {
        context.font = '800 24px "Plus Jakarta Sans", sans-serif';
        const mid = Math.ceil(words.length / 2);
        context.fillText(words.slice(0, mid).join(' '), 0, -14);
        context.fillText(words.slice(mid).join(' '), 0, 16);
      } else {
        context.font =
          label.length > 9
            ? '800 23px "Plus Jakarta Sans", sans-serif'
            : '800 28px "Plus Jakarta Sans", sans-serif';
        context.fillText(label.toUpperCase(), 0, 0);
      }
      context.restore();
    }

    function renderFrame(elapsedMs: number) {
      if (!ctx) return;
      const t = (elapsedMs % DURATION_MS) / DURATION_MS; // 0..1
      setProgress(t);

      // Background Ken Burns slow zoom
      const bg = bgImageRef.current;
      if (bg) {
        const zoom = 1 + t * 0.1;
        const scale = Math.max(W / bg.width, H / bg.height) * zoom;
        const dw = bg.width * scale;
        const dh = bg.height * scale;
        ctx.drawImage(bg, (W - dw) / 2, (H - dh) / 2, dw, dh);
      } else {
        const grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, '#0f172a');
        grad.addColorStop(1, business.brandColor || '#1d4ed8');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
      }

      // Scrim
      const scrim = ctx.createLinearGradient(0, 0, 0, H);
      scrim.addColorStop(0, 'rgba(15, 23, 42, 0.74)');
      scrim.addColorStop(0.45, 'rgba(15, 23, 42, 0.56)');
      scrim.addColorStop(1, 'rgba(15, 23, 42, 0.95)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, W, H);

      const pad = 64;
      const accent = business.brandColor || '#2563eb';
      const customHighlights = (enhancements?.highlights ?? [])
        .map((h) => h.trim())
        .filter(Boolean)
        .slice(0, 3);
      const offerBadgeText = enhancements?.offerBadge?.trim() || '';
      const customCtaLabel = enhancements?.ctaLabel?.trim() || '';
      const websiteHandle = enhancements?.websiteHandle?.trim() || '';

      // Top slide progress bar
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(pad, 40, W - pad * 2, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(pad, 40, (W - pad * 2) * t, 8);

      // Top brand header
      if (logoImageRef.current) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(pad, 78, 86, 86, 16);
        ctx.fill();
        ctx.drawImage(logoImageRef.current, pad + 8, 86, 70, 70);
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 32px "Plus Jakarta Sans", sans-serif';
      const brandX = logoImageRef.current ? pad + 110 : pad;
      ctx.fillText(business.name.slice(0, 28), brandX, 118);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 22px "DM Sans", sans-serif';
      ctx.fillText(business.category, brandX, 152);

      // Optional Feature Photo with smooth Ken Burns zoom inside framed showcase card
      const featImg = featureImageRef.current;
      if (featImg) {
        const frameW = activeRatio === '9:16' ? W - pad * 2 : 420;
        const frameH = activeRatio === '9:16' ? 420 : 260;
        const frameX = activeRatio === '9:16' ? pad : W - pad - frameW;
        const frameY = activeRatio === '9:16' ? 230 : 210;

        ctx.save();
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

        const kbZoom = 1 + t * 0.14;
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

      // Slide routing: 0..0.34 (Hook), 0.34..0.70 (Highlights), 0.70..1.0 (CTA)
      const slideIdx = t < 0.34 ? 0 : t < 0.7 ? 1 : 2;
      const localT =
        slideIdx === 0
          ? t / 0.34
          : slideIdx === 1
          ? (t - 0.34) / 0.36
          : (t - 0.7) / 0.3;

      const enterAlpha = Math.min(1, localT * 3.5);
      const slideOffsetY = (1 - Math.min(1, localT * 3.5)) * 30;
      const contentTopRatio = featImg ? (activeRatio === '9:16' ? 0.43 : 0.49) : 0.34;

      ctx.save();
      ctx.globalAlpha = enterAlpha;

      if (slideIdx === 0) {
        ctx.fillStyle = accent;
        ctx.fillRect(pad, H * contentTopRatio + slideOffsetY, 108, 10);
        ctx.fillStyle = '#ffffff';
        ctx.font = `800 ${activeRatio === '9:16' ? 66 : 56}px "Plus Jakarta Sans", sans-serif`;
        const lines = wrap(ctx, headline || business.name, W - pad * 2).slice(0, 4);
        let y = H * (contentTopRatio + 0.06) + slideOffsetY;
        for (const l of lines) {
          ctx.fillText(l, pad, y);
          y += activeRatio === '9:16' ? 82 : 70;
        }
      } else if (slideIdx === 1) {
        ctx.fillStyle = '#93c5fd';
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
          ctx.save();
          ctx.globalAlpha = itemAlpha;

          ctx.shadowColor = 'rgba(16, 185, 129, 0.3)';
          ctx.shadowBlur = 16;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
          ctx.beginPath();
          ctx.roundRect(pad, y - 44, W - pad * 2, 102, 18);
          ctx.fill();

          ctx.shadowBlur = 0;
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.68)';
          ctx.lineWidth = 2;
          ctx.stroke();

          // Glowing checkmark pill
          ctx.fillStyle = '#10b981';
          ctx.beginPath();
          ctx.arc(pad + 34, y + 7, 16, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(pad + 26, y + 7);
          ctx.lineTo(pad + 32, y + 13);
          ctx.lineTo(pad + 42, y);
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.font = '600 32px "DM Sans", sans-serif';
          const bLines = wrap(ctx, b, W - pad * 2 - 92).slice(0, 2);
          bLines.forEach((bl, bIdx) => {
            ctx.fillText(bl, pad + 68, y + 14 + bIdx * 36 - (bLines.length > 1 ? 14 : 0));
          });
          ctx.restore();
          y += 126;
        });
      } else {
        // Slide 3: Offer summary + Pulsing 3D CTA Button
        const boxY = H * contentTopRatio + slideOffsetY;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
        ctx.beginPath();
        ctx.roundRect(pad, boxY, W - pad * 2, 230, 24);
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 42px "Plus Jakarta Sans", sans-serif';
        const ctaLines = wrap(
          ctx,
          cta || `Call or WhatsApp ${business.whatsappNumber} Today!`,
          W - pad * 2 - 64
        ).slice(0, 3);
        let y = boxY + 72;
        for (const cl of ctaLines) {
          ctx.fillText(cl, pad + 32, y);
          y += 54;
        }

        // Pulsing 3D CTA Button Pill
        const buttonText = (customCtaLabel || 'Enroll Now').toUpperCase() + '  →';
        const pulse = 1 + 0.04 * Math.sin(elapsedMs * 0.008);
        const btnW = Math.min(W - pad * 2, 480);
        const btnH = 84;
        const btnCx = W / 2;
        const btnCy = boxY + 295;

        ctx.save();
        ctx.translate(btnCx, btnCy);
        ctx.scale(pulse, pulse);
        ctx.shadowColor = 'rgba(245, 158, 11, 0.5)';
        ctx.shadowBlur = 24;
        ctx.shadowOffsetY = 8;

        const ctaGrad = ctx.createLinearGradient(-btnW / 2, -btnH / 2, btnW / 2, btnH / 2);
        ctaGrad.addColorStop(0, '#f59e0b');
        ctaGrad.addColorStop(1, '#ea580c');
        ctx.fillStyle = ctaGrad;
        ctx.beginPath();
        ctx.roundRect(-btnW / 2, -btnH / 2, btnW, btnH, 20);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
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

      // Animated Pop-in Starburst Offer Badge
      if (offerBadgeText) {
        drawAnimatedStarburstBadge(ctx, W - pad - 115, 195, offerBadgeText, elapsedMs);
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
      if (isPlaying) {
        renderFrame(now - startTimeRef.current);
      } else {
        renderFrame(progress * DURATION_MS);
      }
      rafId = requestAnimationFrame(loop);
    }

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [business, headline, bullets, cta, activeRatio, enhancements, W, H, isPlaying, progress]);

  async function handleExportVideo() {
    const canvas = canvasRef.current;
    if (!canvas || typeof canvas.captureStream !== 'function') return;

    setIsRecording(true);
    setIsPlaying(true);
    startTimeRef.current = performance.now();

    const videoStream = canvas.captureStream(30);
    const synthHandle = startSynthAudio(activeMood, {
      outputToSpeakers: false,
      createMediaStream: true,
    });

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

    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onstop = () => {
      synthHandle.stop();
      const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${business.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${activeRatio.replace(':', 'x')}-promo-reel.webm`;
      a.click();
      URL.revokeObjectURL(url);
      setIsRecording(false);
    };

    recorder.start();
    setTimeout(() => {
      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
    }, DURATION_MS);
  }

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
              AI Short Promo Video ({activeRatio} · {W}×{H})
            </h4>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {(progress * 9).toFixed(1)}s / 9.0s
          </span>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          Combines your visual backdrop, Ken Burns showcase zoom, animated offer badge, glowing
          highlights, pulsing CTA, and built-in Web Audio soundtrack ({activeMood}).
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {isPlaying ? 'Pause' : 'Play'}
          </button>

          <button
            type="button"
            onClick={() => {
              startTimeRef.current = performance.now();
              setIsPlaying(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restart
          </button>

          <button
            type="button"
            disabled={activeMood === 'Mute'}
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
            {isRecording ? 'Recording 9s Video...' : 'Export & Download Video'}
          </button>
        </div>
      </div>
    </div>
  );
}
