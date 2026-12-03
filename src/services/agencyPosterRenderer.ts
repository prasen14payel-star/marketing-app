import type {
  AgencyTemplateId,
  AgencyThemeId,
  BusinessProfile,
} from '../types';

export interface AgencyThemePreset {
  id: AgencyThemeId;
  label: string;
  swatchTop: string;
  swatchAccent: string;
  primaryBg: string;
  secondaryBg: string;
  accentColor: string;
  accentDark: string;
  footerBg: string;
  textPrimary: string;
  textMuted: string;
  badgeBg: string;
  badgeText: string;
  ctaBg: string;
  ctaText: string;
}

export const AGENCY_THEME_PRESETS: ReadonlyArray<AgencyThemePreset> = [
  {
    id: 'royal-purple-gold',
    label: 'Royal Purple & Gold',
    swatchTop: '#4c1d95',
    swatchAccent: '#facc15',
    primaryBg: '#3b0764',
    secondaryBg: '#581c87',
    accentColor: '#facc15',
    accentDark: '#ca8a04',
    footerBg: '#1e0538',
    textPrimary: '#ffffff',
    textMuted: '#e9d5ff',
    badgeBg: '#facc15',
    badgeText: '#3b0764',
    ctaBg: '#facc15',
    ctaText: '#1e0538',
  },
  {
    id: 'crimson-sunburst',
    label: 'Crimson & Sunburst Yellow',
    swatchTop: '#facc15',
    swatchAccent: '#dc2626',
    primaryBg: '#fef08a',
    secondaryBg: '#f59e0b',
    accentColor: '#dc2626',
    accentDark: '#991b1b',
    footerBg: '#881337',
    textPrimary: '#450a0a',
    textMuted: '#7f1d1d',
    badgeBg: '#dc2626',
    badgeText: '#ffffff',
    ctaBg: '#facc15',
    ctaText: '#7f1d1d',
  },
  {
    id: 'navy-chalkboard',
    label: 'Navy Chalkboard & Blue',
    swatchTop: '#0f172a',
    swatchAccent: '#38bdf8',
    primaryBg: '#0b1120',
    secondaryBg: '#1e293b',
    accentColor: '#facc15',
    accentDark: '#2563eb',
    footerBg: '#020617',
    textPrimary: '#ffffff',
    textMuted: '#cbd5e1',
    badgeBg: '#facc15',
    badgeText: '#0f172a',
    ctaBg: '#2563eb',
    ctaText: '#ffffff',
  },
  {
    id: 'emerald-gold',
    label: 'Emerald & Gold',
    swatchTop: '#064e3b',
    swatchAccent: '#fbbf24',
    primaryBg: '#022c22',
    secondaryBg: '#065f46',
    accentColor: '#fbbf24',
    accentDark: '#d97706',
    footerBg: '#022c22',
    textPrimary: '#ffffff',
    textMuted: '#d1fae5',
    badgeBg: '#fbbf24',
    badgeText: '#022c22',
    ctaBg: '#10b981',
    ctaText: '#ffffff',
  },
];

export const AGENCY_TEMPLATE_OPTIONS: ReadonlyArray<{
  id: AgencyTemplateId;
  code: string;
  label: string;
  subtitle: string;
}> = [
  {
    id: 'agency-dual-curve',
    code: 'Template A',
    label: 'Bold Dual-Curve Ad',
    subtitle: 'S-curve wave, ribbon & presenter',
  },
  {
    id: 'agency-circular-badge',
    code: 'Template B',
    label: 'Vibrant Offer & 3D Badge',
    subtitle: 'Top display type, wave & offer sphere',
  },
  {
    id: 'agency-chalkboard-split',
    code: 'Template C',
    label: 'Dark Chalkboard Split',
    subtitle: 'Line-art grid, strip & corner ribbon',
  },
  {
    id: 'agency-geometric-neon',
    code: 'Template D',
    label: 'Geometric Split & Card',
    subtitle: 'Diagonal blocks, card & offer stamp',
  },
];

