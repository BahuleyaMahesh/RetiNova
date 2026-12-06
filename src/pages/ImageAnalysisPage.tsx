import { AlertTriangle, BarChart3, FileText, Info, RotateCcw } from 'lucide-react';
import { EmptyState } from '../components/EmptyState';
import { MetricCard } from '../components/MetricCard';
import { VisualisationViewer } from '../components/VisualisationViewer';
import type { AnalysisResult } from '../types/analysis';
import {
  formatFileSize,
  formatInteger,
  formatNumber,
  formatPercentage,
  formatTimestamp,
} from '../utils/formatters';

interface ImageAnalysisPageProps {
  hasUploadedImage: boolean;
  isProcessing: boolean;
  result: AnalysisResult | null;
  onGoToUpload: () => void;
  onGoToGraphs: () => void;
  onGoToReport: () => void;
  onStartAnalysis: () => Promise<void>;
  onResetAnalysis: () => void;
}

export function ImageAnalysisPage({
  hasUploadedImage,
  isProcessing,
  result,
  onGoToUpload,
  onGoToGraphs,
  onGoToReport,
  onStartAnalysis,
  onResetAnalysis,
}: ImageAnalysisPageProps) {
  if (!result) {
    return (
      <div className="space-y-6">
        <div className="border-b border-[#DFE5E2] pb-5">
          <h1 className="text-2xl font-bold tracking-tight text-[#1A2420]">Image Analysis</h1>
          <p className="mt-1 text-sm text-[#46544E]">
            Detailed image metadata, pixel-derived characteristics, and processing visualisations.
          </p>
        </div>
        <EmptyState
          title={hasUploadedImage ? 'Image loaded, not yet analysed' : 'No retinal image analysed'}
          description={
            hasUploadedImage
              ? 'Run the 8-stage local image-processing pipeline to compute actual RGB, brightness, contrast, sharpness, and exploratory vessel outputs.'
              : 'Upload a JPG, JPEG, or PNG retinal fundus image first to inspect quantitative measurements and processing outputs.'
          }
          hasUploadedImage={hasUploadedImage}
          isProcessing={isProcessing}
          onGoToUpload={onGoToUpload}
          onStartAnalysis={onStartAnalysis}
        />
      </div>
    );
  }

  const { imageInfo, validation, colour, brightness, contrast, sharpness } = result;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 border-b border-[#DFE5E2] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1A2420]">Image Analysis</h1>
          <p className="mt-1 text-xs text-[#66756E] sm:text-sm">
            <span className="font-mono text-[#1A2420]">{imageInfo.filename}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>Analysed {formatTimestamp(result.analysedAt)}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{result.processingDurationMs} ms</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onResetAnalysis}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8D2CD] bg-white px-3 py-2 text-xs font-medium text-[#46544E] transition-colors hover:bg-[#F4F6F5] whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </button>
          <button
            type="button"
            onClick={onGoToGraphs}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8D2CD] bg-white px-3.5 py-2 text-xs font-medium text-[#1A2420] transition-colors hover:bg-[#F4F6F5] whitespace-nowrap"
          >
            <BarChart3 className="h-3.5 w-3.5 text-[#059669]" aria-hidden="true" />
            View Graphs
          </button>
          <button
            type="button"
            onClick={onGoToReport}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-[#047857] whitespace-nowrap"
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Generate Report
          </button>
        </div>
      </div>

      {/* Validation Warnings if any */}
      {validation.warnings.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-xs text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-semibold">Validation Notes</p>
              <ul className="list-disc space-y-0.5 pl-4">
                {validation.warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Primary Visualisation Viewer */}
      <VisualisationViewer
        visualisations={result.visualisations}
        analysisWidth={imageInfo.analysisWidth}
        analysisHeight={imageInfo.analysisHeight}
      />

      {/* Image Information */}
      <section className="rounded-xl border border-[#DFE5E2] bg-white p-5 shadow-[0_1px_2px_rgba(15,46,34,0.03)] sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-[#1A2420]">Image Information</h2>
          <span className="text-xs text-[#66756E]">
            {validation.isSuitable ? 'Validation passed · Suitable for analysis' : 'Analysed with notices'}
          </span>
        </div>

        <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-4 border-t border-[#EEF2F0] pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs text-[#66756E]">Filename</dt>
            <dd className="mt-1 truncate font-mono text-xs font-medium text-[#1A2420]" title={imageInfo.filename}>
              {imageInfo.filename}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#66756E]">Width × Height (Original)</dt>
            <dd className="mt-1 font-mono text-xs font-medium text-[#1A2420] tabular-nums">
              {imageInfo.originalWidth} × {imageInfo.originalHeight} px
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#66756E]">Analysis Resolution</dt>
            <dd className="mt-1 font-mono text-xs font-medium text-[#1A2420] tabular-nums">
              {imageInfo.analysisWidth} × {imageInfo.analysisHeight} px{' '}
              <span className="font-sans text-[#66756E]">
                ({imageInfo.wasResized ? 'normalised' : 'native'})
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#66756E]">Aspect Ratio</dt>
            <dd className="mt-1 font-mono text-xs font-medium text-[#1A2420] tabular-nums">
              {imageInfo.aspectRatioLabel}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#66756E]">File Size</dt>
            <dd className="mt-1 font-mono text-xs font-medium text-[#1A2420] tabular-nums">
              {formatFileSize(imageInfo.fileSizeBytes)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#66756E]">Colour Format</dt>
            <dd className="mt-1 text-xs font-medium text-[#1A2420]">{imageInfo.colourFormat}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#66756E]">Analysed Pixels</dt>
            <dd className="mt-1 font-mono text-xs font-medium text-[#1A2420] tabular-nums">
              {formatInteger(imageInfo.totalAnalysisPixels)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#66756E]">Non-Black Pixel Share</dt>
            <dd className="mt-1 font-mono text-xs font-medium text-[#1A2420] tabular-nums">
              {formatPercentage(validation.nonZeroPixelRatio * 100, 2)}
            </dd>
          </div>
        </dl>
      </section>

      {/* Image Characteristics Grid */}
      <section className="space-y-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-[#1A2420]">Image Characteristics</h2>
          <p className="text-xs text-[#66756E]">
            All measurements computed directly from the normalised 8-bit pixel buffer
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MetricCard
            label="Mean Brightness"
            value={formatNumber(brightness.mean, 2)}
            unit="0–255 scale"
            isUnavailable={brightness.mean === null}
            subtext={`Min ${brightness.min ?? '–'} · Max ${brightness.max ?? '–'} · Median ${colour.grayscale.median ?? '–'}`}
            explanation="Average ITU-R BT.601 grayscale luminance (0.299R + 0.587G + 0.114B) across all analysed pixels."
          />
          <MetricCard
            label="Contrast Score (Std Dev)"
            value={formatNumber(contrast.stdDev, 2)}
            unit="0–127.5 SD"
            isUnavailable={contrast.stdDev === null}
            subtext={`Range ${contrast.intensityRange ?? '–'} · P5–P95: ${contrast.interPercentileRange ?? '–'}`}
            explanation="Root-mean-square standard deviation of grayscale intensities indicating global tonal dispersion."
          />
          <MetricCard
            label="Sharpness Estimate"
            value={formatNumber(sharpness.laplacianVariance, 2)}
            unit="rel. units²"
            isUnavailable={sharpness.laplacianVariance === null}
            subtext={`Mean |Δ| ${formatNumber(sharpness.meanAbsoluteLaplacian, 2)}`}
            explanation="Variance of the discrete 2D Laplacian response. Relative image-quality indicator only, not a clinical rating."
          />
          <MetricCard
            label="Dark Pixel Percentage"
            value={formatPercentage(brightness.darkPixelPercentage, 2)}
            unit="< 50 lum."
            isUnavailable={brightness.darkPixelPercentage === null}
            subtext={`${formatInteger(brightness.darkPixelCount)} pixels`}
            explanation="Share of pixels with grayscale luminance strictly below 50 (includes dark fundus camera border masks)."
          />
          <MetricCard
            label="Bright Pixel Percentage"
            value={formatPercentage(brightness.brightPixelPercentage, 2)}
            unit="> 205 lum."
            isUnavailable={brightness.brightPixelPercentage === null}
            subtext={`${formatInteger(brightness.brightPixelCount)} pixels`}
            explanation="Share of pixels with grayscale luminance strictly above 205 (e.g., bright optic-disc region or glare)."
          />
          <MetricCard
            label="Mean Red Channel"
            value={formatNumber(colour.red.mean, 2)}
            unit="0–255"
            accentColor="#B91C1C"
            isUnavailable={colour.red.mean === null}
            subtext={`SD ${formatNumber(colour.red.stdDev, 2)} · ${colour.red.min ?? '–'}–${colour.red.max ?? '–'}`}
            explanation="Average 8-bit red channel intensity. Retinal fundus photographs typically show higher red luminance."
          />
          <MetricCard
            label="Mean Green Channel"
            value={formatNumber(colour.green.mean, 2)}
            unit="0–255"
            accentColor="#047857"
            isUnavailable={colour.green.mean === null}
            subtext={`SD ${formatNumber(colour.green.stdDev, 2)} · ${colour.green.min ?? '–'}–${colour.green.max ?? '–'}`}
            explanation="Average 8-bit green channel intensity. Used as the basis for exploratory vessel and Sobel edge outputs."
          />
          <MetricCard
            label="Mean Blue Channel"
            value={formatNumber(colour.blue.mean, 2)}
            unit="0–255"
            accentColor="#1D4ED8"
            isUnavailable={colour.blue.mean === null}
            subtext={`SD ${formatNumber(colour.blue.stdDev, 2)} · ${colour.blue.min ?? '–'}–${colour.blue.max ?? '–'}`}
            explanation="Average 8-bit blue channel intensity. Typically darker and more susceptible to compression noise."
          />
        </div>

        {/* Supplementary derived descriptors */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <MetricCard
            label="Michelson Contrast"
            value={formatNumber(contrast.michelsonContrast, 3)}
            unit="0–1 ratio"
            isUnavailable={contrast.michelsonContrast === null}
            subtext="(Imax - Imin) / (Imax + Imin)"
            explanation="Dimensionless global contrast ratio between the brightest and darkest pixels in the normalised image."
          />
          <MetricCard
            label="Mean Sobel Edge Magnitude"
            value={formatNumber(result.meanEdgeMagnitude, 2)}
            unit="gradient mag."
            isUnavailable={result.meanEdgeMagnitude === null}
            subtext="3×3 Sobel on green channel"
            explanation="Average first-derivative gradient magnitude measuring overall strength of local intensity transitions."
          />
          <MetricCard
            label="Exploratory Vessel Pixel Share"
            value={formatPercentage(result.vesselCoverageEstimatePct, 2)}
            unit="% active field"
            isUnavailable={result.vesselCoverageEstimatePct === null}
            subtext="Exploratory threshold output"
            explanation="Percentage of non-border pixels retained after adaptive thresholding and speckle cleanup. Not clinically validated."
          />
        </div>
      </section>

      {/* Scientific Limitation Notice */}
      <div className="flex items-start gap-2.5 rounded-xl border border-[#DFE5E2] bg-white px-5 py-4 text-xs leading-relaxed text-[#46544E]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0F2E22]" aria-hidden="true" />
        <p>
          <strong className="font-semibold text-[#1A2420]">Scientific Interpretation Note:</strong>{' '}
          {sharpness.disclaimer} Brightness, contrast, channel averages, and edge magnitudes reflect
          optical exposure, framing, camera borders, and resolution; they do not establish or rule
          out retinal disease.
        </p>
      </div>
    </div>
  );
}
