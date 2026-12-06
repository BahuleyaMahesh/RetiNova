import { BRIGHT_PIXEL_THRESHOLD, DARK_PIXEL_THRESHOLD } from '../styles/tokens';
import type {
  BrightnessAnalysis,
  BrightnessBand,
  ChannelStats,
  ColourAnalysis,
  ContrastAnalysis,
  ContrastDeviationBand,
  RegionStats,
  SharpnessAnalysis,
} from '../types/analysis';

const REGION_LABELS: ReadonlyArray<{ label: string; shortLabel: string }> = [
  { label: 'Top-Left', shortLabel: 'TL' },
  { label: 'Top-Center', shortLabel: 'TC' },
  { label: 'Top-Right', shortLabel: 'TR' },
  { label: 'Middle-Left', shortLabel: 'ML' },
  { label: 'Center', shortLabel: 'C' },
  { label: 'Middle-Right', shortLabel: 'MR' },
  { label: 'Bottom-Left', shortLabel: 'BL' },
  { label: 'Bottom-Center', shortLabel: 'BC' },
  { label: 'Bottom-Right', shortLabel: 'BR' },
];

export const BRIGHTNESS_BAND_DEFS: ReadonlyArray<{
  label: string;
  range: string;
  min: number;
  max: number;
}> = [
  { label: 'Very Dark', range: '0–50', min: 0, max: 50 },
  { label: 'Dark', range: '51–101', min: 51, max: 101 },
  { label: 'Mid-Tone', range: '102–152', min: 102, max: 152 },
  { label: 'Bright', range: '153–203', min: 153, max: 203 },
  { label: 'Very Bright', range: '204–255', min: 204, max: 255 },
];

export function computePercentileFromHistogram(
  histogram: number[],
  totalPixels: number,
  percentile: number
): number | null {
  if (totalPixels <= 0 || histogram.length !== 256) return null;
  const clampedP = Math.max(0, Math.min(100, percentile));
  const target = (clampedP / 100) * totalPixels;
  let cumulative = 0;
  for (let i = 0; i < 256; i++) {
    cumulative += histogram[i];
    if (cumulative >= target) {
      return i;
    }
  }
  return 255;
}

export function computeChannelStats(values: Uint8Array): ChannelStats {
  const n = values.length;
  const histogram = new Array<number>(256).fill(0);

  if (n === 0) {
    return {
      mean: null,
      stdDev: null,
      min: null,
      max: null,
      median: null,
      histogram,
    };
  }

  let sum = 0;
  let min = 255;
  let max = 0;

  for (let i = 0; i < n; i++) {
    const v = values[i];
    sum += v;
    histogram[v] += 1;
    if (v < min) min = v;
    if (v > max) max = v;
  }

  const mean = sum / n;

  // Compute variance from histogram for numerical stability and speed
  let varianceSum = 0;
  for (let v = 0; v < 256; v++) {
    const count = histogram[v];
    if (count > 0) {
      const diff = v - mean;
      varianceSum += count * diff * diff;
    }
  }
  const stdDev = Math.sqrt(varianceSum / n);
  const median = computePercentileFromHistogram(histogram, n, 50);

  return {
    mean,
    stdDev,
    min,
    max,
    median,
    histogram,
  };
}

export function extractRgbAndGrayscale(rgba: Uint8ClampedArray): {
  red: Uint8Array;
  green: Uint8Array;
  blue: Uint8Array;
  grayscale: Uint8Array;
  hasTransparency: boolean;
  nonZeroPixelCount: number;
} {
  const pixelCount = Math.floor(rgba.length / 4);
  const red = new Uint8Array(pixelCount);
  const green = new Uint8Array(pixelCount);
  const blue = new Uint8Array(pixelCount);
  const grayscale = new Uint8Array(pixelCount);

  let hasTransparency = false;
  let nonZeroPixelCount = 0;

  for (let i = 0, p = 0; p < pixelCount; i += 4, p++) {
    const r = rgba[i];
    const g = rgba[i + 1];
    const b = rgba[i + 2];
    const a = rgba[i + 3];

    if (a < 255) hasTransparency = true;
    if ((r > 0 || g > 0 || b > 0) && a > 0) nonZeroPixelCount += 1;

    red[p] = r;
    green[p] = g;
    blue[p] = b;
    // ITU-R BT.601 luminance formula rounded to [0, 255]
    grayscale[p] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  }

  return { red, green, blue, grayscale, hasTransparency, nonZeroPixelCount };
}

