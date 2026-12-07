export interface FaceProfileRecord {
  id: string;
  userId: string;
  displayName: string;
  email: string;
  descriptor: string;
  thumbnailDataUrl?: string;
  livenessVerified: boolean;
  livenessStepsCompleted: number;
  status: "active" | "revoked";
  enrolledAt: string;
  lastUnlockedAt?: string;
}

export interface FrameAnalysisResult {
  hasLiveSignal: boolean;
  faceCentered: boolean;
  cx: number; // -1 (left) to +1 (right) in mirrored user space
  cy: number;
  avgLuma: number;
  eyeEnergy: number;
  contrast: number;
}

const ANALYSIS_W = 160;
const ANALYSIS_H = 120;

/**
 * Analyzes a mirrored webcam frame for live facial silhouette centroid, contrast, and eye-band activity.
 */
export function analyzeVideoFrame(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement
): FrameAnalysisResult {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return {
      hasLiveSignal: false,
      faceCentered: false,
      cx: 0,
      cy: 0,
      avgLuma: 0,
      eyeEnergy: 0,
      contrast: 0,
    };
  }

  if (canvas.width !== ANALYSIS_W) canvas.width = ANALYSIS_W;
  if (canvas.height !== ANALYSIS_H) canvas.height = ANALYSIS_H;

  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return {
      hasLiveSignal: false,
      faceCentered: false,
      cx: 0,
      cy: 0,
      avgLuma: 0,
      eyeEnergy: 0,
      contrast: 0,
    };
  }

  // Draw mirrored horizontally so physical right/left matches user expectation
  ctx.save();
  ctx.translate(ANALYSIS_W, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, ANALYSIS_W, ANALYSIS_H);
  ctx.restore();

  const img = ctx.getImageData(0, 0, ANALYSIS_W, ANALYSIS_H).data;

  let totalLuma = 0;
  let lumaSq = 0;
  let totalPixels = 0;

  let weightedX = 0;
  let weightedY = 0;
  let totalWeight = 0;

  let eyeSum = 0;
  let eyeCount = 0;

  // Center analysis box for silhouette / skin / edge weighting
  for (let y = 14; y < ANALYSIS_H - 10; y += 2) {
    for (let x = 24; x < ANALYSIS_W - 24; x += 2) {
      const idx = (y * ANALYSIS_W + x) * 4;
      const r = img[idx];
      const g = img[idx + 1];
      const b = img[idx + 2];
      const luma = 0.299 * r + 0.587 * g + 0.114 * b;

      totalLuma += luma;
      lumaSq += luma * luma;
      totalPixels += 1;

      // Skin-tone + central luminance weighting for head centroid tracking
      const isSkinLike =
        r > 55 &&
        g > 35 &&
        b > 20 &&
        r >= g * 0.92 &&
        r - Math.min(g, b) > 8;
      const rightIdx = (y * ANALYSIS_W + Math.min(ANALYSIS_W - 1, x + 2)) * 4;
      const rightLuma =
        0.299 * img[rightIdx] + 0.587 * img[rightIdx + 1] + 0.114 * img[rightIdx + 2];
      const edge = Math.abs(luma - rightLuma);

      const weight = (isSkinLike ? 2.4 : 0.35) + Math.min(edge / 18, 1.8);
      weightedX += x * weight;
      weightedY += y * weight;
      totalWeight += weight;

      // Eye-band strip (upper-center facial region)
      if (y >= 32 && y <= 58 && x >= 48 && x <= 112) {
        eyeSum += luma;
        eyeCount += 1;
      }
    }
  }

  const avgLuma = totalPixels > 0 ? totalLuma / totalPixels : 0;
  const variance = totalPixels > 0 ? lumaSq / totalPixels - avgLuma * avgLuma : 0;
  const contrast = Math.sqrt(Math.max(0, variance));

  const normCx =
    totalWeight > 0 ? ((weightedX / totalWeight) - ANALYSIS_W / 2) / (ANALYSIS_W / 2) : 0;
  const normCy =
    totalWeight > 0 ? ((weightedY / totalWeight) - ANALYSIS_H / 2) / (ANALYSIS_H / 2) : 0;
  const eyeEnergy = eyeCount > 0 ? eyeSum / eyeCount : avgLuma;

  const hasLiveSignal = avgLuma > 16 && avgLuma < 245 && contrast >= 10;
  const faceCentered =
    hasLiveSignal && Math.abs(normCx) < 0.22 && Math.abs(normCy) < 0.25;

  return {
    hasLiveSignal,
    faceCentered,
    cx: normCx,
    cy: normCy,
    avgLuma,
    eyeEnergy,
    contrast,
  };
}

