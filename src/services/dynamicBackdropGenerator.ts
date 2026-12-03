import type { BusinessCategory, ContentTone, CreativeFormatRatio } from '../types';

export interface PromptThemeProfile {
  themeName: string;
  motif: 'tech' | 'finance' | 'festive' | 'education' | 'luxury' | 'vibrant';
  bgStart: string;
  bgMid: string;
  bgEnd: string;
  accentColor: string;
  secondaryGlow: string;
  textColor: string;
}

function createPrng(seed: number): () => number {
  let state = (Math.abs(Math.floor(seed)) % 2147483647) || 1337;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

export function derivePromptTheme(params: {
  topic?: string;
  customPrompt?: string;
  category?: BusinessCategory | string;
  tone?: ContentTone | string;
  brandColor?: string;
  seed?: number;
}): PromptThemeProfile {
  const combined = `${params.customPrompt || ''} ${params.topic || ''} ${params.category || ''} ${params.tone || ''}`.toLowerCase();
  const rand = createPrng((params.seed || Date.now()) + combined.length * 97);

  // Detect color / mood / subject signals in English or Bengali
  const isFestive =
    /puja|durga|diwali|kali|festive|festival|saree|wedding|gold|crimson|diya|rangoli|পূজা|দুর্গা|দিওয়ালি|উৎসব|সোনালী|লাল/.test(
      combined
    );
  const isFinance =
    /stock|trading|market|finance|invest|nifty|bull|profit|wealth|bank|mutual|শেয়ার|ট্রেডিং|বিনিয়োগ/.test(
      combined
    );
  const isTech =
    /neon|cyber|tech|coding|software|ai |digital|computer|adca|tally|laptop|robotics|কম্পিউটার|ডিজিটাল|টেক|নীল/.test(
      combined
    );
  const isLuxury =
    /luxury|minimal|spotlight|boutique|salon|jewel|premium|dark|studio|fashion|showroom/.test(
      combined
    );
  const isNatureOrFood =
    /cafe|food|restaurant|sweet|ayurved|clinic|health|green|organic|eco|tea|coffee|সবুজ|খাবার/.test(
      combined
    );

  const pools: PromptThemeProfile[] = isFestive
    ? [
        {
          themeName: 'Festive Crimson & Gold',
          motif: 'festive',
          bgStart: '#450a0a',
          bgMid: '#991b1b',
          bgEnd: '#1c1917',
          accentColor: '#f59e0b',
          secondaryGlow: '#fbbf24',
          textColor: '#fffbeb',
        },
        {
          themeName: 'Royal Marigold Spark',
          motif: 'festive',
          bgStart: '#431407',
          bgMid: '#9a3412',
          bgEnd: '#2e1065',
          accentColor: '#fb923c',
          secondaryGlow: '#fde047',
          textColor: '#ffffff',
        },
      ]
    : isFinance
    ? [
        {
          themeName: 'Emerald Bull Market',
          motif: 'finance',
          bgStart: '#022c22',
          bgMid: '#064e3b',
          bgEnd: '#0f172a',
          accentColor: '#10b981',
          secondaryGlow: '#fbbf24',
          textColor: '#ecfdf5',
        },
        {
          themeName: 'Imperial Gold Ledger',
          motif: 'finance',
          bgStart: '#0f172a',
          bgMid: '#1e293b',
          bgEnd: '#064e3b',
          accentColor: '#f59e0b',
          secondaryGlow: '#34d399',
          textColor: '#ffffff',
        },
      ]
    : isTech
    ? [
        {
          themeName: 'Neon Cyber Lab',
          motif: 'tech',
          bgStart: '#090d1e',
          bgMid: '#1e1b4b',
          bgEnd: '#0f172a',
          accentColor: '#06b6d4',
          secondaryGlow: '#3b82f6',
          textColor: '#ecfeff',
        },
        {
          themeName: 'Electric Cobalt Grid',
          motif: 'tech',
          bgStart: '#0f172a',
          bgMid: '#1d4ed8',
          bgEnd: '#312e81',
          accentColor: '#38bdf8',
          secondaryGlow: '#a855f7',
          textColor: '#ffffff',
        },
      ]
    : isLuxury
    ? [
        {
          themeName: 'Noir Studio Spotlight',
          motif: 'luxury',
          bgStart: '#09090b',
          bgMid: '#18181b',
          bgEnd: '#27272a',
          accentColor: '#eab308',
          secondaryGlow: '#f472b6',
          textColor: '#fafafa',
        },
        {
          themeName: 'Velvet Rose Editorial',
          motif: 'luxury',
          bgStart: '#1f1024',
          bgMid: '#4c1d95',
          bgEnd: '#0f172a',
          accentColor: '#ec4899',
          secondaryGlow: '#f59e0b',
          textColor: '#ffffff',
        },
      ]
    : isNatureOrFood
    ? [
        {
          themeName: 'Botanical Warm Studio',
          motif: 'vibrant',
          bgStart: '#052e16',
          bgMid: '#14532d',
          bgEnd: '#1c1917',
          accentColor: '#22c55e',
          secondaryGlow: '#fb923c',
          textColor: '#ffffff',
        },
        {
          themeName: 'Terracotta Spice Glow',
          motif: 'vibrant',
          bgStart: '#451a03',
          bgMid: '#7c2d12',
          bgEnd: '#0f172a',
          accentColor: '#f97316',
          secondaryGlow: '#facc15',
          textColor: '#fff7ed',
        },
      ]
    : [
        {
          themeName: 'Royal Cobalt Dynamic',
          motif: 'education',
          bgStart: '#0f172a',
          bgMid: '#1e3a8a',
          bgEnd: '#1e1b4b',
          accentColor: params.brandColor || '#2563eb',
          secondaryGlow: '#38bdf8',
          textColor: '#ffffff',
        },
        {
          themeName: 'Vibrant Indigo Energy',
          motif: 'vibrant',
          bgStart: '#1e1b4b',
          bgMid: '#4338ca',
          bgEnd: '#0f172a',
          accentColor: '#6366f1',
          secondaryGlow: '#f59e0b',
          textColor: '#ffffff',
        },
        {
          themeName: 'Teal Horizon Studio',
          motif: 'education',
          bgStart: '#042f2e',
          bgMid: '#0f766e',
          bgEnd: '#0f172a',
          accentColor: '#14b8a6',
          secondaryGlow: '#38bdf8',
          textColor: '#ffffff',
        },
      ];

  const pickIdx = Math.floor(rand() * pools.length) % pools.length;
  return pools[pickIdx];
}

export function generateDynamicPromptBackdrop(params: {
  topic?: string;
  customPrompt?: string;
  category?: BusinessCategory | string;
  tone?: ContentTone | string;
  brandColor?: string;
  aspectRatio?: CreativeFormatRatio;
  seed?: number;
}): string {
  const seed = params.seed ?? Date.now() + Math.floor(Math.random() * 100000);
  const rand = createPrng(seed);
  const theme = derivePromptTheme({ ...params, seed });

  const W = 1080;
  const H = params.aspectRatio === '9:16' ? 1920 : 1080;

  if (typeof document === 'undefined') {
    return '';
  }

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // 1. Angled seeded multi-stop gradient
  const angle = rand() * Math.PI * 2;
  const cx = W * 0.5;
  const cy = H * 0.5;
  const r = Math.hypot(W, H) * 0.55;
  const baseGrad = ctx.createLinearGradient(
    cx - Math.cos(angle) * r,
    cy - Math.sin(angle) * r,
    cx + Math.cos(angle) * r,
    cy + Math.sin(angle) * r
  );
  baseGrad.addColorStop(0, theme.bgStart);
  baseGrad.addColorStop(0.55, theme.bgMid);
  baseGrad.addColorStop(1, theme.bgEnd);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, W, H);

  // 2. Volumetric radial spotlights (unique positions per seed)
  for (let i = 0; i < 3; i++) {
    const sx = W * (0.15 + rand() * 0.7);
    const sy = H * (0.12 + rand() * 0.65);
    const sr = (0.35 + rand() * 0.45) * Math.max(W, H);
    const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, sr);
    const col = i % 2 === 0 ? theme.accentColor : theme.secondaryGlow;
    glow.addColorStop(0, `${col}55`);
    glow.addColorStop(0.5, `${col}18`);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }

  // 3. Subject & Motif-matched procedural artwork
  ctx.save();
  if (theme.motif === 'tech') {
    // Crisp cyber grid + glowing circuit nodes
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1.5;
    const step = 68 + Math.floor(rand() * 24);
    for (let x = 0; x < W; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y < H; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Glowing nodes & connecting traces
    const pts = Array.from({ length: 14 }, () => ({
      x: W * (0.08 + rand() * 0.84),
      y: H * (0.08 + rand() * 0.76),
    }));
    ctx.strokeStyle = `${theme.accentColor}66`;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < pts.length - 1; i++) {
      ctx.beginPath();
      ctx.moveTo(pts[i].x, pts[i].y);
      ctx.lineTo(pts[i + 1].x, pts[i].y);
      ctx.lineTo(pts[i + 1].x, pts[i + 1].y);
      ctx.stroke();
    }
    for (const p of pts) {
      ctx.fillStyle = theme.secondaryGlow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5 + rand() * 5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme.motif === 'finance') {
    // Stylized upward bull trend lines & candlestick silhouettes
    const baseLineY = H * 0.62;
    ctx.strokeStyle = `${theme.accentColor}88`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    let curY = baseLineY;
    ctx.moveTo(0, curY);
    for (let x = 60; x <= W; x += 90) {
      curY -= 12 + rand() * 48 - (rand() > 0.78 ? 34 : 0);
      ctx.lineTo(x, Math.max(H * 0.14, curY));
    }
    ctx.stroke();

    for (let i = 0; i < 14; i++) {
      const bx = 65 + i * 74;
      const bh = 55 + rand() * 210;
      const by = H * (0.28 + rand() * 0.38);
      ctx.fillStyle = i % 3 === 0 ? `${theme.secondaryGlow}33` : `${theme.accentColor}38`;
      ctx.fillRect(bx, by, 26, bh);
    }
  } else if (theme.motif === 'festive') {
    // Ornamental geometric mandala rings & warm floating diya bokeh
    const ringCx = W * (0.35 + rand() * 0.45);
    const ringCy = H * (0.25 + rand() * 0.28);
    ctx.strokeStyle = `${theme.secondaryGlow}3a`;
    ctx.lineWidth = 2;
    for (let ring = 1; ring <= 6; ring++) {
      const rr = ring * 68;
      ctx.beginPath();
      ctx.arc(ringCx, ringCy, rr, 0, Math.PI * 2);
      ctx.stroke();
      const petals = 12 + ring * 2;
      for (let p = 0; p < petals; p++) {
        const a = (p / petals) * Math.PI * 2 + rand() * 0.1;
        ctx.fillStyle = `${theme.accentColor}44`;
        ctx.beginPath();
        ctx.arc(ringCx + Math.cos(a) * rr, ringCy + Math.sin(a) * rr, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    // Architectural diagonal light ribbons + layered glass waves
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : `${theme.accentColor}24`;
      ctx.save();
      ctx.translate(W * rand(), H * rand());
      ctx.rotate((rand() - 0.5) * 1.1);
      ctx.beginPath();
      ctx.roundRect(-W * 0.6, -90, W * 1.2, 130 + rand() * 140, 48);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();

  // 4. Depth bokeh particles unique per seed
  for (let i = 0; i < 24; i++) {
    const px = rand() * W;
    const py = rand() * H;
    const pr = 6 + rand() * 44;
    ctx.fillStyle =
      i % 3 === 0
        ? `${theme.secondaryGlow}22`
        : i % 2 === 0
        ? 'rgba(255,255,255,0.06)'
        : `${theme.accentColor}26`;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas.toDataURL('image/png', 0.92);
}