export function computeColourAnalysis(
  red: Uint8Array,
  green: Uint8Array,
  blue: Uint8Array,
  grayscale: Uint8Array
): ColourAnalysis {
  return {
    red: computeChannelStats(red),
    green: computeChannelStats(green),
    blue: computeChannelStats(blue),
    grayscale: computeChannelStats(grayscale),
  };
}

export function computeBrightnessAnalysis(grayscaleStats: ChannelStats, totalPixels: number): BrightnessAnalysis {
  const bands: BrightnessBand[] = BRIGHTNESS_BAND_DEFS.map((def) => {
    let count = 0;
    for (let v = def.min; v <= def.max; v++) {
      count += grayscaleStats.histogram[v] ?? 0;
    }
    return {
      label: def.label,
      range: def.range,
      min: def.min,
      max: def.max,
      count,
      percentage: totalPixels > 0 ? (count / totalPixels) * 100 : 0,
    };
  });

  let darkPixelCount = 0;
  for (let v = 0; v < DARK_PIXEL_THRESHOLD; v++) {
    darkPixelCount += grayscaleStats.histogram[v] ?? 0;
  }

  let brightPixelCount = 0;
  for (let v = BRIGHT_PIXEL_THRESHOLD + 1; v <= 255; v++) {
    brightPixelCount += grayscaleStats.histogram[v] ?? 0;
  }

  return {
    mean: grayscaleStats.mean,
    min: grayscaleStats.min,
    max: grayscaleStats.max,
    darkPixelThreshold: DARK_PIXEL_THRESHOLD,
    brightPixelThreshold: BRIGHT_PIXEL_THRESHOLD,
    darkPixelCount,
    darkPixelPercentage: totalPixels > 0 ? (darkPixelCount / totalPixels) * 100 : null,
    brightPixelCount,
    brightPixelPercentage: totalPixels > 0 ? (brightPixelCount / totalPixels) * 100 : null,
    bands,
  };
}

export function computeContrastAnalysis(grayscaleStats: ChannelStats, totalPixels: number): ContrastAnalysis {
  const { mean, stdDev, min, max, histogram } = grayscaleStats;

  if (totalPixels <= 0 || mean === null || stdDev === null || min === null || max === null) {
    return {
      stdDev: null,
      intensityRange: null,
      michelsonContrast: null,
      p5: null,
      p95: null,
      interPercentileRange: null,
      deviationBands: [],
    };
  }

  const intensityRange = max - min;
  const sumMinMax = max + min;
  const michelsonContrast = sumMinMax > 0 ? (max - min) / sumMinMax : 0;

  const p5 = computePercentileFromHistogram(histogram, totalPixels, 5);
  const p95 = computePercentileFromHistogram(histogram, totalPixels, 95);
  const interPercentileRange = p5 !== null && p95 !== null ? p95 - p5 : null;

  // Absolute deviation from mean intensity in 16-level-wide bands (up to 160+)
  const devDefs: Array<{ label: string; range: string; min: number; max: number }> = [
    { label: 'Very Low', range: '0–15', min: 0, max: 15 },
    { label: 'Low', range: '16–31', min: 16, max: 31 },
    { label: 'Moderate-Low', range: '32–47', min: 32, max: 47 },
    { label: 'Moderate', range: '48–63', min: 48, max: 63 },
    { label: 'Moderate-High', range: '64–79', min: 64, max: 79 },
    { label: 'High', range: '80–95', min: 80, max: 95 },
    { label: 'Very High', range: '96–127', min: 96, max: 127 },
    { label: 'Extreme', range: '128+', min: 128, max: 255 },
  ];

  const counts = new Array<number>(devDefs.length).fill(0);
  for (let v = 0; v < 256; v++) {
    const c = histogram[v];
    if (c === 0) continue;
    const absDev = Math.abs(v - mean);
    let placed = false;
    for (let b = 0; b < devDefs.length; b++) {
      if (absDev <= devDefs[b].max + 0.9999 && absDev >= devDefs[b].min) {
        counts[b] += c;
        placed = true;
        break;
      }
    }
    if (!placed) {
      counts[devDefs.length - 1] += c;
    }
  }

  const deviationBands: ContrastDeviationBand[] = devDefs.map((def, idx) => ({
    label: def.label,
    range: `|I - μ| ${def.range}`,
    count: counts[idx],
    percentage: (counts[idx] / totalPixels) * 100,
  }));

  return {
    stdDev,
    intensityRange,
    michelsonContrast,
    p5,
    p95,
    interPercentileRange,
    deviationBands,
  };
}