/**
 * Captures a compact 16x12 grayscale vector for real-time micro-motion / anti-spoof verification.
 */
export function captureMiniMotionSample(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement
): number[] {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return [];
  }
  const w = 16;
  const h = 12;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];
  ctx.drawImage(video, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const out: number[] = [];
  for (let i = 0; i < data.length; i += 4) {
    out.push(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
  }
  return out;
}

/**
 * Computes mean absolute luminance difference between two mini motion frames.
 */
export function computeFrameMotionDelta(sampleA: number[], sampleB: number[]): number {
  if (!sampleA.length || sampleA.length !== sampleB.length) return 0;
  let total = 0;
  for (let i = 0; i < sampleA.length; i++) {
    total += Math.abs(sampleA[i] - sampleB[i]);
  }
  return total / sampleA.length;
}

function quantizeZeroMeanUnitVar(values: number[]): string {
  const mean = values.reduce((acc, v) => acc + v, 0) / Math.max(1, values.length);
  const variance =
    values.reduce((acc, v) => acc + (v - mean) * (v - mean), 0) / Math.max(1, values.length);
  const std = Math.max(1, Math.sqrt(variance));
  return values
    .map((v) => {
      const norm = Math.round(128 + ((v - mean) / std) * 42);
      const clamped = Math.max(0, Math.min(255, norm));
      return clamped.toString(16).padStart(2, "0");
    })
    .join("");
}

/**
 * Extracts a strict 1024-char (512-byte) dual biometric hex descriptor:
 * - Bytes 0..255: 16x16 zero-mean normalized facial luma grid
 * - Bytes 256..511: 16x16 zero-mean normalized Sobel facial edge/contour grid
 * Plus a compact <= 7800 char 64x64 JPEG thumbnail for Admin Security Vault storage.
 */
export function captureFaceBiometrics(
  video: HTMLVideoElement,
  analysisCanvas: HTMLCanvasElement,
  thumbCanvas: HTMLCanvasElement,
  centerOffset?: { cx?: number; cy?: number }
): { descriptor: string; thumbnailDataUrl: string } {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return { descriptor: "", thumbnailDataUrl: "" };
  }

  const w = ANALYSIS_W;
  const h = ANALYSIS_H;
  if (analysisCanvas.width !== w) analysisCanvas.width = w;
  if (analysisCanvas.height !== h) analysisCanvas.height = h;

  const ctx = analysisCanvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return { descriptor: "", thumbnailDataUrl: "" };
  }

  ctx.save();
  ctx.translate(w, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, w, h);
  ctx.restore();

  // Subtle centroid-guided ROI alignment (clamped +/-10px) for stable owner alignment
  const roiW = 76;
  const roiH = 88;
  const shiftX = Math.max(-10, Math.min(10, Math.round((centerOffset?.cx ?? 0) * 32)));
  const shiftY = Math.max(-8, Math.min(8, Math.round((centerOffset?.cy ?? 0) * 24)));
  const roiX = Math.max(4, Math.min(w - roiW - 4, 42 + shiftX));
  const roiY = Math.max(4, Math.min(h - roiH - 4, 16 + shiftY));

  const img = ctx.getImageData(roiX, roiY, roiW, roiH).data;

  // Build ROI luma plane for accurate intensity pooling & Sobel edge computation
  const lumaPlane = new Float32Array(roiW * roiH);
  for (let py = 0; py < roiH; py++) {
    for (let px = 0; px < roiW; px++) {
      const idx = (py * roiW + px) * 4;
      lumaPlane[py * roiW + px] =
        0.299 * img[idx] + 0.587 * img[idx + 1] + 0.114 * img[idx + 2];
    }
  }

  const gridSize = 16;
  const cellW = roiW / gridSize;
  const cellH = roiH / gridSize;
  const lumaGrid: number[] = [];
  const edgeGrid: number[] = [];

  for (let gy = 0; gy < gridSize; gy++) {
    for (let gx = 0; gx < gridSize; gx++) {
      const startX = Math.floor(gx * cellW);
      const endX = Math.max(startX + 1, Math.floor((gx + 1) * cellW));
      const startY = Math.floor(gy * cellH);
      const endY = Math.max(startY + 1, Math.floor((gy + 1) * cellH));
      let lumaSum = 0;
      let edgeSum = 0;
      let count = 0;

      for (let py = startY; py < endY; py++) {
        const ym = Math.max(0, py - 1);
        const yp = Math.min(roiH - 1, py + 1);
        for (let px = startX; px < endX; px++) {
          const xm = Math.max(0, px - 1);
          const xp = Math.min(roiW - 1, px + 1);

          const c = lumaPlane[py * roiW + px];
          lumaSum += c;

          // 3x3 Sobel gradient magnitude
          const tl = lumaPlane[ym * roiW + xm];
          const tc = lumaPlane[ym * roiW + px];
          const tr = lumaPlane[ym * roiW + xp];
          const ml = lumaPlane[py * roiW + xm];
          const mr = lumaPlane[py * roiW + xp];
          const bl = lumaPlane[yp * roiW + xm];
          const bc = lumaPlane[yp * roiW + px];
          const br = lumaPlane[yp * roiW + xp];

          const sobelX = -tl + tr - 2 * ml + 2 * mr - bl + br;
          const sobelY = -tl - 2 * tc - tr + bl + 2 * bc + br;
          edgeSum += Math.hypot(sobelX, sobelY);
          count += 1;
        }
      }
      lumaGrid.push(count > 0 ? lumaSum / count : 128);
      edgeGrid.push(count > 0 ? edgeSum / count : 0);
    }
  }

  // Reject flat / blank frames with near-zero facial variance
  const lumaMean = lumaGrid.reduce((acc, v) => acc + v, 0) / lumaGrid.length;
  const lumaStd = Math.sqrt(
    lumaGrid.reduce((acc, v) => acc + (v - lumaMean) * (v - lumaMean), 0) / lumaGrid.length
  );
  if (lumaStd < 4.5) {
    return { descriptor: "", thumbnailDataUrl: "" };
  }

  const lumaHex = quantizeZeroMeanUnitVar(lumaGrid); // 512 hex chars
  const edgeHex = quantizeZeroMeanUnitVar(edgeGrid); // 512 hex chars
  const fullDescriptor = `${lumaHex}${edgeHex}`.slice(0, 1024);

  // Capture compact 64x64 JPEG thumbnail (mirrored) under 7800 chars for Firestore & Admin preview
  let thumbnailDataUrl = "";
  const tSize = 64;
  thumbCanvas.width = tSize;
  thumbCanvas.height = tSize;
  const tCtx = thumbCanvas.getContext("2d");
  if (tCtx) {
    const srcMin = Math.min(video.videoWidth || 320, video.videoHeight || 240);
    const sx = Math.max(0, ((video.videoWidth || srcMin) - srcMin) / 2);
    const sy = Math.max(0, ((video.videoHeight || srcMin) - srcMin) / 2);
    tCtx.save();
    tCtx.translate(tSize, 0);
    tCtx.scale(-1, 1);
    tCtx.drawImage(video, sx, sy, srcMin, srcMin, 0, 0, tSize, tSize);
    tCtx.restore();
    thumbnailDataUrl = thumbCanvas.toDataURL("image/jpeg", 0.52);
    if (thumbnailDataUrl.length > 7800) {
      thumbnailDataUrl = thumbCanvas.toDataURL("image/jpeg", 0.32).slice(0, 7800);
    }
  }

  return {
    descriptor: fullDescriptor,
    thumbnailDataUrl,
  };
}

