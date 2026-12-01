import { useEffect, useRef, useState } from 'react';
import { Download, Send, Sliders } from 'lucide-react';
import type { BusinessProfile, CreativeEnhancements, CreativeFormatRatio } from '../types';
import { PRESET_BACKDROPS } from '../services/festivalData';
import { JIT_DEFAULT_LOGO_URL } from '../services/storageService';

export type OverlayLayout = 'bottom-bar' | 'top-bottom' | 'floating-card' | 'corner-badge';

interface BrandOverlayCanvasProps {
  business: BusinessProfile;
  imageUrl: string;
  headline: string;
  subtext: string;
  enhancements?: CreativeEnhancements;
  onAspectChange?: (ratio: CreativeFormatRatio) => void;
  onImageBackdropChange?: (url: string) => void;
  onExportForSocial?: (dataUrl: string) => void;
}

export function BrandOverlayCanvas({
  business,
  imageUrl,
  headline,
  subtext,
  enhancements,
  onAspectChange,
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
  const [localRatio, setLocalRatio] = useState<CreativeFormatRatio>(
    enhancements?.aspectRatio || '1:1'
  );

  const activeRatio: CreativeFormatRatio = enhancements?.aspectRatio || localRatio;
  const W = 1080;
  const H = activeRatio === '9:16' ? 1920 : 1080;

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
    if (enhancements?.aspectRatio) {
      setLocalRatio(enhancements.aspectRatio);
    }
  }, [enhancements?.aspectRatio]);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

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

    function drawStarburstBadge(
      context: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      label: string
    ) {
      context.save();
      context.translate(cx, cy);
      context.rotate(-0.14);

      // Multi-point starburst polygon
      const points = 16;
      const outerR = 112;
      const innerR = 92;
      context.shadowColor = 'rgba(0, 0, 0, 0.45)';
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

      // Inner crisp ring
      context.beginPath();
      context.arc(0, 0, innerR - 10, 0, Math.PI * 2);
      context.strokeStyle = 'rgba(255,255,255,0.45)';
      context.lineWidth = 2;
      context.stroke();

      // Badge text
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
        context.font = label.length > 9 ? '800 23px "Plus Jakarta Sans", sans-serif' : '800 28px "Plus Jakarta Sans", sans-serif';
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
      const [bgImg, logoImg, featureImg] = await Promise.all([
        loadImg(imageUrl),
        loadImg(business.logoDataUrl || JIT_DEFAULT_LOGO_URL),
        enhancements?.featureImageUrl
          ? loadImg(enhancements.featureImageUrl)
          : Promise.resolve(null),
      ]);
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

      const activeHighlights = (enhancements?.highlights ?? [])
        .map((h) => h.trim())
        .filter(Boolean)
        .slice(0, 3);
      const offerBadgeText = enhancements?.offerBadge?.trim() || '';
      const customCtaLabel = enhancements?.ctaLabel?.trim() || '';
      const websiteHandle = enhancements?.websiteHandle?.trim() || '';

      // 2. Measured contrast scrim
      if (layout === 'bottom-bar') {
        const scrim = ctx.createLinearGradient(0, H * 0.28, 0, H);
        scrim.addColorStop(0, 'rgba(15, 23, 42, 0.08)');
        scrim.addColorStop(0.5, 'rgba(15, 23, 42, 0.76)');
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
      } else if (layout === 'floating-card') {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
        ctx.fillRect(0, 0, W, H);
      } else {
        const scrim = ctx.createLinearGradient(0, H * 0.38, 0, H);
        scrim.addColorStop(0, 'rgba(15, 23, 42, 0.05)');
        scrim.addColorStop(1, 'rgba(15, 23, 42, 0.94)');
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

      if (layout === 'top-bottom') {
        ctx.fillStyle = textColor;
        ctx.font = '700 36px "Plus Jakarta Sans", sans-serif';
        const textStartX = logoImg ? pad + 130 : pad;
        ctx.fillText(business.name.slice(0, 32), textStartX, pad + 44);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '500 22px "DM Sans", sans-serif';
        ctx.fillText(business.category, textStartX, pad + 80);
      }

      // 4. Optional Feature / Product Showcase Photo inside angled studio frame
      if (featureImg) {
        ctx.save();
        const frameW = activeRatio === '9:16' ? 680 : 390;
        const frameH = activeRatio === '9:16' ? 460 : 280;
        const frameCenterX = activeRatio === '9:16' ? W / 2 : W - pad - frameW / 2 - 12;
        const frameCenterY =
          activeRatio === '9:16'
            ? 490
            : layout === 'top-bottom'
            ? 340
            : 250;

        ctx.translate(frameCenterX, frameCenterY);
        ctx.rotate(activeRatio === '9:16' ? -0.025 : 0.045);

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
      const contentX = layout === 'floating-card' ? 104 : pad;
      const maxTextW = layout === 'floating-card' ? W - 208 : W - pad * 2;
      const headlineSize = Math.round((activeRatio === '9:16' ? 60 : 52) * fontScale);

      ctx.font = `800 ${headlineSize}px "Plus Jakarta Sans", sans-serif`;
      const headlineLines = wrapLines(ctx, overlayText || business.name, maxTextW).slice(0, 3);
      const headlineBlockH = headlineLines.length * Math.round(headlineSize * 1.18);

      ctx.font = `500 ${Math.round(25 * fontScale)}px "DM Sans", sans-serif`;
      const subLines = overlaySubtext.trim()
        ? wrapLines(ctx, overlaySubtext, maxTextW).slice(0, 2)
        : [];
      const subBlockH = subLines.length > 0 ? 12 + subLines.length * Math.round(33 * fontScale) : 0;

      const highlightsBlockH = activeHighlights.length > 0 ? 22 + activeHighlights.length * 48 : 0;
      const ctaBlockH = customCtaLabel ? 92 : 0;

      const footerHeight = websiteHandle ? 132 : 104;
      const footerTopY = H - (layout === 'floating-card' ? 64 : 40) - footerHeight;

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
      }

      // Accent bar above headline
      ctx.fillStyle = accentColor;
      ctx.fillRect(contentX, cursorY - headlineSize - 18, 92, 8);

      // Headline
      ctx.fillStyle = textColor;
      ctx.font = `800 ${headlineSize}px "Plus Jakarta Sans", sans-serif`;
      for (const line of headlineLines) {
        ctx.fillText(line, contentX, cursorY);
        cursorY += Math.round(headlineSize * 1.18);
      }

      // Subtext
      if (subLines.length > 0) {
        ctx.fillStyle = '#e2e8f0';
        ctx.font = `500 ${Math.round(25 * fontScale)}px "DM Sans", sans-serif`;
        cursorY += 8;
        for (const sLine of subLines) {
          ctx.fillText(sLine, contentX, cursorY);
          cursorY += Math.round(33 * fontScale);
        }
      }

      // 6. Optional 3 Quick Key Highlights (glowing checkmark pills)
      if (activeHighlights.length > 0) {
        cursorY += 16;
        for (const hl of activeHighlights) {
          ctx.save();
          ctx.font = '600 22px "DM Sans", sans-serif';
          const pillTextW = Math.min(maxTextW - 60, ctx.measureText(hl).width);
          const pillW = pillTextW + 64;
          const pillH = 38;
          const pillY = cursorY - 26;

          ctx.shadowColor = 'rgba(16, 185, 129, 0.38)';
          ctx.shadowBlur = 12;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.beginPath();
          ctx.roundRect(contentX, pillY, pillW, pillH, 10);
          ctx.fill();

          ctx.shadowBlur = 0;
          ctx.strokeStyle = 'rgba(52, 211, 153, 0.72)';
          ctx.lineWidth = 1.8;
          ctx.stroke();

          // Checkmark circle
          ctx.fillStyle = '#10b981';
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
        ctx.font = '800 26px "Plus Jakarta Sans", sans-serif';
        const btnText = `${customCtaLabel.toUpperCase()}  →`;
        const btnW = Math.min(maxTextW, Math.max(250, ctx.measureText(btnText).width + 64));
        const btnH = 58;
        const btnY = cursorY - 32;

        // 3D bottom lip shadow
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
        ctaGrad.addColorStop(0, '#f59e0b');
        ctaGrad.addColorStop(1, '#ea580c');
        ctx.fillStyle = ctaGrad;
        ctx.beginPath();
        ctx.roundRect(contentX, btnY, btnW, btnH, 16);
        ctx.fill();

        // Specular highlight top border
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.fillText(btnText, contentX + 32, btnY + 38);
        ctx.restore();
      }

      // 8. Business Footer Bar (Name, Phone, Address, Optional Website/Social Handle)
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(contentX, footerTopY);
      ctx.lineTo(W - contentX, footerTopY);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
      const phoneLabel = business.whatsappNumber || business.contactPhone;
      const brandLabel =
        layout === 'top-bottom' ? `Call / WhatsApp: ${phoneLabel}` : business.name;
      ctx.fillText(brandLabel.slice(0, 44), contentX, footerTopY + 38);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '500 22px "DM Sans", sans-serif';
      const contactLine =
        layout === 'top-bottom'
          ? business.address
          : `${phoneLabel}  ·  ${business.address}`;
      ctx.fillText(contactLine.slice(0, 62), contentX, footerTopY + 72);

      if (websiteHandle) {
        drawGlobeIcon(ctx, contentX + 10, footerTopY + 104, 10, '#93c5fd');
        ctx.fillStyle = '#93c5fd';
        ctx.font = '600 21px "DM Sans", sans-serif';
        ctx.fillText(websiteHandle.slice(0, 48), contentX + 30, footerTopY + 111);
      }

      // 9. Optional 3D Corner Starburst Offer Badge (drawn last so it pops on top cleanly)
      if (offerBadgeText) {
        const badgeX = layout === 'corner-badge' ? pad + 118 : W - pad - 118;
        const badgeY = pad + 118;
        drawStarburstBadge(ctx, badgeX, badgeY, offerBadgeText);
      }
    }

    void draw();
    return () => {
      cancelled = true;
    };
  }, [
    business,
    imageUrl,
    overlayText,
    overlaySubtext,
    layout,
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
    const url = canvas.toDataURL('image/png', 1.0);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${business.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${activeRatio.replace(':', 'x')}-poster.png`;
    a.click();
  }

  function handleSendToAutopost() {
    const canvas = canvasRef.current;
    if (!canvas || !onExportForSocial) return;
    onExportForSocial(canvas.toDataURL('image/png', 0.92));
  }

  function handleSelectRatio(ratio: CreativeFormatRatio) {
    setLocalRatio(ratio);
    onAspectChange?.(ratio);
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
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-blue-700" />
            <h4 className="font-display text-sm font-bold text-slate-900">
              Brand Overlay Studio ({activeRatio})
            </h4>
          </div>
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
