/**
 * Client-side Canvas Background Removal & Cutout Processor
 * Preserves existing alpha transparency on PNGs, and removes solid/white studio
 * backgrounds using border-seeded flood fill + soft edge feathering so subjects
 * blend seamlessly over curved commercial agency poster shapes.
 */

function loadCorsImage(src: string): Promise<HTMLImageElement | null> {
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

export async function processSubjectCutout(
  imageSrc: string,
  removeSolidBg: boolean,
  tolerance = 54
): Promise<string> {
  if (!imageSrc || typeof document === 'undefined') {
    return imageSrc;
  }
  if (!removeSolidBg) {
    return imageSrc;
  }

  const img = await loadCorsImage(imageSrc);
  if (!img) return imageSrc;

  const maxSide = 780;
  const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return imageSrc;

  ctx.drawImage(img, 0, 0, w, h);

  let imageData: ImageData;
  try {
    imageData = ctx.getImageData(0, 0, w, h);
  } catch {
    // Tainted external URL cannot have pixels manipulated client-side
    return imageSrc;
  }

  const data = imageData.data;

  // 1. Check if the uploaded asset is already a transparent cutout PNG
  const borderSamples: Array<[number, number]> = [
    [2, 2],
    [w - 3, 2],
    [2, h - 3],
    [w - 3, h - 3],
    [Math.floor(w * 0.5), 2],
    [2, Math.floor(h * 0.35)],
    [w - 3, Math.floor(h * 0.35)],
    [Math.floor(w * 0.25), 2],
    [Math.floor(w * 0.75), 2],
  ];

  let transparentCorners = 0;
  const rgbSamples: Array<[number, number, number]> = [];
  for (const [sx, sy] of borderSamples) {
    const cx = Math.max(0, Math.min(w - 1, sx));
    const cy = Math.max(0, Math.min(h - 1, sy));
    const idx = (cy * w + cx) * 4;
    if (data[idx + 3] < 200) {
      transparentCorners += 1;
    } else {
      rgbSamples.push([data[idx], data[idx + 1], data[idx + 2]]);
    }
  }

  if (transparentCorners >= 4 || rgbSamples.length === 0) {
    return imageSrc;
  }

  // 2. Estimate solid background color using average of upper/corner border pixels
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  for (const [r, g, b] of rgbSamples) {
    sumR += r;
    sumG += g;
    sumB += b;
  }
  const bgR = Math.round(sumR / rgbSamples.length);
  const bgG = Math.round(sumG / rgbSamples.length);
  const bgB = Math.round(sumB / rgbSamples.length);

  const featherRange = 28;
  const maxDist = tolerance + featherRange;

  function colorDist(idx: number): number {
    const dr = data[idx] - bgR;
    const dg = data[idx + 1] - bgG;
    const db = data[idx + 2] - bgB;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  }

  // 3. Edge-seeded BFS flood fill so interior white clothing/teeth remain intact
  const total = w * h;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  function enqueue(p: number) {
    if (visited[p]) return;
    visited[p] = 1;
    queue[tail++] = p;
  }

  for (let x = 0; x < w; x++) {
    enqueue(x);
    enqueue((h - 1) * w + x);
  }
  for (let y = 1; y < h - 1; y++) {
    enqueue(y * w);
    enqueue(y * w + (w - 1));
  }

  while (head < tail) {
    const p = queue[head++];
    const idx = p * 4;
    const dist = colorDist(idx);

    if (dist <= tolerance) {
      data[idx + 3] = 0;
      const x = p % w;
      const y = (p - x) / w;
      if (x > 0) enqueue(p - 1);
      if (x < w - 1) enqueue(p + 1);
      if (y > 0) enqueue(p - w);
      if (y < h - 1) enqueue(p + w);
    } else if (dist <= maxDist) {
      // Soft anti-aliased edge feathering
      const ratio = (dist - tolerance) / featherRange;
      const nextAlpha = Math.max(0, Math.min(255, Math.round(ratio * data[idx + 3])));
      data[idx + 3] = nextAlpha;
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL('image/png');
}
