import { ANALYSIS_MAX_DIMENSION } from '../styles/tokens';
import type {
  AnalysisResult,
  PipelineStageState,
  UploadedImageMeta,
  ValidationReport,
  VisualisationKey,
  VisualisationOutput,
} from '../types/analysis';
import { detectColourFormatFromMime } from './formatters';
import { checkBrowserCanvasSupport, validateImageDimensions } from './imageValidation';
import {
  computeBrightnessAnalysis,
  computeColourAnalysis,
  computeContrastAnalysis,
  computeLaplacianSharpness,
  computePercentileFromHistogram,
  computeRegionalAnalysis,
  extractRgbAndGrayscale,
} from './measurements';

export const INITIAL_PIPELINE_STAGES: PipelineStageState[] = [
  {
    stage: 1,
    name: 'Image Validation',
    description: 'Verify file integrity, dimensions, and pixel suitability',
    status: 'pending',
  },
  {
    stage: 2,
    name: 'Image Normalisation',
    description: 'Resize preserving aspect ratio and extract RGB pixel arrays',
    status: 'pending',
  },
  {
    stage: 3,
    name: 'Colour Analysis',
    description: 'Compute mean intensities and 256-bin R, G, B, and grayscale histograms',
    status: 'pending',
  },
  {
    stage: 4,
    name: 'Brightness Analysis',
    description: 'Evaluate luminance distribution, min/max, and dark/bright pixel ratios',
    status: 'pending',
  },
  {
    stage: 5,
    name: 'Contrast Analysis',
    description: 'Calculate RMS standard deviation, intensity range, and percentile spread',
    status: 'pending',
  },
  {
    stage: 6,
    name: 'Sharpness Analysis',
    description: 'Apply 2D discrete Laplacian filter for relative focus estimation',
    status: 'pending',
  },
  {
    stage: 7,
    name: 'Exploratory Vessel & Edge Processing',
    description: 'Generate enhanced, green-channel, vessel-enhancement, and Sobel edge views',
    status: 'pending',
  },
  {
    stage: 8,
    name: 'Final Measurements & Regional Grid',
    description: 'Compute 3×3 spatial brightness matrix and assemble result object',
    status: 'pending',
  },
];

function yieldToBrowserFrame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });
}

function createCanvas(width: number, height: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Failed to obtain 2D canvas rendering context.');
  }
  return { canvas, ctx };
}

