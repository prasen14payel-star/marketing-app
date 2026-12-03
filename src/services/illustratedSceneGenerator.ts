import type {
  CommercialSceneRole,
  CreativeFormatRatio,
  RealisticAdCastTheme,
} from '../types';
import { derivePromptTheme } from './dynamicBackdropGenerator';

function prng(seed: number): () => number {
  let s = (Math.abs(Math.floor(seed)) % 2147483647) || 4242;
  return () => {
    s = (s * 48271) % 2147483647;
    return s / 2147483647;
  };
}

function drawSunlitWindowBackdrop(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  wallTop: string,
  wallBottom: string,
  sunTint: string,
  rand: () => number
) {
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, wallTop);
  bg.addColorStop(1, wallBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Soft sunlit window frame on top-right or top-left
  const winOnRight = rand() > 0.4;
  const wx = winOnRight ? W * 0.56 : W * 0.06;
  const wy = H * 0.05;
  const ww = W * 0.38;
  const wh = H * 0.34;

  ctx.save();
  ctx.fillStyle = '#e0f2fe';
  ctx.beginPath();
  ctx.roundRect(wx, wy, ww, wh, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 10;
  ctx.stroke();

  // Window mullions
  ctx.beginPath();
  ctx.moveTo(wx + ww / 2, wy);
  ctx.lineTo(wx + ww / 2, wy + wh);
  ctx.moveTo(wx, wy + wh / 2);
  ctx.lineTo(wx + ww, wy + wh / 2);
  ctx.stroke();

  // Volumetric bright sunbeams streaming diagonally
  const beamGrad = ctx.createLinearGradient(wx, wy, wx - W * 0.2, wy + H * 0.55);
  beamGrad.addColorStop(0, `${sunTint}66`);
  beamGrad.addColorStop(1, `${sunTint}00`);
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(wx, wy);
  ctx.lineTo(wx + ww, wy + wh);
  ctx.lineTo(wx - W * 0.35, H * 0.85);
  ctx.lineTo(wx - W * 0.45, H * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawPlantPot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  scale = 1
) {
  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);

  // Ceramic pot
  ctx.fillStyle = '#ea580c';
  ctx.beginPath();
  ctx.moveTo(-42, -68);
  ctx.lineTo(42, -68);
  ctx.lineTo(30, 0);
  ctx.lineTo(-30, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.roundRect(-48, -80, 96, 18, 8);
  ctx.fill();

  // Leaf blades
  const leaves = [-0.55, -0.22, 0.08, 0.35, 0.6];
  leaves.forEach((ang, idx) => {
    ctx.save();
    ctx.translate(0, -78);
    ctx.rotate(ang);
    ctx.fillStyle = idx % 2 === 0 ? '#16a34a' : '#22c55e';
    ctx.beginPath();
    ctx.ellipse(0, -56, 22, 58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
  ctx.restore();
}

function drawCharacterPerson(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  options: {
    shirtColor: string;
    blazerColor?: string;
    skinColor: string;
    hairColor: string;
    hasGlasses?: boolean;
    smilingBig?: boolean;
    holdingLaptop?: boolean;
    holdingCert?: boolean;
    holdingPhone?: boolean;
    pointingRight?: boolean;
  }
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Soft floor/torso shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.12)';
  ctx.beginPath();
  ctx.ellipse(0, 265, 130, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  // Torso / shirt / blazer
  ctx.fillStyle = options.blazerColor || options.shirtColor;
  ctx.beginPath();
  ctx.roundRect(-95, 22, 190, 235, 58);
  ctx.fill();

  if (options.blazerColor) {
    // Inner crisp shirt V-neck
    ctx.fillStyle = options.shirtColor;
    ctx.beginPath();
    ctx.moveTo(-36, 22);
    ctx.lineTo(36, 22);
    ctx.lineTo(0, 145);
    ctx.closePath();
    ctx.fill();
  }

  // Neck
  ctx.fillStyle = options.skinColor;
  ctx.beginPath();
  ctx.roundRect(-24, -18, 48, 52, 16);
  ctx.fill();

  // Head
  ctx.fillStyle = options.skinColor;
  ctx.beginPath();
  ctx.ellipse(0, -78, 66, 76, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ears
  ctx.beginPath();
  ctx.arc(-66, -72, 14, 0, Math.PI * 2);
  ctx.arc(66, -72, 14, 0, Math.PI * 2);
  ctx.fill();

  // Hair
  ctx.fillStyle = options.hairColor;
  ctx.beginPath();
  ctx.arc(0, -104, 68, Math.PI * 0.96, Math.PI * 2.04);
  ctx.quadraticCurveTo(32, -135, -62, -96);
  ctx.fill();

  // Eyes & eyebrows
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(-22, -82, 7.5, 0, Math.PI * 2);
  ctx.arc(22, -82, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-19, -85, 2.5, 0, Math.PI * 2);
  ctx.arc(25, -85, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = options.hairColor;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-36, -102);
  ctx.quadraticCurveTo(-22, -110, -10, -102);
  ctx.moveTo(10, -102);
  ctx.quadraticCurveTo(22, -110, 36, -102);
  ctx.stroke();

  if (options.hasGlasses) {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(-42, -97, 36, 28, 8);
    ctx.roundRect(6, -97, 36, 28, 8);
    ctx.moveTo(-6, -83);
    ctx.lineTo(6, -83);
    ctx.stroke();
  }

  // Cheerful expressive smile
  ctx.strokeStyle = '#7c2d12';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  if (options.smilingBig) {
    ctx.fillStyle = '#ffffff';
    ctx.arc(0, -52, 24, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.arc(0, -56, 20, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  // Rosy warm cheek highlights
  ctx.fillStyle = 'rgba(244, 63, 94, 0.16)';
  ctx.beginPath();
  ctx.ellipse(-38, -62, 12, 7, 0, 0, Math.PI * 2);
  ctx.ellipse(38, -62, 12, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Optional props held by character
  if (options.holdingPhone) {
    ctx.save();
    ctx.translate(78, 88);
    ctx.rotate(-0.18);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-24, -42, 48, 86, 10);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.roundRect(-19, -34, 38, 70, 6);
    ctx.fill();
    ctx.restore();
  }

  if (options.holdingLaptop) {
    ctx.save();
    ctx.translate(-92, 118);
    ctx.rotate(-0.08);
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath();
    ctx.roundRect(-64, -46, 128, 86, 10);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-56, -38, 112, 70, 6);
    ctx.fill();
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(-44, 8, 18, 16);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-18, -6, 18, 30);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(8, -22, 18, 46);
    ctx.restore();
  }

  if (options.holdingCert) {
    ctx.save();
    ctx.translate(88, 122);
    ctx.rotate(0.14);
    ctx.fillStyle = '#1e3a8a';
    ctx.beginPath();
    ctx.roundRect(-48, -62, 96, 124, 12);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(0, -10, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, -10, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (options.pointingRight) {
    ctx.save();
    ctx.strokeStyle = options.skinColor;
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(85, 76);
    ctx.lineTo(175, 22);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawCutePuppyMascot(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  furColor: string,
  earColor: string,
  collarColor: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
  ctx.beginPath();
  ctx.ellipse(0, 140, 88, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body
  ctx.fillStyle = furColor;
  ctx.beginPath();
  ctx.ellipse(0, 56, 68, 82, 0, 0, Math.PI * 2);
  ctx.fill();

  // Belly cream patch
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.ellipse(0, 62, 38, 56, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cute collar & gold tag
  ctx.strokeStyle = collarColor;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-42, 4);
  ctx.quadraticCurveTo(0, 20, 42, 4);
  ctx.stroke();
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(0, 22, 11, 0, Math.PI * 2);
  ctx.fill();

  // Front paws
  ctx.fillStyle = furColor;
  ctx.beginPath();
  ctx.ellipse(-34, 126, 22, 14, 0, 0, Math.PI * 2);
  ctx.ellipse(34, 126, 22, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Slightly tilted playful head
  ctx.save();
  ctx.translate(0, -56);
  ctx.rotate(-0.12);

  // Floppy ears
  ctx.fillStyle = earColor;
  ctx.beginPath();
  ctx.ellipse(-62, 6, 24, 52, 0.35, 0, Math.PI * 2);
  ctx.ellipse(62, 6, 24, 52, -0.35, 0, Math.PI * 2);
  ctx.fill();

  // Head circle
  ctx.fillStyle = furColor;
  ctx.beginPath();
  ctx.ellipse(0, -8, 64, 58, 0, 0, Math.PI * 2);
  ctx.fill();

  // Muzzle
  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.ellipse(0, 12, 34, 24, 0, 0, Math.PI * 2);
  ctx.fill();

  // Nose
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.ellipse(0, 4, 13, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bright expressive eyes
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-24, -18, 9, 0, Math.PI * 2);
  ctx.arc(24, -18, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(-21, -21, 3.5, 0, Math.PI * 2);
  ctx.arc(27, -21, 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Happy pink tongue
  ctx.fillStyle = '#fb7185';
  ctx.beginPath();
  ctx.roundRect(-10, 22, 20, 20, 10);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}

function renderScene0UtilityDesk(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  accent: string,
  secondary: string,
  rand: () => number
) {
  drawSunlitWindowBackdrop(ctx, W, H, '#fffbeb', '#fde68a', '#f59e0b', rand);

  // Crisp wooden desk
  const deskY = H * 0.52;
  const deskGrad = ctx.createLinearGradient(0, deskY, 0, H);
  deskGrad.addColorStop(0, '#d97706');
  deskGrad.addColorStop(0.35, '#b45309');
  deskGrad.addColorStop(1, '#78350f');
  ctx.fillStyle = deskGrad;
  ctx.fillRect(0, deskY, W, H - deskY);

  // Desk edge highlight
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(0, deskY, W, 6);

  // Plant pot in back-left
  drawPlantPot(ctx, W * 0.16, deskY + 18, 1.05);

  // Hero Laptop in center
  const lapW = W * 0.58;
  const lapH = H * 0.24;
  const lapX = W * 0.21;
  const lapY = deskY - lapH + 28;

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.22)';
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.roundRect(lapX, lapY, lapW, lapH, 20);
  ctx.fill();
  ctx.restore();

  // Bright laptop screen
  const scrGrad = ctx.createLinearGradient(lapX, lapY, lapX + lapW, lapY + lapH);
  scrGrad.addColorStop(0, '#0f172a');
  scrGrad.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = scrGrad;
  ctx.beginPath();
  ctx.roundRect(lapX + 14, lapY + 14, lapW - 28, lapH - 28, 12);
  ctx.fill();

  // Live vibrant bar/trend charts inside laptop screen
  const chartColors = ['#22c55e', '#38bdf8', '#f59e0b', '#a855f7', '#10b981', '#06b6d4'];
  for (let i = 0; i < 6; i++) {
    const bh = 45 + (i * 22 + rand() * 35);
    const bx = lapX + 54 + i * ((lapW - 140) / 6);
    const by = lapY + lapH - 42 - bh;
    ctx.fillStyle = chartColors[i % chartColors.length];
    ctx.beginPath();
    ctx.roundRect(bx, by, 34, bh, 6);
    ctx.fill();
  }

  // Rising bright green trend curve on laptop screen
  ctx.strokeStyle = '#4ade80';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(lapX + 42, lapY + lapH * 0.72);
  ctx.bezierCurveTo(
    lapX + lapW * 0.35,
    lapY + lapH * 0.65,
    lapX + lapW * 0.62,
    lapY + lapH * 0.35,
    lapX + lapW - 48,
    lapY + 46
  );
  ctx.stroke();

  // Laptop base keyboard deck
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.roundRect(lapX - 36, lapY + lapH - 4, lapW + 72, 34, 12);
  ctx.fill();

  // Stacked colorful notebooks + pen on right
  ctx.save();
  ctx.translate(W * 0.78, deskY + 86);
  ctx.rotate(0.08);
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(-80, -45, 165, 110, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(-72, -37, 148, 92, 8);
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  for (let l = 0; l < 4; l++) {
    ctx.fillRect(-52, -16 + l * 18, 108, 5);
  }
  ctx.restore();

  // Smartphone on left
  ctx.save();
  ctx.translate(W * 0.16, deskY + 94);
  ctx.rotate(-0.14);
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(-38, -68, 76, 136, 14);
  ctx.fill();
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.roundRect(-31, -58, 62, 116, 10);
  ctx.fill();
  ctx.restore();

  // Warm steaming ceramic chai cup
  ctx.save();
  ctx.translate(W * 0.84, deskY - 22);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(-34, -46, 68, 66, 16);
  ctx.fill();
  ctx.fillStyle = '#d97706';
  ctx.beginPath();
  ctx.ellipse(0, -46, 30, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Steam curls
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, -64);
  ctx.quadraticCurveTo(-22, -88, -6, -108);
  ctx.moveTo(12, -62);
  ctx.quadraticCurveTo(24, -84, 8, -104);
  ctx.stroke();
  ctx.restore();
}

function renderScene1HumanAndMascot(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  accent: string,
  secondary: string,
  castTheme: RealisticAdCastTheme,
  rand: () => number
) {
  drawSunlitWindowBackdrop(ctx, W, H, '#ecfeff', '#cffafe', '#fbbf24', rand);

  // Cozy living room sofa backdrop
  const sofaY = H * 0.56;
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.roundRect(W * 0.08, sofaY, W * 0.84, H * 0.28, 38);
  ctx.fill();
  ctx.fillStyle = '#eab308';
  ctx.beginPath();
  ctx.roundRect(W * 0.08, sofaY + 75, W * 0.84, H * 0.2, 24);
  ctx.fill();

  // Potted indoor plant on left
  drawPlantPot(ctx, W * 0.14, sofaY + 24, 0.95);

  if (castTheme === 'animal-mascot') {
    // Spotlight adorable mascot hero in center + playful floating spark badges
    drawCutePuppyMascot(ctx, W * 0.5, H * 0.52, 1.55, '#f59e0b', '#b45309', accent);
    // Floating bright laptop next to puppy
    ctx.save();
    ctx.translate(W * 0.5, H * 0.72);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(-140, -18, 280, 26, 12);
    ctx.fill();
    ctx.restore();
  } else {
    // Expressive young Indian student/professional holding smartphone + cute Golden Retriever beside them
    drawCharacterPerson(ctx, W * 0.36, H * 0.44, W > H ? 0.92 : 1.15, {
      shirtColor: accent,
      skinColor: '#eab38f',
      hairColor: '#1e1b4b',
      smilingBig: true,
      holdingPhone: true,
    });

    if (castTheme !== 'human-students') {
      drawCutePuppyMascot(
        ctx,
        W * 0.72,
        H * 0.54,
        W > H ? 1.0 : 1.18,
        '#f59e0b',
        '#b45309',
        secondary
      );
    } else {
      // Second friend/student leaning in happily
      drawCharacterPerson(ctx, W * 0.72, H * 0.46, W > H ? 0.88 : 1.08, {
        shirtColor: '#0ea5e9',
        skinColor: '#d99b76',
        hairColor: '#0f172a',
        smilingBig: true,
      });
    }
  }

  // Cheerful thought/sparkle bubbles above character & pet
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.12)';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.roundRect(W * 0.52, H * 0.2, 150, 72, 36);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.font = '800 34px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('✨ WOW!', W * 0.52 + 75, H * 0.2 + 37);
  ctx.restore();
}

function renderScene2TeacherClassroom(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  accent: string,
  secondary: string,
  rand: () => number
) {
  drawSunlitWindowBackdrop(ctx, W, H, '#eff6ff', '#dbeafe', '#ffffff', rand);

  // Large bright smartboard / classroom whiteboard
  const boardX = W * 0.1;
  const boardY = H * 0.13;
  const boardW = W * 0.8;
  const boardH = H * 0.26;
  ctx.save();
  ctx.fillStyle = '#064e3b';
  ctx.beginPath();
  ctx.roundRect(boardX, boardY, boardW, boardH, 16);
  ctx.fill();
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 12;
  ctx.stroke();

  // Diagram charts & code lines drawn on smartboard
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(boardX + 48, boardY + boardH - 55);
  ctx.lineTo(boardX + 140, boardY + boardH - 110);
  ctx.lineTo(boardX + 230, boardY + boardH - 92);
  ctx.lineTo(boardX + 340, boardY + 62);
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  for (let b = 0; b < 4; b++) {
    ctx.beginPath();
    ctx.roundRect(boardX + boardW * 0.56 + b * 48, boardY + boardH - 50 - b * 36, 32, 32 + b * 36, 6);
    ctx.fill();
  }
  ctx.restore();

  // Inspiring Teacher standing & pointing at board
  drawCharacterPerson(ctx, W * 0.34, H * 0.48, W > H ? 0.92 : 1.12, {
    shirtColor: '#ffffff',
    blazerColor: '#1d4ed8',
    skinColor: '#e2a47e',
    hairColor: '#0f172a',
    hasGlasses: true,
    smilingBig: true,
    pointingRight: true,
  });

  // Two engaged students in foreground at modern computer lab desks
  drawCharacterPerson(ctx, W * 0.74, H * 0.54, W > H ? 0.84 : 1.0, {
    shirtColor: secondary,
    skinColor: '#eab38f',
    hairColor: '#1e293b',
    smilingBig: false,
  });

  // Modern computer lab desk across bottom foreground
  const labY = H * 0.65;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, labY, W, H - labY);
  ctx.fillStyle = accent;
  ctx.fillRect(0, labY, W, 8);

  // Twin desktop monitors on lab desk
  [W * 0.24, W * 0.66].forEach((mx) => {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(mx - 105, labY - 125, 210, 125, 14);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.roundRect(mx - 95, labY - 115, 190, 105, 8);
    ctx.fill();
    ctx.fillStyle = '#334155';
    ctx.fillRect(mx - 18, labY, 36, 26);
  });
}

function renderScene3HappyAchiever(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  accent: string,
  secondary: string,
  rand: () => number
) {
  drawSunlitWindowBackdrop(ctx, W, H, '#fff7ed', '#fed7aa', '#f59e0b', rand);

  // Subtle celebratory geometric bokeh & confetti sparks
  const colors = [accent, secondary, '#10b981', '#f59e0b', '#ec4899'];
  for (let i = 0; i < 24; i++) {
    ctx.fillStyle = `${colors[i % colors.length]}55`;
    ctx.beginPath();
    ctx.arc(rand() * W, rand() * H * 0.78, 8 + rand() * 24, 0, Math.PI * 2);
    ctx.fill();
  }

  // Golden circular studio spotlight behind hero achiever
  const spot = ctx.createRadialGradient(W * 0.5, H * 0.44, 40, W * 0.5, H * 0.44, W * 0.46);
  spot.addColorStop(0, '#fef08a');
  spot.addColorStop(1, 'rgba(254, 240, 138, 0)');
  ctx.fillStyle = spot;
  ctx.fillRect(0, 0, W, H);

  // Plants framing studio background
  drawPlantPot(ctx, W * 0.14, H * 0.68, 1.0);
  drawPlantPot(ctx, W * 0.86, H * 0.68, 1.0);

  // Confident smiling young Indian achiever holding laptop & gold-seal certificate
  drawCharacterPerson(ctx, W * 0.5, H * 0.46, W > H ? 1.05 : 1.25, {
    shirtColor: '#ffffff',
    blazerColor: '#d97706',
    skinColor: '#e6aa82',
    hairColor: '#1e1b4b',
    smilingBig: true,
    holdingLaptop: true,
    holdingCert: true,
  });
}

export function generateDistinctIllustratedScene(params: {
  sceneNumber: number; // 1..4
  role: CommercialSceneRole;
  adCastTheme: RealisticAdCastTheme;
  topic?: string;
  customPrompt?: string;
  brandColor?: string;
  aspectRatio?: CreativeFormatRatio;
  variationSeed?: number;
}): string {
  if (typeof document === 'undefined') return '';

  const seed =
    (params.variationSeed || Date.now()) + params.sceneNumber * 7919 + params.adCastTheme.length * 97;
  const rand = prng(seed);

  const theme = derivePromptTheme({
    topic: params.topic,
    customPrompt: params.customPrompt,
    brandColor: params.brandColor,
    seed,
  });

  const W = 1080;
  const H = params.aspectRatio === '1:1' ? 1080 : 1920;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const accent = params.brandColor || theme.accentColor || '#2563eb';
  const secondary = theme.secondaryGlow || '#0ea5e9';

  const idx = (params.sceneNumber - 1) % 4;

  // Pick visual subject cleanly per scene index AND cast theme so all 4 scenes are 100% distinct
  if (params.adCastTheme === 'utility-gadgets') {
    if (idx === 0) renderScene0UtilityDesk(ctx, W, H, accent, secondary, rand);
    else if (idx === 1) renderScene0UtilityDesk(ctx, W, H, '#0ea5e9', '#10b981', rand);
    else if (idx === 2) renderScene2TeacherClassroom(ctx, W, H, accent, secondary, rand);
    else renderScene3HappyAchiever(ctx, W, H, accent, secondary, rand);
  } else if (params.adCastTheme === 'teacher-classroom') {
    if (idx === 0) renderScene0UtilityDesk(ctx, W, H, accent, secondary, rand);
    else if (idx === 1) renderScene2TeacherClassroom(ctx, W, H, '#2563eb', '#f59e0b', rand);
    else if (idx === 2) renderScene2TeacherClassroom(ctx, W, H, '#059669', '#06b6d4', rand);
    else renderScene3HappyAchiever(ctx, W, H, accent, secondary, rand);
  } else if (params.adCastTheme === 'animal-mascot') {
    if (idx === 0) renderScene0UtilityDesk(ctx, W, H, accent, secondary, rand);
    else if (idx === 1)
      renderScene1HumanAndMascot(ctx, W, H, accent, secondary, 'animal-mascot', rand);
    else if (idx === 2)
      renderScene1HumanAndMascot(ctx, W, H, '#10b981', '#f59e0b', 'all-in-one', rand);
    else renderScene3HappyAchiever(ctx, W, H, accent, secondary, rand);
  } else if (params.adCastTheme === 'human-students') {
    if (idx === 0) renderScene0UtilityDesk(ctx, W, H, accent, secondary, rand);
    else if (idx === 1)
      renderScene1HumanAndMascot(ctx, W, H, accent, secondary, 'human-students', rand);
    else if (idx === 2) renderScene2TeacherClassroom(ctx, W, H, accent, secondary, rand);
    else renderScene3HappyAchiever(ctx, W, H, accent, secondary, rand);
  } else {
    // 'all-in-one' or 'custom-prompt-only': 4 unmistakable commercial scenes
    if (idx === 0) {
      renderScene0UtilityDesk(ctx, W, H, accent, secondary, rand);
    } else if (idx === 1) {
      renderScene1HumanAndMascot(ctx, W, H, accent, secondary, 'all-in-one', rand);
    } else if (idx === 2) {
      renderScene2TeacherClassroom(ctx, W, H, accent, secondary, rand);
    } else {
      renderScene3HappyAchiever(ctx, W, H, accent, secondary, rand);
    }
  }

  return canvas.toDataURL('image/png', 0.92);
}

export function buildFourIllustratedCommercialScenes(params: {
  topic: string;
  customPrompt?: string;
  businessName: string;
  category: string;
  brandColor?: string;
  adCastTheme?: RealisticAdCastTheme;
  aspectRatio?: CreativeFormatRatio;
  variationSeed?: number;
}): Array<{
  sceneNumber: number;
  role: CommercialSceneRole;
  title: string;
  lowerThirdCaption: string;
  imageUrl: string;
  sourceType: 'studio-photo';
}> {
  const seed = params.variationSeed || Date.now();
  const castTheme: RealisticAdCastTheme = params.adCastTheme || 'all-in-one';
  const ratio: CreativeFormatRatio = params.aspectRatio === '1:1' ? '1:1' : '9:16';
  const cleanTopic = params.topic.trim() || `${params.businessName} ${params.category}`;

  const metaByTheme: Record<
    RealisticAdCastTheme,
    Array<{ role: CommercialSceneRole; title: string; caption: string }>
  > = {
    'all-in-one': [
      {
        role: 'hook',
        title: 'Scene 1 · Everyday Utility & Workspace',
        caption: `Upgrade your daily skills for ${cleanTopic}`,
      },
      {
        role: 'moment',
        title: 'Scene 2 · Human & Cute Pet Reaction',
        caption: 'Big dreams start with a curious spark!',
      },
      {
        role: 'solution',
        title: 'Scene 3 · Teacher & Live Classroom',
        caption: `Guided hands-on training at ${params.businessName}`,
      },
      {
        role: 'outro',
        title: 'Scene 4 · Happy Achiever & Brand Outro',
        caption: `Join ${params.businessName} today!`,
      },
    ],
    'teacher-classroom': [
      {
        role: 'hook',
        title: 'Scene 1 · Smart Study Desk',
        caption: `Master ${cleanTopic} step by step`,
      },
      {
        role: 'moment',
        title: 'Scene 2 · Personal Mentor Session',
        caption: '1-on-1 guidance from experienced faculty',
      },
      {
        role: 'solution',
        title: 'Scene 3 · Live Classroom Practice',
        caption: `100% practical computer lab at ${params.businessName}`,
      },
      {
        role: 'outro',
        title: 'Scene 4 · Graduate & Brand Outro',
        caption: `Start your batch with ${params.businessName}`,
      },
    ],
    'human-students': [
      {
        role: 'hook',
        title: 'Scene 1 · Everyday Study Setup',
        caption: `Ready to level up your career?`,
      },
      {
        role: 'moment',
        title: 'Scene 2 · Student & Friend Moment',
        caption: `Discover practical courses in ${params.category}`,
      },
      {
        role: 'solution',
        title: 'Scene 3 · Guided Skill Training',
        caption: `Real-world projects with supportive mentors`,
      },
      {
        role: 'outro',
        title: 'Scene 4 · Confident Achiever Outro',
        caption: `Build your career with ${params.businessName}`,
      },
    ],
    'animal-mascot': [
      {
        role: 'hook',
        title: 'Scene 1 · Desk & Tech Setup',
        caption: `Something exciting is open on screen!`,
      },
      {
        role: 'moment',
        title: 'Scene 2 · Cute Puppy Mascot Reaction',
        caption: `Even your furry friend is amazed!`,
      },
      {
        role: 'solution',
        title: 'Scene 3 · Study With Your Mascot',
        caption: `Fun, practical learning at ${params.businessName}`,
      },
      {
        role: 'outro',
        title: 'Scene 4 · Happy Achiever Outro',
        caption: `Call or WhatsApp ${params.businessName} now`,
      },
    ],
    'utility-gadgets': [
      {
        role: 'hook',
        title: 'Scene 1 · Morning Desk & Laptop',
        caption: `Modern tools for modern careers`,
      },
      {
        role: 'moment',
        title: 'Scene 2 · Live Charts & Software',
        caption: `Practical Tally, ADCA & trading workflows`,
      },
      {
        role: 'solution',
        title: 'Scene 3 · Smart Lab Hardware',
        caption: `Practice directly on modern studio PCs`,
      },
      {
        role: 'outro',
        title: 'Scene 4 · Career Ready Outro',
        caption: `${params.businessName} · Learn & Grow`,
      },
    ],
    'custom-prompt-only': [
      {
        role: 'hook',
        title: 'Scene 1 · Opening Visual Hook',
        caption: cleanTopic,
      },
      {
        role: 'moment',
        title: 'Scene 2 · Story & Emotion',
        caption: `Tailored for local learners & businesses`,
      },
      {
        role: 'solution',
        title: 'Scene 3 · Interactive Solution',
        caption: `Hands-on quality at ${params.businessName}`,
      },
      {
        role: 'outro',
        title: 'Scene 4 · Success & Brand Outro',
        caption: `Connect with ${params.businessName} today`,
      },
    ],
  };

  const list = metaByTheme[castTheme] || metaByTheme['all-in-one'];
  return list.map((item, idx) => ({
    sceneNumber: idx + 1,
    role: item.role,
    title: item.title,
    lowerThirdCaption: item.caption,
    imageUrl: generateDistinctIllustratedScene({
      sceneNumber: idx + 1,
      role: item.role,
      adCastTheme: castTheme,
      topic: cleanTopic,
      customPrompt: params.customPrompt,
      brandColor: params.brandColor,
      aspectRatio: ratio,
      variationSeed: seed,
    }),
    sourceType: 'studio-photo' as const,
  }));
}