function decodeHexBytes(hex: string): number[] {
  const len = Math.floor(hex.length / 2);
  const out: number[] = [];
  for (let i = 0; i < len; i++) {
    const val = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    out.push(Number.isFinite(val) ? val : 128);
  }
  return out;
}

function pearsonCorr(vecA: number[], vecB: number[], start = 0, end?: number): number {
  const sliceEnd = Math.min(vecA.length, vecB.length, end ?? vecA.length);
  const count = sliceEnd - start;
  if (count <= 4) return 0;

  let sumA = 0;
  let sumB = 0;
  for (let i = start; i < sliceEnd; i++) {
    sumA += vecA[i];
    sumB += vecB[i];
  }
  const meanA = sumA / count;
  const meanB = sumB / count;

  let num = 0;
  let denA = 0;
  let denB = 0;
  for (let i = start; i < sliceEnd; i++) {
    const da = vecA[i] - meanA;
    const db = vecB[i] - meanB;
    num += da * db;
    denA += da * da;
    denB += db * db;
  }
  const denom = Math.sqrt(denA * denB);
  if (denom < 1e-6) return 0;
  return num / denom;
}

function l1Similarity(vecA: number[], vecB: number[]): number {
  const len = Math.min(vecA.length, vecB.length);
  if (!len) return 0;
  let diffSum = 0;
  for (let i = 0; i < len; i++) {
    diffSum += Math.abs(vecA[i] - vecB[i]);
  }
  const meanDiff = diffSum / len;
  return Math.max(0, 1 - meanDiff / 88);
}