function renderMonochromeToDataUrl(
  channel: Uint8Array,
  width: number,
  height: number,
  tint?: 'neutral' | 'green'
): string {
  const { canvas, ctx } = createCanvas(width, height);
  const imgData = ctx.createImageData(width, height);
  const out = imgData.data;

  for (let p = 0, i = 0; p < channel.length; p++, i += 4) {
    const v = channel[p];
    if (tint === 'green') {
      // Slightly natural monochrome-green display? Pure luminance green-channel is standard in ophthalmology
      out[i] = v;
      out[i + 1] = v;
      out[i + 2] = v;
    } else {
      out[i] = v;
      out[i + 1] = v;
      out[i + 2] = v;
    }
    out[i + 3] = 255;
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}

function buildContrastEnhancedDataUrl(
  red: Uint8Array,
  green: Uint8Array,
  blue: Uint8Array,
  rHist: number[],
  gHist: number[],
  bHist: number[],
  width: number,
  height: number
): string {
  const total = width * height;
  const rLow = computePercentileFromHistogram(rHist, total, 2) ?? 0;
  const rHigh = computePercentileFromHistogram(rHist, total, 98) ?? 255;
  const gLow = computePercentileFromHistogram(gHist, total, 2) ?? 0;
  const gHigh = computePercentileFromHistogram(gHist, total, 98) ?? 255;
  const bLow = computePercentileFromHistogram(bHist, total, 2) ?? 0;
  const bHigh = computePercentileFromHistogram(bHist, total, 98) ?? 255;

  const stretch = (val: number, low: number, high: number): number => {
    if (high <= low) return val;
    const norm = ((val - low) / (high - low)) * 255;
    return norm < 0 ? 0 : norm > 255 ? 255 : Math.round(norm);
  };

  const { canvas, ctx } = createCanvas(width, height);
  const imgData = ctx.createImageData(width, height);
  const out = imgData.data;

  for (let p = 0, i = 0; p < total; p++, i += 4) {
    out[i] = stretch(red[p], rLow, rHigh);
    out[i + 1] = stretch(green[p], gLow, gHigh);
    out[i + 2] = stretch(blue[p], bLow, bHigh);
    out[i + 3] = 255;
  }

  ctx.putImageData(imgData, 0, 0);
  return canvas.toDataURL('image/png');
}

/**
 * Fast 3×3 Gaussian smoothing: [1 2 1; 2 4 2; 1 2 1] / 16
 */
function gaussianBlur3x3(src: Uint8Array, width: number, height: number): Uint8Array {
  const dst = new Uint8Array(src.length);
  if (width < 3 || height < 3) {
    dst.set(src);
    return dst;
  }
  for (let y = 0; y < height; y++) {
    const ym1 = y > 0 ? y - 1 : 0;
    const yp1 = y < height - 1 ? y + 1 : height - 1;
    for (let x = 0; x < width; x++) {
      const xm1 = x > 0 ? x - 1 : 0;
      const xp1 = x < width - 1 ? x + 1 : width - 1;
      const sum =
        src[ym1 * width + xm1] +
        2 * src[ym1 * width + x] +
        src[ym1 * width + xp1] +
        2 * src[y * width + xm1] +
        4 * src[y * width + x] +
        2 * src[y * width + xp1] +
        src[yp1 * width + xm1] +
        2 * src[yp1 * width + x] +
        src[yp1 * width + xp1];
      dst[y * width + x] = (sum + 8) >> 4;
    }
  }
  return dst;
}

/**
 * Fast O(1)-per-pixel box filter using a Float64 integral image (summed-area table)
 * for local background estimation in exploratory vessel enhancement.
 */
function boxFilterIntegral(
  src: Uint8Array,
  width: number,
  height: number,
  radius: number
): Float32Array {
  const stride = width + 1;
  const sat = new Float64Array(stride * (height + 1));

  for (let y = 1; y <= height; y++) {
    let rowSum = 0;
    const srcRow = (y - 1) * width;
    const satRow = y * stride;
    const prevRow = (y - 1) * stride;
    for (let x = 1; x <= width; x++) {
      rowSum += src[srcRow + (x - 1)];
      sat[satRow + x] = sat[prevRow + x] + rowSum;
    }
  }

  const out = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height - 1, y + radius);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width - 1, x + radius);
      const area = (x1 - x0 + 1) * (y1 - y0 + 1);
      const sum =
        sat[(y1 + 1) * stride + (x1 + 1)] -
        sat[y0 * stride + (x1 + 1)] -
        sat[(y1 + 1) * stride + x0] +
        sat[y0 * stride + x0];
      out[y * width + x] = sum / area;
    }
  }
  return out;
}

/**
 * Exploratory vessel-enhancement pipeline:
 * 1. Green channel smoothing (reduces high-frequency sensor noise)
 * 2. Local background estimation via integral-image box filter
 * 3. Dark-structure residual: max(0, localMean - smoothedGreen)
 *    (Retinal blood vessels absorb green light and appear darker than surrounding tissue)
 * 4. Adaptive threshold using mean + k*stdDev of positive residuals inside active field
 * 5. 3×3 morphological opening-style isolated speckle cleanup
 * 6. Render soft enhanced vessel map blended with binary mask for clear inspection
 */
