import { useEffect, useRef, useState } from 'react';
import { Download, Send, Sliders } from 'lucide-react';
import type { BusinessProfile } from '../types';
import { PRESET_BACKDROPS } from '../services/festivalData';

export type OverlayLayout = 'bottom-bar' | 'top-bottom' | 'floating-card' | 'corner-badge';

interface BrandOverlayCanvasProps {
  business: BusinessProfile;
  imageUrl: string;
  headline: string;
  subtext: string;
  onImageBackdropChange?: (url: string) => void;
  onExportForSocial?: (dataUrl: string) => void;
}

export function BrandOverlayCanvas({
  business,
  imageUrl,
  headline,
  subtext,
  onImageBackdropChange,
  onExportForSocial,
}: BrandOverlayCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [layout, setLayout] = useState<OverlayLayout>('bottom-bar');
  const [overlayText, setOverlayText] = useState(headline);
  const [overlaySubtext, setOverlaySubtext] = useState(subtext);
  const [textColor, setTextColor] = useState('#ffffff');
  const [accentColor, setAccentColor] = useState(business.brandColor || '#1d4ed8');
  const [fontScale, setFontScale] = useState(1);

  useEffect(() => {
    setOverlayText(headline);
  }, [headline]);

  useEffect(() => {
    setOverlaySubtext(subtext);
  }, [subtext]);

  useEffect(() => {
    setAccentColor(business.brandColor || '#1d4ed8');
  }, [business.brandColor]);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1080;
    const H = 1080;
    canvas.width = W;
    canvas.height = H;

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

    async function draw() {
      if (!ctx || cancelled) return;
      const bgImg = await loadImg(imageUrl);
      const logoImg = business.logoDataUrl ? await loadImg(business.logoDataUrl) : null;
      if (cancelled) return;

      // 1. Background cover
      if (bgImg) {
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

      // 2. Measured contrast scrim
      if (layout === 'bottom-bar') {
        const scrim = ctx.createLinearGradient(0, H * 0.38, 0, H);
        scrim.addColorStop(0, 'rgba(15, 23, 42, 0)');
        scrim.addColorStop(0.55, 'rgba(15, 23, 42, 0.72)');
        scrim.addColorStop(1, 'rgba(15, 23, 42, 0.94)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, W, H);
      } else if (layout === 'top-bottom') {
        const topScrim = ctx.createLinearGradient(0, 0, 0, 260);
        topScrim.addColorStop(0, 'rgba(15, 23, 42, 0.9)');
        topScrim.addColorStop(1, 'rgba(15, 23, 42, 0)');
        ctx.fillStyle = topScrim;
        ctx.fillRect(0, 0, W, 260);

        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.fillRect(0, H - 300, W, 300);
      } else if (layout === 'floating-card') {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.beginPath();
        ctx.roundRect(64, H - 430, W - 128, 366, 28);
        ctx.fill();
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 4;
        ctx.stroke();
      } else {
        const scrim = ctx.createLinearGradient(0, H * 0.55, 0, H);
        scrim.addColorStop(0, 'rgba(15, 23, 42, 0)');
        scrim.addColorStop(1, 'rgba(15, 23, 42, 0.9)');
        ctx.fillStyle = scrim;
        ctx.fillRect(0, 0, W, H);
      }

      // 3. Top Header Brand Strip / Logo
      const pad = 64;
      if (logoImg) {
        const logoSize = 96;
        const lx = layout === 'corner-badge' ? W - pad - logoSize : pad;
        const ly = pad;
        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(lx - 8, ly - 8, logoSize + 16, logoSize + 16, 18);
        ctx.fill();
        ctx.drawImage(logoImg, lx, ly, logoSize, logoSize);
        ctx.restore();
      }

      if (layout === 'top-bottom') {
        ctx.fillStyle = textColor;
        ctx.font = '700 36px "Plus Jakarta Sans", sans-serif';
        const textStartX = logoImg ? pad + 130 : pad;
        ctx.fillText(business.name.slice(0, 34), textStartX, pad + 44);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '500 22px "DM Sans", sans-serif';
        ctx.fillText(business.category, textStartX, pad + 80);
      }

      // 4. Headline & Offer Subtext
      const contentX = layout === 'floating-card' ? 104 : pad;
      const maxTextW = layout === 'floating-card' ? W - 208 : W - pad * 2;
      const headlineSize = Math.round(54 * fontScale);

      ctx.fillStyle = textColor;
      ctx.font = `800 ${headlineSize}px "Plus Jakarta Sans", sans-serif`;
      const headlineLines = wrapLines(ctx, overlayText || business.name, maxTextW).slice(0, 3);

      let cursorY =
        layout === 'floating-card'
          ? H - 350
          : layout === 'top-bottom'
          ? H - 235
          : H - 335;

      // Accent bar above headline
      ctx.fillStyle = accentColor;
      ctx.fillRect(contentX, cursorY - headlineSize - 18, 88, 8);

      ctx.fillStyle = textColor;
      for (const line of headlineLines) {
        ctx.fillText(line, contentX, cursorY);
        cursorY += Math.round(headlineSize * 1.18);
      }

      if (overlaySubtext.trim()) {
        ctx.fillStyle = '#e2e8f0';
        ctx.font = `500 ${Math.round(26 * fontScale)}px "DM Sans", sans-serif`;
        const subLines = wrapLines(ctx, overlaySubtext, maxTextW).slice(0, 2);
        cursorY += 8;
        for (const sLine of subLines) {
          ctx.fillText(sLine, contentX, cursorY);
          cursorY += Math.round(34 * fontScale);
        }
      }

      // 5. Business Footer Bar (Name, Phone, Address)
      const footerY = layout === 'floating-card' ? H - 104 : H - 64;
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(contentX, footerY - 54);
      ctx.lineTo(W - contentX, footerY - 54);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
      const brandLabel = layout === 'top-bottom' ? `Call / WhatsApp: ${business.whatsappNumber || business.contactPhone}` : business.name;
      ctx.fillText(brandLabel, contentX, footerY - 14);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 22px "DM Sans", sans-serif';
      const contactLine =
        layout === 'top-bottom'
          ? business.address
          : `${business.whatsappNumber || business.contactPhone}  ·  ${business.address}`;
      ctx.fillText(contactLine.slice(0, 62), contentX, footerY + 20);
    }

    void draw();
    return () => {
      cancelled = true;
    };
  }, [business, imageUrl, overlayText, overlaySubtext, layout, textColor, accentColor, fontScale]);

  function handleDownloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png', 1.0);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${business.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-poster.png`;
    a.click();
  }

  function handleSendToAutopost() {
    const canvas = canvasRef.current;
    if (!canvas || !onExportForSocial) return;
    onExportForSocial(canvas.toDataURL('image/png', 0.92));
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 bg-slate-900 rounded-xl p-4 flex items-center justify-center border border-slate-200">
        <canvas
          ref={canvasRef}
          className="w-full max-w-[480px] aspect-square rounded-lg shadow-lg bg-slate-950"
        />
      </div>

      <div className="lg:col-span-5 space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Sliders className="h-4 w-4 text-blue-700" />
          <h4 className="font-display text-sm font-bold text-slate-900">
            Brand Overlay Studio
          </h4>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Overlay Layout Position
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['bottom-bar', 'Bottom Bar'],
                ['top-bottom', 'Top & Bottom'],
                ['floating-card', 'Floating Card'],
                ['corner-badge', 'Corner Logo'],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setLayout(val)}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                  layout === val
                    ? 'border-blue-700 bg-blue-50 text-blue-800'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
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

        {onImageBackdropChange && (
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Switch Visual Backdrop
            </label>
            <div className="grid grid-cols-3 gap-2">
              {PRESET_BACKDROPS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onImageBackdropChange(item.url)}
                  className="rounded-lg border border-slate-200 overflow-hidden text-left hover:border-blue-600 transition-colors"
                >
                  <img
                    src={item.url}
                    alt={item.label}
                    referrerPolicy="no-referrer"
                    className="h-10 w-full object-cover"
                  />
                  <span className="block truncate px-1.5 py-1 text-[11px] font-medium text-slate-700">
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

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
