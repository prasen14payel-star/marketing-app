import { useEffect, useRef, useState } from 'react';
import { Download, Film, Pause, Play, RotateCcw } from 'lucide-react';
import type { BusinessProfile } from '../types';

interface PromoVideoCanvasProps {
  business: BusinessProfile;
  imageUrl: string;
  headline: string;
  bullets: string[];
  cta: string;
  aspect?: '9:16' | '1:1';
}

export function PromoVideoCanvas({
  business,
  imageUrl,
  headline,
  bullets,
  cta,
  aspect = '9:16',
}: PromoVideoCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bgImageRef = useRef<HTMLImageElement | null>(null);
  const logoImageRef = useRef<HTMLImageElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [progress, setProgress] = useState(0);
  const startTimeRef = useRef<number>(performance.now());

  const DURATION_MS = 9000;
  const W = aspect === '9:16' ? 720 : 1080;
  const H = aspect === '9:16' ? 1280 : 1080;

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
    if (business.logoDataUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        logoImageRef.current = img;
      };
      img.src = business.logoDataUrl;
    }
  }, [business.logoDataUrl]);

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
      scrim.addColorStop(0, 'rgba(15, 23, 42, 0.72)');
      scrim.addColorStop(0.45, 'rgba(15, 23, 42, 0.56)');
      scrim.addColorStop(1, 'rgba(15, 23, 42, 0.94)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, W, H);

      const pad = 56;
      const accent = business.brandColor || '#2563eb';

      // Top slide progress bar
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.fillRect(pad, 36, W - pad * 2, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(pad, 36, (W - pad * 2) * t, 6);

      // Top brand header
      if (logoImageRef.current) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(pad, 68, 72, 72, 14);
        ctx.fill();
        ctx.drawImage(logoImageRef.current, pad + 6, 74, 60, 60);
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
      const brandX = logoImageRef.current ? pad + 92 : pad;
      ctx.fillText(business.name.slice(0, 28), brandX, 102);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 20px "DM Sans", sans-serif';
      ctx.fillText(business.category, brandX, 134);

      // Slide routing: 0..0.34 (Hook), 0.34..0.70 (Bullets), 0.70..1.0 (CTA)
      const slideIdx = t < 0.34 ? 0 : t < 0.7 ? 1 : 2;
      const localT =
        slideIdx === 0
          ? t / 0.34
          : slideIdx === 1
          ? (t - 0.34) / 0.36
          : (t - 0.7) / 0.3;

      const enterAlpha = Math.min(1, localT * 3.5);
      const slideOffsetY = (1 - Math.min(1, localT * 3.5)) * 28;

      ctx.save();
      ctx.globalAlpha = enterAlpha;

      if (slideIdx === 0) {
        ctx.fillStyle = accent;
        ctx.fillRect(pad, H * 0.35 + slideOffsetY, 96, 8);
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 54px "Plus Jakarta Sans", sans-serif';
        const lines = wrap(ctx, headline || business.name, W - pad * 2).slice(0, 4);
        let y = H * 0.42 + slideOffsetY;
        for (const l of lines) {
          ctx.fillText(l, pad, y);
          y += 68;
        }
      } else if (slideIdx === 1) {
        ctx.fillStyle = '#93c5fd';
        ctx.font = '700 24px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('KEY HIGHLIGHTS', pad, H * 0.33 + slideOffsetY);

        const safeBullets =
          bullets.length > 0
            ? bullets.slice(0, 3)
            : ['Quality Training & Support', 'Expert Guidance', 'Limited Seats Available'];
        let y = H * 0.41 + slideOffsetY;
        safeBullets.forEach((b, idx) => {
          const itemAlpha = Math.min(1, Math.max(0, (localT - idx * 0.14) * 4));
          ctx.save();
          ctx.globalAlpha = itemAlpha;
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.beginPath();
          ctx.roundRect(pad, y - 40, W - pad * 2, 92, 16);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = '600 28px "DM Sans", sans-serif';
          const bLines = wrap(ctx, `0${idx + 1}. ${b}`, W - pad * 2 - 40).slice(0, 2);
          bLines.forEach((bl, bIdx) => {
            ctx.fillText(bl, pad + 20, y + bIdx * 34);
          });
          ctx.restore();
          y += 118;
        });
      } else {
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.roundRect(pad, H * 0.36 + slideOffsetY, W - pad * 2, 220, 24);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 40px "Plus Jakarta Sans", sans-serif';
        const ctaLines = wrap(
          ctx,
          cta || `Call or WhatsApp ${business.whatsappNumber} Today!`,
          W - pad * 2 - 48
        ).slice(0, 3);
        let y = H * 0.44 + slideOffsetY;
        for (const cl of ctaLines) {
          ctx.fillText(cl, pad + 24, y);
          y += 52;
        }
      }

      ctx.restore();

      // Persistent Business Footer
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(0, H - 150, W, 150);
      ctx.fillStyle = accent;
      ctx.fillRect(0, H - 150, W, 4);

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(
        `WhatsApp / Call: ${business.whatsappNumber || business.contactPhone}`,
        pad,
        H - 90
      );
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 22px "DM Sans", sans-serif';
      ctx.fillText(business.address.slice(0, 52), pad, H - 46);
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
  }, [business, headline, bullets, cta, aspect, W, H, isPlaying, progress]);

  async function handleExportVideo() {
    const canvas = canvasRef.current;
    if (!canvas || typeof canvas.captureStream !== 'function') return;

    setIsRecording(true);
    setIsPlaying(true);
    startTimeRef.current = performance.now();

    const stream = canvas.captureStream(30);
    const preferredTypes = [
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm',
    ];
    const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
    const recorder = mimeType
      ? new MediaRecorder(stream, { mimeType })
      : new MediaRecorder(stream);

    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${business.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-promo-reel.webm`;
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
            aspect === '9:16' ? 'w-full max-w-[290px] aspect-[9/16]' : 'w-full max-w-[420px] aspect-square'
          }`}
        />
      </div>

      <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Film className="h-4 w-4 text-blue-700" />
            <h4 className="font-display text-sm font-bold text-slate-900">
              AI Short Promo Video Generator ({aspect})
            </h4>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {(progress * 9).toFixed(1)}s / 9.0s
          </span>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          Automatically combines your promotional visual backdrop, 3 kinetic offer slides, and
          your persistent business contact footer into an exportable WebM Reel/Story video.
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
