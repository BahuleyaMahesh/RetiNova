export type NavSection = 'upload' | 'analysis' | 'graphs' | 'report';

export type VisualisationKey =
  | 'original'
  | 'enhanced'
  | 'grayscale'
  | 'greenChannel'
  | 'vesselEnhancement'
  | 'edgeDetection';

export interface UploadedImageMeta {
  file: File;
  objectUrl: string;
  filename: string;
  fileSizeBytes: number;
  mimeType: string;
  naturalWidth: number;
  naturalHeight: number;
  aspectRatio: number;
  aspectRatioLabel: string;
  loadedAt: string;
}

export interface PipelineStageState {
  stage: number;
  name: string;
  description: string;
  status: 'pending' | 'running' | 'completed' | 'error';
  detail?: string;
}

export interface ChannelStats {
  mean: number | null;
  stdDev: number | null;
  min: number | null;
  max: number | null;
  median: number | null;
  histogram: number[]; // length 256
}

export interface BrightnessBand {
  label: string;
  range: string;
  min: number;
  max: number;
  count: number;
  percentage: number;
}

export interface ContrastDeviationBand {
  label: string;
  range: string;
  count: number;
  percentage: number;
}

export interface RegionStats {
  row: number;
  col: number;
  label: string;
  shortLabel: string;
  meanBrightness: number;
  stdDevBrightness: number;
  meanRed: number;
  meanGreen: number;
  meanBlue: number;
  pixelCount: number;
}

export interface ValidationReport {
  isValid: boolean;
  isSuitable: boolean;
  colourFormat: string;
  hasTransparency: boolean;
  nonZeroPixelRatio: number;
  warnings: string[];
  notes: string[];
}

export interface VisualisationOutput {
  key: VisualisationKey;
  title: string;
  shortTitle: string;
  dataUrl: string;
  description: string;
  methodologyNote: string;
  isExploratory?: boolean;
}

export interface ColourAnalysis {
  red: ChannelStats;
  green: ChannelStats;
  blue: ChannelStats;
  grayscale: ChannelStats;
}

export interface BrightnessAnalysis {
  mean: number | null;
  min: number | null;
  max: number | null;
  darkPixelThreshold: number;
  brightPixelThreshold: number;
  darkPixelCount: number;
  darkPixelPercentage: number | null;
  brightPixelCount: number;
  brightPixelPercentage: number | null;
  bands: BrightnessBand[];
}

export interface ContrastAnalysis {
  stdDev: number | null;
  intensityRange: number | null;
  michelsonContrast: number | null;
  p5: number | null;
  p95: number | null;
  interPercentileRange: number | null;
  deviationBands: ContrastDeviationBand[];
}

export interface SharpnessAnalysis {
  laplacianVariance: number | null;
  meanAbsoluteLaplacian: number | null;
  evaluatedPixelCount: number;
  disclaimer: string;
}

export interface AnalysisResult {
  id: string;
  analysedAt: string;
  processingDurationMs: number;
  imageInfo: {
    filename: string;
    fileSizeBytes: number;
    mimeType: string;
    originalWidth: number;
    originalHeight: number;
    analysisWidth: number;
    analysisHeight: number;
    totalAnalysisPixels: number;
    aspectRatio: number;
    aspectRatioLabel: string;
    colourFormat: string;
    wasResized: boolean;
  };
  validation: ValidationReport;
  colour: ColourAnalysis;
  brightness: BrightnessAnalysis;
  contrast: ContrastAnalysis;
  sharpness: SharpnessAnalysis;
  regions: RegionStats[]; // 9 items (3x3 row-major)
  visualisations: Record<VisualisationKey, VisualisationOutput>;
  vesselCoverageEstimatePct: number | null;
  meanEdgeMagnitude: number | null;
}