/**
 * Discrete 4-neighbour 2D Laplacian operator:
 *   [ 0,  1,  0 ]
 *   [ 1, -4,  1 ]
 *   [ 0,  1,  0 ]
 * Returns variance of Laplacian (focus/sharpness estimate) and mean absolute response.
 */
export function computeLaplacianSharpness(
  grayscale: Uint8Array,
  width: number,
  height: number
): SharpnessAnalysis {
  const disclaimer =
    'Relative image-quality indicator derived from the variance of a 2D discrete Laplacian filter. Higher values generally indicate sharper edges or stronger texture noise; this is not a clinical image-quality or diagnostic assessment.';

  if (width < 3 || height < 3 || grayscale.length < width * height) {
    return {
      laplacianVariance: null,
      meanAbsoluteLaplacian: null,
      evaluatedPixelCount: 0,
      disclaimer,
    };
  }

  const evaluatedPixelCount = (width - 2) * (height - 2);
  let sum = 0;
  let sumSq = 0;
  let sumAbs = 0;

  for (let y = 1; y < height - 1; y++) {
    const rowOffset = y * width;
    for (let x = 1; x < width - 1; x++) {
      const idx = rowOffset + x;
      const lap =
        grayscale[idx - width] +
        grayscale[idx + width] +
        grayscale[idx - 1] +
        grayscale[idx + 1] -
        4 * grayscale[idx];
      sum += lap;
      sumSq += lap * lap;
      sumAbs += Math.abs(lap);
    }
  }

  const mean = sum / evaluatedPixelCount;
  const variance = Math.max(0, sumSq / evaluatedPixelCount - mean * mean);
  const meanAbsoluteLaplacian = sumAbs / evaluatedPixelCount;

  return {
    laplacianVariance: variance,
    meanAbsoluteLaplacian,
    evaluatedPixelCount,
    disclaimer,
  };
}

/**
 * Divides the image into a 3×3 grid covering every pixel exactly once
 * and calculates mean brightness, brightness std dev, and mean RGB per cell.
 */
export function computeRegionalAnalysis(
  red: Uint8Array,
  green: Uint8Array,
  blue: Uint8Array,
  grayscale: Uint8Array,
  width: number,
  height: number
): RegionStats[] {
  const results: RegionStats[] = [];

  if (width <= 0 || height <= 0 || grayscale.length < width * height) {
    return results;
  }

  for (let r = 0; r < 3; r++) {
    const yStart = Math.floor((r * height) / 3);
    const yEnd = Math.floor(((r + 1) * height) / 3);

    for (let c = 0; c < 3; c++) {
      const xStart = Math.floor((c * width) / 3);
      const xEnd = Math.floor(((c + 1) * width) / 3);

      let sumG = 0;
      let sumGSq = 0;
      let sumR = 0;
      let sumGr = 0;
      let sumB = 0;
      let count = 0;

      for (let y = yStart; y < yEnd; y++) {
        const rowOffset = y * width;
        for (let x = xStart; x < xEnd; x++) {
          const idx = rowOffset + x;
          const gv = grayscale[idx];
          sumG += gv;
          sumGSq += gv * gv;
          sumR += red[idx];
          sumGr += green[idx];
          sumB += blue[idx];
          count += 1;
        }
      }

      const meta = REGION_LABELS[r * 3 + c];
      const meanBrightness = count > 0 ? sumG / count : 0;
      const variance = count > 0 ? Math.max(0, sumGSq / count - meanBrightness * meanBrightness) : 0;

      results.push({
        row: r,
        col: c,
        label: meta.label,
        shortLabel: meta.shortLabel,
        meanBrightness,
        stdDevBrightness: Math.sqrt(variance),
        meanRed: count > 0 ? sumR / count : 0,
        meanGreen: count > 0 ? sumGr / count : 0,
        meanBlue: count > 0 ? sumB / count : 0,
        pixelCount: count,
      });
    }
  }

  return results;
}