function buildExploratoryVesselEnhancement(
  green: Uint8Array,
  grayscale: Uint8Array,
  width: number,
  height: number
): { dataUrl: string; coveragePct: number | null } {
  const total = width * height;
  if (total === 0) {
    return { dataUrl: '', coveragePct: null };
  }

  const smoothed = gaussianBlur3x3(green, width, height);
  const radius = Math.max(6, Math.min(18, Math.round(Math.min(width, height) * 0.025)));
  const localBg = boxFilterIntegral(smoothed, width, height, radius);

  // Exclude near-black circular camera border mask (grayscale <= 12) when computing threshold stats
  const residual = new Float32Array(total);
  let activeCount = 0;
  let posSum = 0;
  let posSumSq = 0;
  let maxRes = 0;

  for (let i = 0; i < total; i++) {
    if (grayscale[i] <= 12) {
      residual[i] = 0;
      continue;
    }
    activeCount += 1;
    const diff = localBg[i] - smoothed[i];
    const r = diff > 0 ? diff : 0;
    residual[i] = r;
    posSum += r;
    posSumSq += r * r;
    if (r > maxRes) maxRes = r;
  }

  const denom = activeCount > 0 ? activeCount : total;
  const meanR = posSum / denom;
  const stdR = Math.sqrt(Math.max(0, posSumSq / denom - meanR * meanR));
  const threshold = Math.max(4, meanR + 1.15 * stdR);

  // Raw binary candidate mask
  const mask = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    mask[i] = residual[i] >= threshold ? 1 : 0;
  }

  // Morphological cleanup: remove isolated pixels (< 2 active 8-neighbours)
  const cleaned = new Uint8Array(total);
  let vesselPixels = 0;
  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const idx = row + x;
      if (mask[idx] === 0) continue;
      const neighbours =
        mask[idx - width - 1] +
        mask[idx - width] +
        mask[idx - width + 1] +
        mask[idx - 1] +
        mask[idx + 1] +
        mask[idx + width - 1] +
        mask[idx + width] +
        mask[idx + width + 1];
      if (neighbours >= 2) {
        cleaned[idx] = 1;
        vesselPixels += 1;
      }
    }
  }

  // Render crisp high-contrast exploratory vessel-enhancement map
  const { canvas, ctx } = createCanvas(width, height);
  const imgData = ctx.createImageData(width, height);
  const out = imgData.data;
  const scale = maxRes > 0 ? 255 / Math.max(maxRes * 0.75, threshold * 2.2) : 1;

  for (let p = 0, i = 0; p < total; p++, i += 4) {
    if (cleaned[p] === 1) {
      const intensity = Math.min(255, Math.round(140 + (residual[p] - threshold) * scale * 0.7));
      // Subtle clinical emerald-white highlight on dark background for unambiguous readability
      out[i] = Math.round(intensity * 0.72);
      out[i + 1] = intensity;
      out[i + 2] = Math.round(intensity * 0.85);
    } else {
      // Faint underlying residual context
      const bg = Math.min(48, Math.round(residual[p] * scale * 0.16));
      out[i] = bg;
      out[i + 1] = bg;
      out[i + 2] = bg;
    }
    out[i + 3] = 255;
  }

  ctx.putImageData(imgData, 0, 0);
  const coveragePct = activeCount > 0 ? (vesselPixels / activeCount) * 100 : null;
  return { dataUrl: canvas.toDataURL('image/png'), coveragePct };
}

/**
 * 3×3 Sobel gradient magnitude edge detection on smoothed green channel
 */
function buildSobelEdgeDetection(
  green: Uint8Array,
  width: number,
  height: number
): { dataUrl: string; meanMagnitude: number | null } {
  const total = width * height;
  if (width < 3 || height < 3 || total === 0) {
    return { dataUrl: renderMonochromeToDataUrl(green, width, height), meanMagnitude: null };
  }

  const smoothed = gaussianBlur3x3(green, width, height);
  const edges = new Uint8Array(total);
  let sumMag = 0;
  const evalCount = (width - 2) * (height - 2);

  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const tl = smoothed[row - width + x - 1];
      const tc = smoothed[row - width + x];
      const tr = smoothed[row - width + x + 1];
      const ml = smoothed[row + x - 1];
      const mr = smoothed[row + x + 1];
      const bl = smoothed[row + width + x - 1];
      const bc = smoothed[row + width + x];
      const br = smoothed[row + width + x + 1];

      const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const mag = Math.sqrt(gx * gx + gy * gy);
      sumMag += mag;
      edges[row + x] = mag > 255 ? 255 : Math.round(mag);
    }
  }

  return {
    dataUrl: renderMonochromeToDataUrl(edges, width, height),
    meanMagnitude: evalCount > 0 ? sumMag / evalCount : null,
  };
}