export interface AgencyRenderParams {
  ctx: CanvasRenderingContext2D;
  W: number;
  H: number;
  templateId: AgencyTemplateId;
  theme: AgencyThemePreset;
  business: BusinessProfile;
  headline: string;
  subtext: string;
  offerBadge: string;
  ctaLabel: string;
  websiteHandle: string;
  highlights: string[];
  headlineFont: string;
  bodyFont: string;
  fontScale: number;
  bgImg: HTMLImageElement | null;
  subjectImg: HTMLImageElement | null;
  logoImg: HTMLImageElement | null;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawLogoBadge(
  ctx: CanvasRenderingContext2D,
  logoImg: HTMLImageElement | null,
  cx: number,
  cy: number,
  radius: number,
  borderColor: string
) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.38)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.lineWidth = 4;
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  if (logoImg) {
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 6, 0, Math.PI * 2);
    ctx.clip();
    const size = (radius - 6) * 2;
    const scale = Math.min(size / logoImg.width, size / logoImg.height);
    const dw = logoImg.width * scale;
    const dh = logoImg.height * scale;
    ctx.drawImage(logoImg, cx - dw / 2, cy - dh / 2, dw, dh);
  }
  ctx.restore();
}

function drawSubjectVisual(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  x: number,
  y: number,
  w: number,
  h: number,
  options?: {
    hasTransparency?: boolean;
    framedFallback?: boolean;
    accentColor?: string;
    tilt?: number;
  }
) {
  ctx.save();
  if (img) {
    // Detect whether subject should sit unboxed (cutout / tall portrait) or inside a clean styled portrait arch
    if (options?.framedFallback) {
      ctx.translate(x + w / 2, y + h / 2);
      if (options.tilt) ctx.rotate(options.tilt);
      ctx.shadowColor = 'rgba(0,0,0,0.42)';
      ctx.shadowBlur = 28;
      ctx.shadowOffsetY = 12;

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(-w / 2 - 8, -h / 2 - 8, w + 16, h + 16, 28);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.beginPath();
      ctx.roundRect(-w / 2, -h / 2, w, h, 22);
      ctx.clip();

      const scale = Math.max(w / img.width, h / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    } else {
      // Seamless cutout / tall subject placement with subtle soft shadow
      const scale = Math.min(w / img.width, h / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      const dx = x + (w - dw) / 2;
      const dy = y + (h - dh);

      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 28;
      ctx.shadowOffsetX = -6;
      ctx.shadowOffsetY = 10;
      ctx.drawImage(img, dx, dy, dw, dh);
    }
  } else {
    // Crisp editorial geometric presenter silhouette placeholder if no photo yet
    const cx = x + w / 2;
    const cy = y + h * 0.48;
    const glow = ctx.createRadialGradient(cx, cy, 20, cx, cy, w * 0.6);
    glow.addColorStop(0, `${options?.accentColor || '#facc15'}55`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.6, 0, Math.PI * 2);
    ctx.fill();

    // Clean stylized vector presenter silhouette (head + shoulders + pointing gesture)
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(cx, y + h * 0.3, w * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, y + h * 0.72, w * 0.34, h * 0.32, 0, Math.PI, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawSpeechRibbonBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  text: string,
  bgColor: string,
  textColor: string,
  font: string
) {
  const label = (text || 'ADMISSIONS OPEN').toUpperCase();
  ctx.save();
  ctx.font = `800 24px ${font}`;
  const tw = ctx.measureText(label).width;
  const bw = Math.max(220, Math.min(480, tw + 56));
  const bh = 54;

  ctx.shadowColor = 'rgba(0,0,0,0.32)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 6;

  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(x, y, bw, bh, 12);
  ctx.fill();

  // Speech bubble pointer triangle
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.beginPath();
  ctx.moveTo(x + 34, y + bh);
  ctx.lineTo(x + 62, y + bh);
  ctx.lineTo(x + 40, y + bh + 16);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = textColor;
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 28, y + bh / 2 + 1);
  ctx.restore();
}

function drawGlossy3DOfferSphere(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  label: string,
  headlineFont: string,
  isWarmRed = true
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.1);

  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 12;

  const sphereGrad = ctx.createRadialGradient(
    -radius * 0.32,
    -radius * 0.35,
    radius * 0.12,
    0,
    0,
    radius
  );
  if (isWarmRed) {
    sphereGrad.addColorStop(0, '#fca5a5');
    sphereGrad.addColorStop(0.28, '#ef4444');
    sphereGrad.addColorStop(0.75, '#b91c1c');
    sphereGrad.addColorStop(1, '#7f1d1d');
  } else {
    sphereGrad.addColorStop(0, '#fde047');
    sphereGrad.addColorStop(0.35, '#f59e0b');
    sphereGrad.addColorStop(0.8, '#b45309');
    sphereGrad.addColorStop(1, '#78350f');
  }

  ctx.fillStyle = sphereGrad;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Glossy specular highlight oval at top-left
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.ellipse(-radius * 0.28, -radius * 0.36, radius * 0.42, radius * 0.22, -0.55, 0, Math.PI * 2);
  ctx.fill();

  // Inner dashed white ring
  ctx.setLineDash([8, 6]);
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, radius - 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Outer white rim
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  // Label text
  const words = (label || '50% OFF').trim().toUpperCase().split(/\s+/);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.4)';
  ctx.shadowBlur = 6;

  if (words.length >= 2) {
    const mid = Math.ceil(words.length / 2);
    const l1 = words.slice(0, mid).join(' ');
    const l2 = words.slice(mid).join(' ');
    ctx.font = `900 ${l1.length > 7 ? 24 : 30}px ${headlineFont}`;
    ctx.fillText(l1, 0, -16);
    ctx.font = `900 ${l2.length > 7 ? 24 : 30}px ${headlineFont}`;
    ctx.fillText(l2, 0, 18);
  } else {
    const txt = words[0] || 'OFFER';
    ctx.font = `900 ${txt.length > 6 ? 26 : 34}px ${headlineFont}`;
    ctx.fillText(txt, 0, 0);
  }
  ctx.restore();
}

function drawChalkboardLineArtIcons(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. Graduation Cap (top right)
  ctx.save();
  ctx.translate(W * 0.84, H * 0.12);
  ctx.rotate(0.15);
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(44, 0);
  ctx.lineTo(0, 24);
  ctx.lineTo(-44, 0);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-24, 14);
  ctx.lineTo(-24, 34);
  ctx.quadraticCurveTo(0, 44, 24, 34);
  ctx.lineTo(24, 14);
  ctx.stroke();
  ctx.restore();

  // 2. Lightbulb (top center)
  ctx.save();
  ctx.translate(W * 0.52, H * 0.11);
  ctx.beginPath();
  ctx.arc(0, 0, 24, Math.PI * 0.75, Math.PI * 2.25);
  ctx.lineTo(10, 32);
  ctx.lineTo(-10, 32);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-8, 40);
  ctx.lineTo(8, 40);
  ctx.stroke();
  ctx.restore();

  // 3. Laptop wireframe (mid-left background)
  ctx.save();
  ctx.translate(W * 0.14, H * 0.72);
  ctx.rotate(-0.12);
  ctx.strokeRect(-34, -24, 68, 44);
  ctx.beginPath();
  ctx.moveTo(-46, 20);
  ctx.lineTo(46, 20);
  ctx.lineTo(38, 30);
  ctx.lineTo(-38, 30);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // 4. Growth chart arrow (mid center)
  ctx.save();
  ctx.translate(W * 0.56, H * 0.36);
  ctx.beginPath();
  ctx.moveTo(-36, 24);
  ctx.lineTo(-10, 4);
  ctx.lineTo(8, 16);
  ctx.lineTo(38, -20);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(22, -22);
  ctx.lineTo(38, -20);
  ctx.lineTo(36, -4);
  ctx.stroke();
  ctx.restore();

  // 5. Open book (bottom middle)
  ctx.save();
  ctx.translate(W * 0.44, H * 0.76);
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.quadraticCurveTo(-24, -24, -44, -12);
  ctx.lineTo(-44, 24);
  ctx.quadraticCurveTo(-24, 12, 0, 22);
  ctx.quadraticCurveTo(24, 12, 44, 24);
  ctx.lineTo(44, -12);
  ctx.quadraticCurveTo(24, -24, 0, -14);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

