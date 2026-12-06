import { AlertTriangle, CheckCircle2, Download, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import type { AnalysisResult, VisualisationKey } from '../types/analysis';
import {
  formatFileSize,
  formatInteger,
  formatNumber,
  formatPercentage,
  formatTimestamp,
} from '../utils/formatters';
import { generateAnalysisPdfReport } from '../utils/pdfReport';

interface ReportPageProps {
  hasUploadedImage: boolean;
  isProcessing: boolean;
  result: AnalysisResult | null;
  onGoToUpload: () => void;
  onStartAnalysis: () => Promise<void>;
}

const VIS_ORDER: VisualisationKey[] = [
  'original',
  'enhanced',
  'grayscale',
  'greenChannel',
  'vesselEnhancement',
  'edgeDetection',
];

const METHODOLOGY_ROWS: ReadonlyArray<{ stage: string; name: string; summary: string }> = [
  {
    stage: 'Stage 1',
    name: 'Image Validation',
    summary: 'Verifies file extension, MIME type, non-zero byte size, dimensions, and non-black pixel ratio.',
  },
  {
    stage: 'Stage 2',
    name: 'Image Normalisation',
    summary: 'Resizes images above 640 px longest side preserving aspect ratio; extracts 8-bit RGBA buffer.',
  },
  {
    stage: 'Stage 3',
    name: 'Colour Analysis',
    summary: 'Separates R, G, B, and BT.601 grayscale arrays and builds exact 256-bin histograms.',
  },
  {
    stage: 'Stage 4',
    name: 'Brightness Analysis',
    summary: 'Computes luminance mean, min, max, 5 distribution bands, and dark (< 50) / bright (> 205) ratios.',
  },
  {
    stage: 'Stage 5',
    name: 'Contrast Analysis',
    summary: 'Calculates RMS standard deviation, full intensity range, Michelson contrast, and P5–P95 spread.',
  },
  {
    stage: 'Stage 6',
    name: 'Sharpness Analysis',
    summary: 'Applies 4-neighbour 2D discrete Laplacian filter to estimate relative sharpness variance.',
  },
  {
    stage: 'Stage 7',
    name: 'Vessel & Edge Views',
    summary: 'Creates 2–98% contrast-stretched RGB, green channel, exploratory local-background vessel map, and Sobel edges.',
  },
  {
    stage: 'Stage 8',
    name: 'Regional Grid',
    summary: 'Divides the image into a 3×3 spatial grid covering every pixel to measure regional brightness and RGB.',
  },
];

export function ReportPage({
  hasUploadedImage,
  isProcessing,
  result,
  onGoToUpload,
  onStartAnalysis,
}: ReportPageProps) {
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [lastExportedFile, setLastExportedFile] = useState<string | null>(null);

  if (!result) {
    return (
      <div className="space-y-6">
        <div className="border-b border-[#DFE5E2] pb-5">
          <h1 className="text-2xl font-bold tracking-tight text-[#1A2420]">Report</h1>
          <p className="mt-1 text-sm text-[#46544E]">
            Preview and export a structured PDF report of your quantitative retinal image analysis.
          </p>
        </div>
        <EmptyState
          title={
            hasUploadedImage
              ? 'Complete analysis before generating a report'
              : 'No analysis available for report export'
          }
          description={
            hasUploadedImage
              ? 'PDF report generation is enabled only after a successful image analysis so that every figure reflects actual computed measurements.'
              : 'Upload and analyse a retinal fundus image first to preview and download a formatted PDF report.'
          }
          hasUploadedImage={hasUploadedImage}
          isProcessing={isProcessing}
          onGoToUpload={onGoToUpload}
          onStartAnalysis={onStartAnalysis}
        />
      </div>
    );
  }

  const handleDownloadPdf = async () => {
    setExportError(null);
    setIsExporting(true);
    try {
      // Yield a frame so button state updates cleanly before synchronous PDF layout
      await new Promise((resolve) => requestAnimationFrame(() => resolve(undefined)));
      const savedName = generateAnalysisPdfReport(result);
      setLastExportedFile(savedName);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to generate PDF report in this browser.';
      setExportError(msg);
    } finally {
      setIsExporting(false);
    }
  };

  const { imageInfo, colour, brightness, contrast, sharpness, regions, visualisations } = result;

  return (
    <div className="space-y-6">
      {/* Page Action Header */}
      <div className="flex flex-col gap-4 border-b border-[#DFE5E2] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1A2420]">Report</h1>
          <p className="mt-1 text-sm text-[#46544E]">
            Structured summary ready for PDF export with all calculated metrics and visualisations.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadPdf}
          disabled={isExporting}
          className="inline-flex items-center gap-2 self-start rounded-lg bg-[#059669] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-60 sm:self-auto whitespace-nowrap"
        >
          {isExporting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Building PDF…
            </>
          ) : (
            <>
              <Download className="h-4 w-4" aria-hidden="true" />
              Download PDF Report
            </>
          )}
        </button>
      </div>

      {lastExportedFile && !exportError && (
        <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <span>
            PDF report generated and downloaded as{' '}
            <strong className="font-mono font-semibold">{lastExportedFile}</strong>.
          </span>
        </div>
      )}

      {exportError && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
          <span>{exportError}</span>
        </div>
      )}

      {/* Printable / On-Screen Document Preview */}
      <article className="overflow-hidden rounded-xl border border-[#DFE5E2] bg-white shadow-[0_1px_3px_rgba(15,46,34,0.05)]">
        {/* Forest-green report banner */}
        <header className="border-b-4 border-[#059669] bg-[#0F2E22] px-6 py-6 text-white sm:px-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-display text-2xl font-bold tracking-tight">RETINOVA</p>
              <p className="mt-0.5 text-xs text-emerald-100/80">
                Retinal Image Analysis Platform · Quantitative Image-Processing Report
              </p>
            </div>
            <div className="space-y-0.5 font-mono text-[11px] text-emerald-100/80 tabular-nums sm:text-right">
              <p>Analysed: {formatTimestamp(result.analysedAt)}</p>
              <p>Duration: {result.processingDurationMs} ms (local browser)</p>
            </div>
          </div>
        </header>

        <div className="space-y-8 p-6 sm:p-8">
          {/* Disclaimer Banner */}
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
            <strong className="font-semibold">Non-Diagnostic Research Report:</strong> Generated
            exclusively using deterministic browser-based pixel processing (HTML5 Canvas). RETINOVA
            does not use artificial intelligence or machine learning and does not diagnose diabetic
            retinopathy or any medical condition.
          </div>

          {/* 1. Image Information */}
          <section>
            <h2 className="border-b border-[#DFE5E2] pb-2 text-sm font-semibold text-[#0F2E22]">
              1. Image Information
            </h2>
            <dl className="mt-3 grid grid-cols-1 gap-x-6 gap-y-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-[#66756E]">Filename</dt>
                <dd className="mt-0.5 truncate font-mono font-medium text-[#1A2420]" title={imageInfo.filename}>
                  {imageInfo.filename}
                </dd>
              </div>
              <div>
                <dt className="text-[#66756E]">File Size</dt>
                <dd className="mt-0.5 font-mono font-medium text-[#1A2420] tabular-nums">
                  {formatFileSize(imageInfo.fileSizeBytes)}
                </dd>
              </div>
              <div>
                <dt className="text-[#66756E]">Original Dimensions</dt>
                <dd className="mt-0.5 font-mono font-medium text-[#1A2420] tabular-nums">
                  {imageInfo.originalWidth} × {imageInfo.originalHeight} px
                </dd>
              </div>
              <div>
                <dt className="text-[#66756E]">Analysis Dimensions</dt>
                <dd className="mt-0.5 font-mono font-medium text-[#1A2420] tabular-nums">
                  {imageInfo.analysisWidth} × {imageInfo.analysisHeight} px
                </dd>
              </div>
              <div>
                <dt className="text-[#66756E]">Aspect Ratio</dt>
                <dd className="mt-0.5 font-mono font-medium text-[#1A2420] tabular-nums">
                  {imageInfo.aspectRatioLabel}
                </dd>
              </div>
              <div>
                <dt className="text-[#66756E]">Colour Format</dt>
                <dd className="mt-0.5 font-medium text-[#1A2420]">{imageInfo.colourFormat}</dd>
              </div>
              <div>
                <dt className="text-[#66756E]">Analysed Pixels</dt>
                <dd className="mt-0.5 font-mono font-medium text-[#1A2420] tabular-nums">
                  {formatInteger(imageInfo.totalAnalysisPixels)}
                </dd>
              </div>
              <div>
                <dt className="text-[#66756E]">Non-Black Pixels</dt>
                <dd className="mt-0.5 font-mono font-medium text-[#1A2420] tabular-nums">
                  {formatPercentage(result.validation.nonZeroPixelRatio * 100, 2)}
                </dd>
              </div>
            </dl>
          </section>

          {/* 2. Summary Measurements */}
          <section>
            <h2 className="border-b border-[#DFE5E2] pb-2 text-sm font-semibold text-[#0F2E22]">
              2. Image Processing Measurements
            </h2>
            <div className="mt-3 overflow-x-auto rounded-lg border border-[#E5EAE7]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F4F7F5] text-[#0F2E22]">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">Measurement</th>
                    <th className="px-3.5 py-2.5 text-right font-semibold">Value</th>
                    <th className="px-3.5 py-2.5 font-semibold">Unit / Scale</th>
                    <th className="px-3.5 py-2.5 font-semibold">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F0]">
                  <tr>
                    <td className="px-3.5 py-2 font-medium text-[#1A2420]">Mean Brightness</td>
                    <td className="px-3.5 py-2 text-right font-mono tabular-nums">{formatNumber(brightness.mean, 2)}</td>
                    <td className="px-3.5 py-2 font-mono text-[#66756E]">0–255 (BT.601)</td>
                    <td className="px-3.5 py-2 text-[#46544E]">Average grayscale luminance across analysed pixels.</td>
                  </tr>
                  <tr className="bg-[#FAFCFB]">
                    <td className="px-3.5 py-2 font-medium text-[#1A2420]">Contrast (Std Dev)</td>
                    <td className="px-3.5 py-2 text-right font-mono tabular-nums">{formatNumber(contrast.stdDev, 2)}</td>
                    <td className="px-3.5 py-2 font-mono text-[#66756E]">0–127.5 SD</td>
                    <td className="px-3.5 py-2 text-[#46544E]">Root-mean-square dispersion around mean luminance.</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 font-medium text-[#1A2420]">Intensity Range</td>
                    <td className="px-3.5 py-2 text-right font-mono tabular-nums">{contrast.intensityRange ?? 'Unavailable'}</td>
                    <td className="px-3.5 py-2 font-mono text-[#66756E]">0–255 levels</td>
                    <td className="px-3.5 py-2 text-[#46544E]">
                      Min {brightness.min ?? '–'} to Max {brightness.max ?? '–'} (P5–P95: {contrast.interPercentileRange ?? '–'}).
                    </td>
                  </tr>
                  <tr className="bg-[#FAFCFB]">
                    <td className="px-3.5 py-2 font-medium text-[#1A2420]">Sharpness (Laplacian Var.)</td>
                    <td className="px-3.5 py-2 text-right font-mono tabular-nums">{formatNumber(sharpness.laplacianVariance, 2)}</td>
                    <td className="px-3.5 py-2 font-mono text-[#66756E]">rel. units²</td>
                    <td className="px-3.5 py-2 text-[#46544E]">Relative focus indicator only; not a clinical assessment.</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 font-medium text-[#1A2420]">Dark Pixels (&lt; 50)</td>
                    <td className="px-3.5 py-2 text-right font-mono tabular-nums">{formatPercentage(brightness.darkPixelPercentage, 2)}</td>
                    <td className="px-3.5 py-2 font-mono text-[#66756E]">% of pixels</td>
                    <td className="px-3.5 py-2 text-[#46544E]">{formatInteger(brightness.darkPixelCount)} pixels below luminance 50.</td>
                  </tr>
                  <tr className="bg-[#FAFCFB]">
                    <td className="px-3.5 py-2 font-medium text-[#1A2420]">Bright Pixels (&gt; 205)</td>
                    <td className="px-3.5 py-2 text-right font-mono tabular-nums">{formatPercentage(brightness.brightPixelPercentage, 2)}</td>
                    <td className="px-3.5 py-2 font-mono text-[#66756E]">% of pixels</td>
                    <td className="px-3.5 py-2 text-[#46544E]">{formatInteger(brightness.brightPixelCount)} pixels above luminance 205.</td>
                  </tr>
                  <tr>
                    <td className="px-3.5 py-2 font-medium text-[#1A2420]">Exploratory Vessel Area</td>
                    <td className="px-3.5 py-2 text-right font-mono tabular-nums">{formatPercentage(result.vesselCoverageEstimatePct, 2)}</td>
                    <td className="px-3.5 py-2 font-mono text-[#66756E]">% active field</td>
                    <td className="px-3.5 py-2 text-[#46544E]">Exploratory thresholded green-channel residual only.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          {/* 3. RGB Channel Statistics */}
          <section>
            <h2 className="border-b border-[#DFE5E2] pb-2 text-sm font-semibold text-[#0F2E22]">
              3. RGB & Grayscale Channel Statistics
            </h2>
            <div className="mt-3 overflow-x-auto rounded-lg border border-[#E5EAE7]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F4F7F5] text-[#0F2E22]">
                  <tr>
                    <th className="px-3.5 py-2 font-semibold">Channel</th>
                    <th className="px-3.5 py-2 text-right font-semibold">Mean</th>
                    <th className="px-3.5 py-2 text-right font-semibold">Std Dev</th>
                    <th className="px-3.5 py-2 text-right font-semibold">Median</th>
                    <th className="px-3.5 py-2 text-right font-semibold">Min</th>
                    <th className="px-3.5 py-2 text-right font-semibold">Max</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F0] font-mono tabular-nums">
                  {[
                    { name: 'Red (R)', stats: colour.red },
                    { name: 'Green (G)', stats: colour.green },
                    { name: 'Blue (B)', stats: colour.blue },
                    { name: 'Grayscale (BT.601)', stats: colour.grayscale },
                  ].map((row, idx) => (
                    <tr key={row.name} className={idx % 2 === 1 ? 'bg-[#FAFCFB]' : ''}>
                      <td className="px-3.5 py-2 font-sans font-medium text-[#1A2420]">{row.name}</td>
                      <td className="px-3.5 py-2 text-right">{formatNumber(row.stats.mean, 2)}</td>
                      <td className="px-3.5 py-2 text-right">{formatNumber(row.stats.stdDev, 2)}</td>
                      <td className="px-3.5 py-2 text-right">{formatNumber(row.stats.median, 0)}</td>
                      <td className="px-3.5 py-2 text-right">{formatNumber(row.stats.min, 0)}</td>
                      <td className="px-3.5 py-2 text-right">{formatNumber(row.stats.max, 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 4. Regional Brightness & Brightness Bands side-by-side */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section>
              <h2 className="border-b border-[#DFE5E2] pb-2 text-sm font-semibold text-[#0F2E22]">
                4. Brightness Distribution
              </h2>
              <div className="mt-3 overflow-x-auto rounded-lg border border-[#E5EAE7]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F4F7F5] text-[#0F2E22]">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Category</th>
                      <th className="px-3 py-2 text-center font-semibold">Range</th>
                      <th className="px-3 py-2 text-right font-semibold">Pixels</th>
                      <th className="px-3 py-2 text-right font-semibold">Share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2F0] font-mono tabular-nums">
                    {brightness.bands.map((b, i) => (
                      <tr key={b.label} className={i % 2 === 1 ? 'bg-[#FAFCFB]' : ''}>
                        <td className="px-3 py-1.5 font-sans font-medium text-[#1A2420]">{b.label}</td>
                        <td className="px-3 py-1.5 text-center text-[#66756E]">{b.range}</td>
                        <td className="px-3 py-1.5 text-right">{formatInteger(b.count)}</td>
                        <td className="px-3 py-1.5 text-right">{formatPercentage(b.percentage, 2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section>
              <h2 className="border-b border-[#DFE5E2] pb-2 text-sm font-semibold text-[#0F2E22]">
                5. Regional Brightness (3×3 Grid)
              </h2>
              <div className="mt-3 overflow-x-auto rounded-lg border border-[#E5EAE7]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F4F7F5] text-[#0F2E22]">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Region</th>
                      <th className="px-3 py-2 text-right font-semibold">Mean Lum.</th>
                      <th className="px-3 py-2 text-right font-semibold">Std Dev</th>
                      <th className="px-3 py-2 text-right font-semibold">Pixels</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF2F0] font-mono tabular-nums">
                    {regions.map((r, i) => (
                      <tr key={r.label} className={i % 2 === 1 ? 'bg-[#FAFCFB]' : ''}>
                        <td className="px-3 py-1.5 font-sans font-medium text-[#1A2420]">{r.label}</td>
                        <td className="px-3 py-1.5 text-right">{r.meanBrightness.toFixed(2)}</td>
                        <td className="px-3 py-1.5 text-right">{r.stdDevBrightness.toFixed(2)}</td>
                        <td className="px-3 py-1.5 text-right">{formatInteger(r.pixelCount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* 6. Visualisations included in PDF */}
          <section>
            <h2 className="border-b border-[#DFE5E2] pb-2 text-sm font-semibold text-[#0F2E22]">
              6. Embedded Processing Visualisations
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {VIS_ORDER.map((key) => {
                const vis = visualisations[key];
                return (
                  <figure
                    key={key}
                    className="overflow-hidden rounded-lg border border-[#E5EAE7] bg-[#F8FAF9]"
                  >
                    <div className="flex aspect-[4/3] items-center justify-center bg-[#0C120F] p-1.5">
                      <img
                        src={vis.dataUrl}
                        alt={vis.title}
                        referrerPolicy="no-referrer"
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <figcaption className="px-3 py-2">
                      <p className="text-xs font-semibold text-[#0F2E22]">{vis.shortTitle}</p>
                      <p className="mt-0.5 text-[11px] leading-snug text-[#66756E]">
                        {vis.isExploratory
                          ? 'Exploratory output — not clinically validated.'
                          : vis.title}
                      </p>
                    </figcaption>
                  </figure>
                );
              })}
            </div>
          </section>

          {/* 7. Methodology */}
          <section>
            <h2 className="border-b border-[#DFE5E2] pb-2 text-sm font-semibold text-[#0F2E22]">
              7. Processing Methodology
            </h2>
            <dl className="mt-3 divide-y divide-[#EEF2F0] rounded-lg border border-[#E5EAE7] text-xs">
              {METHODOLOGY_ROWS.map((row) => (
                <div key={row.stage} className="grid grid-cols-1 gap-1 px-3.5 py-2 sm:grid-cols-12 sm:gap-3">
                  <dt className="font-mono font-medium text-[#0F2E22] sm:col-span-3">
                    {row.stage} · {row.name}
                  </dt>
                  <dd className="text-[#46544E] sm:col-span-9">{row.summary}</dd>
                </div>
              ))}
            </dl>
          </section>

          {/* 8. Scientific Limitations */}
          <section className="rounded-lg border border-[#DFE5E2] bg-[#F8FAF9] p-4 text-xs leading-relaxed text-[#46544E]">
            <h2 className="font-semibold text-[#1A2420]">
              8. Scientific Limitations & Disclaimer
            </h2>
            <p className="mt-1.5">
              RETINOVA is a college research demonstration tool for classical retinal image
              processing. It does not output diabetic retinopathy grades, disease probabilities,
              diagnostic confidence, risk scores, or clinical recommendations. All numerical outputs
              are sensitive to illumination uniformity, camera border masks, JPEG compression, and
              image resolution.
            </p>
          </section>
        </div>
      </article>
    </div>
  );
}