export async function runRetinalProcessingPipeline(
  meta: UploadedImageMeta,
  imageElement: HTMLImageElement,
  onStageUpdate: (stages: PipelineStageState[]) => void
): Promise<AnalysisResult> {
  const startTime = performance.now();
  const stages: PipelineStageState[] = INITIAL_PIPELINE_STAGES.map((s) => ({ ...s }));

  const setStage = (
    index: number,
    status: PipelineStageState['status'],
    detail?: string
  ) => {
    stages[index] = { ...stages[index], status, detail };
    onStageUpdate(stages.map((s) => ({ ...s })));
  };

  // STAGE 1 — IMAGE VALIDATION
  setStage(0, 'running', 'Checking canvas support and image dimensions…');
  await yieldToBrowserFrame();

  const canvasCheck = checkBrowserCanvasSupport();
  if (!canvasCheck.valid) {
    setStage(0, 'error', canvasCheck.error);
    throw new Error(canvasCheck.error);
  }

  const dimCheck = validateImageDimensions(meta.naturalWidth, meta.naturalHeight);
  if (!dimCheck.valid) {
    setStage(0, 'error', dimCheck.error);
    throw new Error(dimCheck.error);
  }

  const warnings: string[] = [];
  const notes: string[] = [];

  if (meta.naturalWidth < 128 || meta.naturalHeight < 128) {
    warnings.push(
      `Low source resolution (${meta.naturalWidth} × ${meta.naturalHeight} px). Fine structural details and sharpness estimates may be limited.`
    );
  }

  // STAGE 2 — IMAGE NORMALISATION
  setStage(0, 'completed', `${meta.naturalWidth} × ${meta.naturalHeight} px verified`);
  setStage(1, 'running', 'Normalising resolution and extracting RGBA pixel buffer…');
  await yieldToBrowserFrame();

  const maxDim = Math.max(meta.naturalWidth, meta.naturalHeight);
  const scale = maxDim > ANALYSIS_MAX_DIMENSION ? ANALYSIS_MAX_DIMENSION / maxDim : 1;
  const analysisWidth = Math.max(1, Math.round(meta.naturalWidth * scale));
  const analysisHeight = Math.max(1, Math.round(meta.naturalHeight * scale));
  const wasResized = analysisWidth !== meta.naturalWidth || analysisHeight !== meta.naturalHeight;

  if (wasResized) {
    notes.push(
      `Image was resized from ${meta.naturalWidth} × ${meta.naturalHeight} px to ${analysisWidth} × ${analysisHeight} px (aspect ratio preserved) for consistent analysis and canvas memory safety.`
    );
  } else {
    notes.push(
      `Image analysed at its native resolution (${analysisWidth} × ${analysisHeight} px).`
    );
  }

  let rgba: Uint8ClampedArray;
  let originalDataUrl: string;
  try {
    const { canvas, ctx } = createCanvas(analysisWidth, analysisHeight);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(imageElement, 0, 0, analysisWidth, analysisHeight);
    const imageData = ctx.getImageData(0, 0, analysisWidth, analysisHeight);
    rgba = imageData.data;
    originalDataUrl = canvas.toDataURL('image/png');
  } catch (err) {
    const message =
      err instanceof Error
        ? `Canvas pixel extraction failed: ${err.message}`
        : 'Canvas pixel extraction failed due to browser memory or security constraints.';
    setStage(1, 'error', message);
    throw new Error(message);
  }

  const totalPixels = analysisWidth * analysisHeight;
  const { red, green, blue, grayscale, hasTransparency, nonZeroPixelCount } =
    extractRgbAndGrayscale(rgba);

  const nonZeroPixelRatio = totalPixels > 0 ? nonZeroPixelCount / totalPixels : 0;
  if (nonZeroPixelCount === 0) {
    const msg = 'The uploaded image contains only completely empty or black (0, 0, 0) pixels and cannot be meaningfully analysed.';
    setStage(1, 'error', msg);
    throw new Error(msg);
  }

  if (nonZeroPixelRatio < 0.05) {
    warnings.push(
      `Only ${(nonZeroPixelRatio * 100).toFixed(1)}% of pixels are non-black. Quantitative statistics will be heavily dominated by dark background pixels.`
    );
  }

  const colourFormat = detectColourFormatFromMime(meta.mimeType, hasTransparency);

  const validation: ValidationReport = {
    isValid: true,
    isSuitable: warnings.length === 0,
    colourFormat,
    hasTransparency,
    nonZeroPixelRatio,
    warnings,
    notes,
  };

  setStage(
    1,
    'completed',
    `${analysisWidth} × ${analysisHeight} px (${totalPixels.toLocaleString('en-US')} pixels)`
  );

  // STAGE 3 — COLOUR ANALYSIS
  setStage(2, 'running', 'Computing R, G, B, and grayscale channel statistics…');
  await yieldToBrowserFrame();
  const colour = computeColourAnalysis(red, green, blue, grayscale);
  setStage(
    2,
    'completed',
    `Mean RGB (${colour.red.mean?.toFixed(1)}, ${colour.green.mean?.toFixed(1)}, ${colour.blue.mean?.toFixed(1)})`
  );

  // STAGE 4 — BRIGHTNESS ANALYSIS
  setStage(3, 'running', 'Calculating brightness distribution and dark/bright ratios…');
  await yieldToBrowserFrame();
  const brightness = computeBrightnessAnalysis(colour.grayscale, totalPixels);
  setStage(
    3,
    'completed',
    `Mean ${brightness.mean?.toFixed(2)} · Dark ${brightness.darkPixelPercentage?.toFixed(1)}% · Bright ${brightness.brightPixelPercentage?.toFixed(1)}%`
  );

  // STAGE 5 — CONTRAST ANALYSIS
  setStage(4, 'running', 'Evaluating RMS standard deviation and contrast spread…');
  await yieldToBrowserFrame();
  const contrast = computeContrastAnalysis(colour.grayscale, totalPixels);
  setStage(
    4,
    'completed',
    `Std Dev ${contrast.stdDev?.toFixed(2)} · Range ${contrast.intensityRange}`
  );

  // STAGE 6 — SHARPNESS ANALYSIS
  setStage(5, 'running', 'Applying 2D discrete Laplacian filter…');
  await yieldToBrowserFrame();
  const sharpness = computeLaplacianSharpness(grayscale, analysisWidth, analysisHeight);
  setStage(
    5,
    'completed',
    sharpness.laplacianVariance !== null
      ? `Laplacian variance ${sharpness.laplacianVariance.toFixed(2)}`
      : 'Unavailable (image < 3×3 px)'
  );

  // STAGE 7 — VESSEL-RELATED IMAGE ANALYSIS & VISUALISATIONS
  setStage(6, 'running', 'Rendering enhanced, green-channel, vessel, and Sobel edge outputs…');
  await yieldToBrowserFrame();

  const enhancedDataUrl = buildContrastEnhancedDataUrl(
    red,
    green,
    blue,
    colour.red.histogram,
    colour.green.histogram,
    colour.blue.histogram,
    analysisWidth,
    analysisHeight
  );
  const grayscaleDataUrl = renderMonochromeToDataUrl(grayscale, analysisWidth, analysisHeight);
  const greenChannelDataUrl = renderMonochromeToDataUrl(green, analysisWidth, analysisHeight, 'green');

  await yieldToBrowserFrame();
  const { dataUrl: vesselDataUrl, coveragePct: vesselCoverageEstimatePct } =
    buildExploratoryVesselEnhancement(green, grayscale, analysisWidth, analysisHeight);
  const { dataUrl: edgeDataUrl, meanMagnitude: meanEdgeMagnitude } = buildSobelEdgeDetection(
    green,
    analysisWidth,
    analysisHeight
  );

  const visualisations: Record<VisualisationKey, VisualisationOutput> = {
    original: {
      key: 'original',
      title: 'Original Image (Normalised)',
      shortTitle: 'Original',
      dataUrl: originalDataUrl,
      description: 'Uploaded retinal image normalised to the analysis canvas dimensions while preserving aspect ratio.',
      methodologyNote: wasResized
        ? `Bilinear canvas resampling from ${meta.naturalWidth}×${meta.naturalHeight} px to ${analysisWidth}×${analysisHeight} px.`
        : 'Native resolution pixel buffer without scaling.',
    },
    enhanced: {
      key: 'enhanced',
      title: 'Contrast-Enhanced Image',
      shortTitle: 'Enhanced',
      dataUrl: enhancedDataUrl,
      description: 'Linear percentile contrast stretching (2nd–98th percentile) applied independently to R, G, and B channels.',
      methodologyNote: 'Expands tonal range to improve visual inspection of dim or low-contrast regions without altering stored raw statistics.',
    },
    grayscale: {
      key: 'grayscale',
      title: 'Grayscale Luminance Image',
      shortTitle: 'Grayscale',
      dataUrl: grayscaleDataUrl,
      description: 'Single-channel luminance image computed using the standard ITU-R BT.601 formula (0.299R + 0.587G + 0.114B).',
      methodologyNote: 'Serves as the numerical basis for brightness, contrast, histogram, and Laplacian sharpness measurements.',
    },
    greenChannel: {
      key: 'greenChannel',
      title: 'Green-Channel Extraction',
      shortTitle: 'Green Channel',
      dataUrl: greenChannelDataUrl,
      description: 'Isolated 8-bit green colour channel displayed in monochrome luminance.',
      methodologyNote: 'In retinal fundus photography, blood vessels typically exhibit higher contrast in the green channel due to optical absorption characteristics.',
    },
    vesselEnhancement: {
      key: 'vesselEnhancement',
      title: 'Exploratory Vessel-Enhancement Visualisation',
      shortTitle: 'Vessel (Exploratory)',
      dataUrl: vesselDataUrl,
      description: 'Exploratory dark-structure enhancement derived from the smoothed green channel via local background subtraction, adaptive thresholding, and 3×3 speckle cleanup.',
      methodologyNote: 'Exploratory image-processing output only. Not a clinically validated retinal vessel segmentation and must not be used for diagnosis.',
      isExploratory: true,
    },
    edgeDetection: {
      key: 'edgeDetection',
      title: 'Sobel Edge-Detection Image',
      shortTitle: 'Edge Detection',
      dataUrl: edgeDataUrl,
      description: 'Gradient magnitude map highlighting sharp local intensity transitions across the smoothed green channel.',
      methodologyNote: 'Computed via 3×3 horizontal (Gx) and vertical (Gy) Sobel convolution kernels: √(Gx² + Gy²).',
    },
  };

  setStage(6, 'completed', '6 visualisations generated');

  // STAGE 8 — FINAL MEASUREMENTS & 3×3 REGIONAL ANALYSIS
  setStage(7, 'running', 'Computing 3×3 regional brightness grid and compiling results…');
  await yieldToBrowserFrame();

  const regions = computeRegionalAnalysis(
    red,
    green,
    blue,
    grayscale,
    analysisWidth,
    analysisHeight
  );

  const processingDurationMs = Math.max(1, Math.round(performance.now() - startTime));
  setStage(7, 'completed', `Completed in ${processingDurationMs} ms`);

  return {
    id: `ret-${Date.now()}`,
    analysedAt: new Date().toISOString(),
    processingDurationMs,
    imageInfo: {
      filename: meta.filename,
      fileSizeBytes: meta.fileSizeBytes,
      mimeType: meta.mimeType,
      originalWidth: meta.naturalWidth,
      originalHeight: meta.naturalHeight,
      analysisWidth,
      analysisHeight,
      totalAnalysisPixels: totalPixels,
      aspectRatio: meta.aspectRatio,
      aspectRatioLabel: meta.aspectRatioLabel,
      colourFormat,
      wasResized,
    },
    validation,
    colour,
    brightness,
    contrast,
    sharpness,
    regions,
    visualisations,
    vesselCoverageEstimatePct,
    meanEdgeMagnitude,
  };
}