function minRegionalBandCorr(vecA: number[], vecB: number[]): number {
  if (vecA.length < 256 || vecB.length < 256) {
    return pearsonCorr(vecA, vecB);
  }
  // 16x16 grid split into Eyes/Brow (rows 2..6), Mid-face/Nose (rows 6..11), Mouth/Jaw (rows 11..15)
  const eyeBand = pearsonCorr(vecA, vecB, 32, 112);
  const noseBand = pearsonCorr(vecA, vecB, 96, 192);
  const mouthBand = pearsonCorr(vecA, vecB, 176, 256);
  return Math.min(eyeBand, noseBand, mouthBand);
}

/**
 * Returns the strict biometric pass threshold depending on descriptor version (1024-char dual vs 512-char legacy).
 */
export function getRequiredFaceMatchThreshold(hexA: string, hexB: string): number {
  const isDual = hexA.length === 1024 && hexB.length === 1024;
  return isDual ? 0.78 : 0.84;
}

/**
 * Strict multi-metric biometric comparison [0..1]:
 * Combines luminance Pearson correlation, Sobel facial edge-contour correlation, L1 distance similarity,
 * and regional facial band consistency (eyes + nose + mouth must all align to prevent cross-person unlocks).
 */
export function compareFaceDescriptors(hexA: string, hexB: string): number {
  if (!hexA || !hexB || hexA.length < 512 || hexB.length < 512) return 0;

  // Dual 1024-char biometric comparison (512 luma + 512 Sobel edge structure)
  if (hexA.length === 1024 && hexB.length === 1024) {
    const lumaA = decodeHexBytes(hexA.slice(0, 512));
    const lumaB = decodeHexBytes(hexB.slice(0, 512));
    const edgeA = decodeHexBytes(hexA.slice(512, 1024));
    const edgeB = decodeHexBytes(hexB.slice(512, 1024));

    const lumaCorr = Math.max(0, pearsonCorr(lumaA, lumaB));
    const edgeCorr = Math.max(0, pearsonCorr(edgeA, edgeB));
    const lumaL1 = l1Similarity(lumaA, lumaB);
    const edgeL1 = l1Similarity(edgeA, edgeB);
    const minLumaBand = Math.max(0, minRegionalBandCorr(lumaA, lumaB));
    const minEdgeBand = Math.max(0, minRegionalBandCorr(edgeA, edgeB));

    let composite =
      0.38 * lumaCorr + 0.42 * edgeCorr + 0.1 * lumaL1 + 0.1 * edgeL1;

    // Cross-identity gate: if eye, nose, or mouth structure disagrees, strongly reject
    if (
      edgeCorr < 0.56 ||
      lumaCorr < 0.60 ||
      minLumaBand < 0.44 ||
      minEdgeBand < 0.34
    ) {
      composite *= 0.52;
    }
    return Math.max(0, Math.min(1, composite));
  }

  // Legacy 512-char fallback comparison (strictly gated on regional bands)
  const lumaA = decodeHexBytes(hexA.slice(0, 512));
  const lumaB = decodeHexBytes(hexB.slice(0, 512));
  const lumaCorr = Math.max(0, pearsonCorr(lumaA, lumaB));
  const lumaL1 = l1Similarity(lumaA, lumaB);
  const minBand = Math.max(0, minRegionalBandCorr(lumaA, lumaB));

  let score = 0.65 * lumaCorr + 0.2 * lumaL1 + 0.15 * minBand;
  if (lumaCorr < 0.72 || minBand < 0.50) {
    score *= 0.55;
  }
  return Math.max(0, Math.min(1, score));
}