export function renderAgencyPosterTemplate(p: AgencyRenderParams): void {
  const {
    ctx,
    W,
    H,
    templateId,
    theme,
    business,
    headline,
    subtext,
    offerBadge,
    ctaLabel,
    websiteHandle,
    highlights,
    headlineFont,
    bodyFont,
    fontScale,
    bgImg,
    subjectImg,
    logoImg,
  } = p;

  const phoneLabel = business.whatsappNumber || business.contactPhone || '+91 98765 43210';
  const activeSubject = subjectImg || bgImg;
  const isTransparentSubject = Boolean(subjectImg);
  const badgeText = offerBadge.trim() || 'ADMISSIONS OPEN';

  // ------------------------------------------------------------------
  // TEMPLATE A: Bold Dual-Curve Admission / Promo Ad
  // ------------------------------------------------------------------
  if (templateId === 'agency-dual-curve') {
    const isLightPrimary = theme.id === 'crimson-sunburst';
    const topBg1 = isLightPrimary ? '#581c87' : theme.primaryBg;
    const topBg2 = isLightPrimary ? '#881337' : theme.secondaryBg;
    const waveColor = isLightPrimary ? '#facc15' : theme.accentColor;

    // 1. Rich textured gradient background
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, topBg1);
    bgGrad.addColorStop(1, topBg2);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle background photo texture blend (if present)
    if (bgImg && bgImg !== activeSubject) {
      ctx.save();
      ctx.globalAlpha = 0.16;
      const sc = Math.max(W / bgImg.width, H / bgImg.height);
      ctx.drawImage(bgImg, (W - bgImg.width * sc) / 2, (H - bgImg.height * sc) / 2, bgImg.width * sc, bgImg.height * sc);
      ctx.restore();
    }

    // Subtle dot grid texture
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let gx = 40; gx < W * 0.65; gx += 36) {
      for (let gy = 40; gy < H * 0.85; gy += 36) {
        ctx.beginPath();
        ctx.arc(gx, gy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Sweeping Golden-Yellow S-Curve Wave on the right/bottom
    ctx.save();
    ctx.fillStyle = waveColor;
    ctx.beginPath();
    ctx.moveTo(W * 0.56, 0);
    ctx.bezierCurveTo(W * 0.42, H * 0.34, W * 0.72, H * 0.62, W * 0.24, H);
    ctx.lineTo(W, H);
    ctx.lineTo(W, 0);
    ctx.closePath();
    ctx.fill();

    // Inner bright secondary highlight stripe along curve
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(W * 0.54, 0);
    ctx.bezierCurveTo(W * 0.4, H * 0.34, W * 0.7, H * 0.62, W * 0.21, H);
    ctx.stroke();
    ctx.restore();

    // 3. Top-Left Brand Logo & Identity
    drawLogoBadge(ctx, logoImg, 96, 88, 44, waveColor);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 28px ${headlineFont}`;
    ctx.fillText(business.name.slice(0, 26), 156, 84);
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = `600 18px ${bodyFont}`;
    ctx.fillText(business.category.toUpperCase(), 156, 112);

    // 4. Right-Side Subject Cutout overlapping S-Curve
    const subjW = W * 0.48;
    const subjH = H * 0.68;
    drawSubjectVisual(ctx, activeSubject, W * 0.5, H * 0.16, subjW, subjH, {
      hasTransparency: isTransparentSubject,
      framedFallback: !isTransparentSubject,
      accentColor: waveColor,
      tilt: 0.025,
    });

    // 5. Left Column: Speech-Bubble Ribbon Badge + Bold Stacked Uppercase Headline
    const leftX = 56;
    const badgeY = H * 0.19;
    drawSpeechRibbonBadge(
      ctx,
      leftX,
      badgeY,
      badgeText,
      waveColor,
      '#1e0538',
      headlineFont
    );

    const headSize = Math.round((H > 1400 ? 68 : 58) * fontScale);
    ctx.font = `900 ${headSize}px ${headlineFont}`;
    const maxHeadW = W * 0.48;
    const headLines = wrapTextLines(ctx, (headline || business.name).toUpperCase(), maxHeadW).slice(0, 4);

    let cursorY = badgeY + 130;
    headLines.forEach((line, idx) => {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 14;
      ctx.shadowOffsetY = 6;
      ctx.fillStyle = idx % 2 === 1 ? waveColor : '#ffffff';
      ctx.fillText(line, leftX, cursorY);
      ctx.restore();
      cursorY += Math.round(headSize * 1.14);
    });

    // Subtext & Highlights
    if (subtext.trim()) {
      cursorY += 8;
      ctx.fillStyle = '#f8fafc';
      ctx.font = `500 ${Math.round(23 * fontScale)}px ${bodyFont}`;
      const subLines = wrapTextLines(ctx, subtext, maxHeadW).slice(0, 2);
      for (const s of subLines) {
        ctx.fillText(s, leftX, cursorY);
        cursorY += 32;
      }
    }

    if (highlights.length > 0) {
      cursorY += 12;
      for (const hl of highlights.slice(0, 3)) {
        ctx.fillStyle = waveColor;
        ctx.beginPath();
        ctx.arc(leftX + 12, cursorY - 7, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#1e0538';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(leftX + 7, cursorY - 7);
        ctx.lineTo(leftX + 11, cursorY - 3);
        ctx.lineTo(leftX + 17, cursorY - 11);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = `600 22px ${bodyFont}`;
        ctx.fillText(hl.slice(0, 36), leftX + 32, cursorY);
        cursorY += 38;
      }
    }

    // 6. Bottom Footer Band + Bottom-Right "MORE INFO / Call Now" Pill
    ctx.fillStyle = 'rgba(15, 5, 32, 0.88)';
    ctx.fillRect(0, H - 126, W, 126);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = `600 21px ${bodyFont}`;
    ctx.fillText(business.address.slice(0, 44), 56, H - 72);
    if (websiteHandle) {
      ctx.fillStyle = waveColor;
      ctx.font = `700 20px ${bodyFont}`;
      ctx.fillText(websiteHandle.slice(0, 44), 56, H - 38);
    }

    // Bottom-right "MORE INFO / Call Now" CTA pill
    const pillText = `${(ctaLabel || 'MORE INFO').toUpperCase()}  ·  ${phoneLabel}`;
    ctx.font = `800 23px ${headlineFont}`;
    const pillW = Math.min(520, Math.max(320, ctx.measureText(pillText).width + 52));
    const pillH = 62;
    const pillX = W - 44 - pillW;
    const pillY = H - 94;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.4)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = waveColor;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 31);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#1e0538';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(pillText, pillX + pillW / 2, pillY + pillH / 2 + 1);
    ctx.restore();
    return;
  }

  // ------------------------------------------------------------------
  // TEMPLATE B: Vibrant Offer & Circular Badge Poster
  // ------------------------------------------------------------------
  if (templateId === 'agency-circular-badge') {
    const isDarkTheme = theme.id !== 'crimson-sunburst';
    const topGrad = ctx.createLinearGradient(0, 0, 0, H * 0.72);
    if (isDarkTheme) {
      topGrad.addColorStop(0, '#fef08a');
      topGrad.addColorStop(0.55, '#fde047');
      topGrad.addColorStop(1, '#f59e0b');
    } else {
      topGrad.addColorStop(0, theme.primaryBg);
      topGrad.addColorStop(1, theme.secondaryBg);
    }
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle halftone dot-grid + geometric concentric rings
    ctx.fillStyle = 'rgba(127, 29, 29, 0.08)';
    for (let x = 24; x < W; x += 34) {
      for (let y = 24; y < H * 0.7; y += 34) {
        ctx.beginPath();
        ctx.arc(x, y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 3;
    const ringCy = H * 0.52;
    [220, 310, 410].forEach((r) => {
      ctx.beginPath();
      ctx.arc(W / 2, ringCy, r, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.restore();

    // Top Brand Pill + Massive Bold 3D-Shadowed Headline
    drawLogoBadge(ctx, logoImg, 88, 76, 38, '#991b1b');
    ctx.fillStyle = '#7f1d1d';
    ctx.font = `800 24px ${headlineFont}`;
    ctx.fillText(business.name.toUpperCase().slice(0, 30), 140, 84);

    const headSize = Math.round((H > 1400 ? 74 : 62) * fontScale);
    ctx.font = `900 ${headSize}px ${headlineFont}`;
    const headLines = wrapTextLines(ctx, (headline || business.name).toUpperCase(), W - 110).slice(0, 3);
    let headY = 178;
    ctx.textAlign = 'center';
    for (const line of headLines) {
      // 3D layered extrusion shadow
      ctx.fillStyle = '#991b1b';
      ctx.fillText(line, W / 2 + 5, headY + 6);
      ctx.fillStyle = '#450a0a';
      ctx.fillText(line, W / 2 + 2, headY + 3);
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#7f1d1d';
      ctx.strokeText(line, W / 2, headY);
      ctx.fillText(line, W / 2, headY);
      headY += Math.round(headSize * 1.12);
    }
    ctx.textAlign = 'left';

    // Central Expressive Cutout Subject
    const waveTopY = H * 0.72;
    const subjW = W * 0.56;
    const subjH = H * 0.44;
    drawSubjectVisual(
      ctx,
      activeSubject,
      (W - subjW) / 2,
      Math.max(headY - 12, H * 0.34),
      subjW,
      subjH,
      {
        hasTransparency: isTransparentSubject,
        framedFallback: !isTransparentSubject,
        accentColor: '#dc2626',
      }
    );

    // Sweeping White Wave into Deep Crimson Footer
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, waveTopY - 26);
    ctx.bezierCurveTo(W * 0.32, waveTopY - 96, W * 0.68, waveTopY + 52, W, waveTopY - 22);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();

    const footerBg = theme.id === 'crimson-sunburst' ? theme.footerBg : '#991b1b';
    ctx.fillStyle = footerBg;
    ctx.beginPath();
    ctx.moveTo(0, waveTopY);
    ctx.bezierCurveTo(W * 0.32, waveTopY - 68, W * 0.68, waveTopY + 76, W, waveTopY + 4);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Footer Content on the Left
    const fx = 58;
    let fy = waveTopY + 64;
    if (subtext.trim()) {
      ctx.fillStyle = '#fef08a';
      ctx.font = `700 25px ${headlineFont}`;
      const sl = wrapTextLines(ctx, subtext, W * 0.6).slice(0, 2);
      for (const s of sl) {
        ctx.fillText(s, fx, fy);
        fy += 34;
      }
    }
    if (highlights.length > 0) {
      ctx.fillStyle = '#ffffff';
      ctx.font = `600 20px ${bodyFont}`;
      ctx.fillText(`✓ ${highlights.slice(0, 2).join('   ·   ✓ ')}`.slice(0, 62), fx, fy + 6);
      fy += 36;
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = `800 28px ${headlineFont}`;
    ctx.fillText(`📞 ${phoneLabel}`, fx, H - 72);
    ctx.fillStyle = '#fecaca';
    ctx.font = `500 20px ${bodyFont}`;
    ctx.fillText(
      `${business.address}${websiteHandle ? `  ·  ${websiteHandle}` : ''}`.slice(0, 56),
      fx,
      H - 36
    );

    // Bottom-Right Glossy 3D Red Circular Offer Sphere
    drawGlossy3DOfferSphere(
      ctx,
      W - 156,
      waveTopY + 122,
      118,
      badgeText,
      headlineFont,
      true
    );
    return;
  }

  // ------------------------------------------------------------------
  // TEMPLATE C: Dark Chalkboard / Tech Studio Split Poster
  // ------------------------------------------------------------------
  if (templateId === 'agency-chalkboard-split') {
    const darkBg1 = theme.id === 'crimson-sunburst' ? '#0b1120' : theme.primaryBg;
    const darkBg2 = theme.id === 'crimson-sunburst' ? '#1e293b' : theme.secondaryBg;
    const accent = theme.id === 'crimson-sunburst' ? '#facc15' : theme.accentColor;

    const grad = ctx.createRadialGradient(W * 0.72, H * 0.45, 40, W * 0.5, H * 0.5, W * 0.85);
    grad.addColorStop(0, darkBg2);
    grad.addColorStop(1, darkBg1);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Chalkboard line-art education / tech / finance icons
    drawChalkboardLineArtIcons(ctx, W, H);

    // Top-Left Circular White-Rimmed Brand Logo Badge
    drawLogoBadge(ctx, logoImg, 102, 92, 46, '#ffffff');
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 28px ${headlineFont}`;
    ctx.fillText(business.name.slice(0, 26), 166, 86);
    ctx.fillStyle = accent;
    ctx.font = `600 18px ${bodyFont}`;
    ctx.fillText(business.category.toUpperCase(), 166, 114);

    // Right-Side Pointing Presenter Cutout
    const subjW = W * 0.46;
    const subjH = H * 0.72;
    drawSubjectVisual(ctx, activeSubject, W * 0.52, H * 0.14, subjW, subjH, {
      hasTransparency: isTransparentSubject,
      framedFallback: !isTransparentSubject,
      accentColor: accent,
    });

    // Left-Aligned White/Yellow Typography + Highlighted Offer Strip
    const lx = 56;
    const stripY = H * 0.21;
    ctx.save();
    ctx.font = `900 22px ${headlineFont}`;
    const stripLabel = badgeText.toUpperCase();
    const stripW = Math.min(W * 0.48, Math.max(240, ctx.measureText(stripLabel).width + 44));
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(lx, stripY);
    ctx.lineTo(lx + stripW, stripY);
    ctx.lineTo(lx + stripW - 14, stripY + 48);
    ctx.lineTo(lx, stripY + 48);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.textBaseline = 'middle';
    ctx.fillText(stripLabel, lx + 18, stripY + 25);
    ctx.restore();

    const headSize = Math.round((H > 1400 ? 64 : 54) * fontScale);
    ctx.font = `900 ${headSize}px ${headlineFont}`;
    const headLines = wrapTextLines(ctx, headline || business.name, W * 0.46).slice(0, 4);
    let cy = stripY + 116;
    headLines.forEach((line, idx) => {
      ctx.fillStyle = idx === 0 ? '#ffffff' : idx % 2 === 1 ? accent : '#f8fafc';
      ctx.fillText(line, lx, cy);
      cy += Math.round(headSize * 1.15);
    });

    if (subtext.trim()) {
      cy += 8;
      ctx.fillStyle = '#cbd5e1';
      ctx.font = `500 ${Math.round(22 * fontScale)}px ${bodyFont}`;
      const subLines = wrapTextLines(ctx, subtext, W * 0.46).slice(0, 2);
      for (const s of subLines) {
        ctx.fillText(s, lx, cy);
        cy += 32;
      }
    }

    if (highlights.length > 0) {
      cy += 14;
      for (const hl of highlights.slice(0, 3)) {
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(lx, cy - 16, 22, 22);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(lx + 5, cy - 5);
        ctx.lineTo(lx + 10, cy);
        ctx.lineTo(lx + 17, cy - 11);
        ctx.stroke();

        ctx.fillStyle = '#f1f5f9';
        ctx.font = `600 21px ${bodyFont}`;
        ctx.fillText(hl.slice(0, 34), lx + 34, cy);
        cy += 36;
      }
    }

    // Bottom-Left Address & Website
    ctx.fillStyle = '#94a3b8';
    ctx.font = `500 20px ${bodyFont}`;
    ctx.fillText(business.address.slice(0, 40), lx, H - 72);
    if (websiteHandle) {
      ctx.fillStyle = '#93c5fd';
      ctx.font = `600 20px ${bodyFont}`;
      ctx.fillText(websiteHandle.slice(0, 40), lx, H - 38);
    }

    // Bottom-Right Curved Yellow-Blue Corner Ribbon with "Call Now" & Phone Number
    ctx.save();
    ctx.fillStyle = '#2563eb';
    ctx.beginPath();
    ctx.moveTo(W * 0.44, H);
    ctx.quadraticCurveTo(W * 0.56, H - 156, W, H - 148);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(W * 0.49, H);
    ctx.quadraticCurveTo(W * 0.6, H - 126, W, H - 120);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'right';
    ctx.font = `800 20px ${headlineFont}`;
    ctx.fillText((ctaLabel || 'CALL NOW').toUpperCase(), W - 40, H - 76);
    ctx.font = `900 32px ${headlineFont}`;
    ctx.fillText(phoneLabel, W - 40, H - 36);
    ctx.restore();
    return;
  }

  // ------------------------------------------------------------------
  // TEMPLATE D: Modern Geometric Split & Neon Card
  // ------------------------------------------------------------------
  const bgDark = theme.id === 'crimson-sunburst' ? '#0f172a' : theme.primaryBg;
  const blockAccent = theme.id === 'crimson-sunburst' ? '#dc2626' : theme.secondaryBg;
  const neonAccent = theme.id === 'crimson-sunburst' ? '#facc15' : theme.accentColor;

  ctx.fillStyle = bgDark;
  ctx.fillRect(0, 0, W, H);

  // Diagonal Geometric Color Blocks
  ctx.save();
  ctx.fillStyle = blockAccent;
  ctx.beginPath();
  ctx.moveTo(W * 0.36, 0);
  ctx.lineTo(W, 0);
  ctx.lineTo(W, H * 0.58);
  ctx.lineTo(W * 0.14, H * 0.38);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = neonAccent;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(W * 0.14, H * 0.38);
  ctx.lineTo(W, H * 0.58);
  ctx.stroke();
  ctx.restore();

  // Top-Left Logo & Brand
  drawLogoBadge(ctx, logoImg, 88, 84, 40, neonAccent);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 26px ${headlineFont}`;
  ctx.fillText(business.name.slice(0, 26), 144, 80);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `600 18px ${bodyFont}`;
  ctx.fillText(business.category, 144, 108);

  // Floating Product / Campus Showcase Card on Top-Right
  const cardW = W * 0.44;
  const cardH = H * 0.39;
  drawSubjectVisual(ctx, activeSubject, W * 0.5, H * 0.1, cardW, cardH, {
    hasTransparency: isTransparentSubject,
    framedFallback: true,
    accentColor: neonAccent,
    tilt: 0.035,
  });

  // Angled Offer Stamp Overlapping Left of Card
  ctx.save();
  ctx.translate(220, H * 0.24);
  ctx.rotate(-0.12);
  ctx.font = `900 25px ${headlineFont}`;
  const stampTxt = badgeText.toUpperCase();
  const stampW = Math.max(210, ctx.measureText(stampTxt).width + 48);
  ctx.fillStyle = neonAccent;
  ctx.beginPath();
  ctx.roundRect(-stampW / 2, -28, stampW, 56, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(stampTxt, 0, 1);
  ctx.restore();

  // Lower Headline, Subtext, Highlights & CTA
  const lx = 58;
  let cy = H * 0.54;
  const headSize = Math.round((H > 1400 ? 64 : 54) * fontScale);
  ctx.font = `900 ${headSize}px ${headlineFont}`;
  const headLines = wrapTextLines(ctx, headline || business.name, W - 116).slice(0, 3);
  for (const line of headLines) {
    ctx.fillStyle = '#ffffff';
    ctx.fillText(line, lx, cy);
    cy += Math.round(headSize * 1.15);
  }

  if (subtext.trim()) {
    cy += 6;
    ctx.fillStyle = neonAccent;
    ctx.font = `600 24px ${bodyFont}`;
    const subLines = wrapTextLines(ctx, subtext, W - 116).slice(0, 2);
    for (const s of subLines) {
      ctx.fillText(s, lx, cy);
      cy += 32;
    }
  }

  if (highlights.length > 0) {
    cy += 12;
    for (const hl of highlights.slice(0, 3)) {
      ctx.fillStyle = neonAccent;
      ctx.fillRect(lx, cy - 14, 14, 14);
      ctx.fillStyle = '#f8fafc';
      ctx.font = `600 22px ${bodyFont}`;
      ctx.fillText(hl.slice(0, 44), lx + 28, cy);
      cy += 36;
    }
  }

  // Clean Footer Strip
  ctx.fillStyle = theme.footerBg;
  ctx.fillRect(0, H - 118, W, 118);
  ctx.fillStyle = neonAccent;
  ctx.fillRect(0, H - 118, W, 4);

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 26px ${headlineFont}`;
  ctx.fillText(`📞 ${phoneLabel}`, lx, H - 68);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `500 20px ${bodyFont}`;
  ctx.fillText(
    `${business.address}${websiteHandle ? `  ·  ${websiteHandle}` : ''}`.slice(0, 56),
    lx,
    H - 34
  );

  // Right Footer CTA Button
  const ctaStr = (ctaLabel || 'ENROLL NOW').toUpperCase();
  ctx.font = `800 22px ${headlineFont}`;
  const btnW = Math.min(300, Math.max(190, ctx.measureText(ctaStr).width + 48));
  ctx.fillStyle = neonAccent;
  ctx.beginPath();
  ctx.roundRect(W - 56 - btnW, H - 88, btnW, 56, 12);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(ctaStr, W - 56 - btnW / 2, H - 60);
  ctx.textAlign = 'left';
}
