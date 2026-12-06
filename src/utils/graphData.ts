import type { AnalysisResult } from '../types/analysis';

export interface RgbDistributionPoint {
  binLabel: string;
  intensityStart: number;
  intensityEnd: number;
  red: number;
  green: number;
  blue: number;
  redPct: number;
  greenPct: number;
  bluePct: number;
}

export interface GrayscaleHistogramPoint {
  intensity: number;
  label: string;
  count: number;
  percentage: number;
}

export interface BrightnessBarPoint {
  band: string;
  range: string;
  count: number;
  percentage: number;
}

export interface ContrastDistributionPoint {
  label: string;
  range: string;
  count: number;
  percentage: number;
}

export interface IntensityComparisonPoint {
  channel: string;
  mean: number;
  stdDev: number;
  min: number;
  max: number;
  color: string;
}

export interface QualityMetricIndicator {
  key: 'brightness' | 'contrast' | 'sharpness';
  name: string;
  value: number | null;
  unit: string;
  scaleLabel: string;
  scaleMax: number;
  fillPercent: number;
  note: string;
}

export function buildRgbDistributionData(
  result: AnalysisResult,
  binSize: 1 | 4 | 8 = 8
): RgbDistributionPoint[] {
  const total = result.imageInfo.totalAnalysisPixels || 1;
  const rHist = result.colour.red.histogram;
  const gHist = result.colour.green.histogram;
  const bHist = result.colour.blue.histogram;
  const points: RgbDistributionPoint[] = [];

  for (let start = 0; start < 256; start += binSize) {
    const end = Math.min(255, start + binSize - 1);
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    for (let i = start; i <= end; i++) {
      rSum += rHist[i] ?? 0;
      gSum += gHist[i] ?? 0;
      bSum += bHist[i] ?? 0;
    }
    points.push({
      binLabel: binSize === 1 ? `${start}` : `${start}–${end}`,
      intensityStart: start,
      intensityEnd: end,
      red: rSum,
      green: gSum,
      blue: bSum,
      redPct: Number(((rSum / total) * 100).toFixed(3)),
      greenPct: Number(((gSum / total) * 100).toFixed(3)),
      bluePct: Number(((bSum / total) * 100).toFixed(3)),
    });
  }

  return points;
}

export function buildGrayscaleHistogramData(
  result: AnalysisResult,
  binSize: 1 | 4 = 1
): GrayscaleHistogramPoint[] {
  const total = result.imageInfo.totalAnalysisPixels || 1;
  const hist = result.colour.grayscale.histogram;
  const points: GrayscaleHistogramPoint[] = [];

  for (let start = 0; start < 256; start += binSize) {
    const end = Math.min(255, start + binSize - 1);
    let count = 0;
    for (let i = start; i <= end; i++) {
      count += hist[i] ?? 0;
    }
    points.push({
      intensity: start,
      label: binSize === 1 ? `${start}` : `${start}–${end}`,
      count,
      percentage: Number(((count / total) * 100).toFixed(3)),
    });
  }

  return points;
}

export function buildBrightnessDistributionData(result: AnalysisResult): BrightnessBarPoint[] {
  return result.brightness.bands.map((b) => ({
    band: b.label,
    range: b.range,
    count: b.count,
    percentage: Number(b.percentage.toFixed(2)),
  }));
}

export function buildContrastDistributionData(result: AnalysisResult): ContrastDistributionPoint[] {
  return result.contrast.deviationBands.map((b) => ({
    label: b.label,
    range: b.range,
    count: b.count,
    percentage: Number(b.percentage.toFixed(2)),
  }));
}

export function buildIntensityComparisonData(result: AnalysisResult): IntensityComparisonPoint[] {
  const { red, green, blue, grayscale } = result.colour;
  return [
    {
      channel: 'Red',
      mean: Number((red.mean ?? 0).toFixed(2)),
      stdDev: Number((red.stdDev ?? 0).toFixed(2)),
      min: red.min ?? 0,
      max: red.max ?? 0,
      color: '#DC2626',
    },
    {
      channel: 'Green',
      mean: Number((green.mean ?? 0).toFixed(2)),
      stdDev: Number((green.stdDev ?? 0).toFixed(2)),
      min: green.min ?? 0,
      max: green.max ?? 0,
      color: '#059669',
    },
    {
      channel: 'Blue',
      mean: Number((blue.mean ?? 0).toFixed(2)),
      stdDev: Number((blue.stdDev ?? 0).toFixed(2)),
      min: blue.min ?? 0,
      max: blue.max ?? 0,
      color: '#2563EB',
    },
    {
      channel: 'Grayscale',
      mean: Number((grayscale.mean ?? 0).toFixed(2)),
      stdDev: Number((grayscale.stdDev ?? 0).toFixed(2)),
      min: grayscale.min ?? 0,
      max: grayscale.max ?? 0,
      color: '#33413B',
    },
  ];
}

/**
 * Keeps Brightness, Contrast, and Sharpness on their own honest, domain-appropriate scales
 * rather than plotting disparate units against a single misleading Y-axis.
 */
export function buildQualityMetricIndicators(result: AnalysisResult): QualityMetricIndicator[] {
  const brightnessVal = result.brightness.mean;
  const contrastVal = result.contrast.stdDev;
  const sharpnessVal = result.sharpness.laplacianVariance;

  // Dynamic reference ceiling for unbounded Laplacian variance (never hides actual value)
  const sharpnessRefMax =
    sharpnessVal === null
      ? 100
      : sharpnessVal <= 50
      ? 50
      : sharpnessVal <= 200
      ? 200
      : sharpnessVal <= 500
      ? 500
      : sharpnessVal <= 1500
      ? 1500
      : Math.ceil(sharpnessVal * 1.15);

  return [
    {
      key: 'brightness',
      name: 'Mean Brightness',
      value: brightnessVal,
      unit: 'intensity (0–255)',
      scaleLabel: '0 to 255 (8-bit luminance)',
      scaleMax: 255,
      fillPercent: brightnessVal !== null ? Math.min(100, Math.max(0, (brightnessVal / 255) * 100)) : 0,
      note: 'Average ITU-R BT.601 grayscale intensity across all analysed pixels.',
    },
    {
      key: 'contrast',
      name: 'Global Contrast (Std Dev)',
      value: contrastVal,
      unit: 'intensity SD',
      scaleLabel: '0 to 127.5 (theoretical 8-bit max)',
      scaleMax: 127.5,
      fillPercent: contrastVal !== null ? Math.min(100, Math.max(0, (contrastVal / 127.5) * 100)) : 0,
      note: 'Root-mean-square dispersion of grayscale intensities around the mean.',
    },
    {
      key: 'sharpness',
      name: 'Sharpness (Laplacian Var.)',
      value: sharpnessVal,
      unit: 'rel. units²',
      scaleLabel: `0 to ${sharpnessRefMax.toLocaleString('en-US')} (unbounded relative scale)`,
      scaleMax: sharpnessRefMax,
      fillPercent:
        sharpnessVal !== null && sharpnessRefMax > 0
          ? Math.min(100, Math.max(0, (sharpnessVal / sharpnessRefMax) * 100))
          : 0,
      note: 'Variance of 4-neighbour 2D discrete Laplacian response. Relative indicator only.',
    },
  ];
}
