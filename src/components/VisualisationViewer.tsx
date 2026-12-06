import { AlertTriangle, Columns2, Maximize2, Minimize2 } from 'lucide-react';
import { useState } from 'react';
import type { VisualisationKey, VisualisationOutput } from '../types/analysis';

interface VisualisationViewerProps {
  visualisations: Record<VisualisationKey, VisualisationOutput>;
  analysisWidth: number;
  analysisHeight: number;
}

const ORDERED_KEYS: VisualisationKey[] = [
  'original',
  'enhanced',
  'grayscale',
  'greenChannel',
  'vesselEnhancement',
  'edgeDetection',
];

export function VisualisationViewer({
  visualisations,
  analysisWidth,
  analysisHeight,
}: VisualisationViewerProps) {
  const [selectedKey, setSelectedKey] = useState<VisualisationKey>('original');
  const [compareWithOriginal, setCompareWithOriginal] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  const activeVis = visualisations[selectedKey];
  const originalVis = visualisations.original;
  const showSplit = compareWithOriginal && selectedKey !== 'original';

  return (
    <section className="rounded-xl border border-[#DFE5E2] bg-white p-5 shadow-[0_1px_2px_rgba(15,46,34,0.03)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-[#1A2420]">Processing Visualisations</h2>
          <p className="mt-0.5 text-xs text-[#66756E]">
            Switch between pixel-processing outputs computed at{' '}
            <span className="font-mono tabular-nums">
              {analysisWidth} × {analysisHeight} px
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCompareWithOriginal((v) => !v)}
            disabled={selectedKey === 'original'}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-45 ${
              showSplit
                ? 'border-[#059669] bg-[#EFF6F2] text-[#0F2E22]'
                : 'border-[#C8D2CD] bg-white text-[#46544E] hover:bg-[#F4F6F5]'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
            Compare Original
          </button>
          <button
            type="button"
            onClick={() => setZoomed((z) => !z)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8D2CD] bg-white px-3 py-1.5 text-xs font-medium text-[#46544E] transition-colors hover:bg-[#F4F6F5] whitespace-nowrap"
          >
            {zoomed ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                Fit View
              </>
            ) : (
              <>
                <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                Expand
              </>
            )}
          </button>
        </div>
      </div>

      {/* Interactive segmented output tabs */}
      <div
        className="mt-4 flex flex-wrap gap-1 rounded-lg bg-[#EFF3F1] p-1"
        role="tablist"
        aria-label="Image processing output selector"
      >
        {ORDERED_KEYS.map((key) => {
          const item = visualisations[key];
          const isActive = key === selectedKey;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setSelectedKey(key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isActive
                  ? 'bg-white text-[#0F2E22] shadow-xs'
                  : 'text-[#46544E] hover:text-[#1A2420]'
              }`}
            >
              {item.shortTitle}
            </button>
          );
        })}
      </div>

      {/* Exploratory vessel notice */}
      {activeVis.isExploratory && (
        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <p>
            <strong className="font-semibold">Exploratory Visualisation:</strong> This output is
            produced using green-channel local background subtraction, adaptive thresholding, and
            3×3 speckle filtering. It is <strong>not</strong> a clinically validated retinal vessel
            segmentation and must not be used for diagnosis.
          </p>
        </div>
      )}

      {/* Viewport */}
      <div
        className={`mt-4 grid gap-4 ${
          showSplit ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
        }`}
      >
        {showSplit && (
          <figure className="overflow-hidden rounded-lg border border-[#DFE5E2] bg-[#0C120F]">
            <div
              className={`flex items-center justify-center p-2 ${
                zoomed ? 'max-h-[640px] overflow-auto' : 'h-[360px] sm:h-[400px]'
              }`}
            >
              <img
                src={originalVis.dataUrl}
                alt={originalVis.title}
                referrerPolicy="no-referrer"
                className={
                  zoomed
                    ? 'max-w-none rounded-sm object-contain'
                    : 'max-h-full max-w-full rounded-sm object-contain'
                }
              />
            </div>
            <figcaption className="border-t border-white/10 bg-[#131B17] px-3.5 py-2 text-xs text-emerald-100/85">
              Original (Normalised Reference)
            </figcaption>
          </figure>
        )}

        <figure className="overflow-hidden rounded-lg border border-[#DFE5E2] bg-[#0C120F]">
          <div
            className={`flex items-center justify-center p-2 ${
              zoomed ? 'max-h-[640px] overflow-auto' : 'h-[360px] sm:h-[420px]'
            }`}
          >
            <img
              src={activeVis.dataUrl}
              alt={activeVis.title}
              referrerPolicy="no-referrer"
              className={
                zoomed
                  ? 'max-w-none rounded-sm object-contain'
                  : 'max-h-full max-w-full rounded-sm object-contain'
              }
            />
          </div>
          <figcaption className="border-t border-white/10 bg-[#131B17] px-3.5 py-2 text-xs text-emerald-100/90">
            {activeVis.title}
          </figcaption>
        </figure>
      </div>

      {/* Output Description */}
      <div className="mt-4 flex flex-col gap-1 border-t border-[#EEF2F0] pt-3.5 text-xs text-[#46544E] sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
        <p className="leading-relaxed">{activeVis.description}</p>
        <p className="shrink-0 text-[11px] text-[#66756E] sm:max-w-xs sm:text-right">
          {activeVis.methodologyNote}
        </p>
      </div>

      {/* Thumbnail strip for quick inspection */}
      <div className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-6">
        {ORDERED_KEYS.map((key) => {
          const item = visualisations[key];
          const isActive = key === selectedKey;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelectedKey(key)}
              className={`group overflow-hidden rounded-lg border text-left transition-colors ${
                isActive
                  ? 'border-[#059669] ring-1 ring-[#059669]'
                  : 'border-[#DFE5E2] hover:border-[#9EB0A7]'
              }`}
            >
              <div className="flex aspect-[4/3] items-center justify-center bg-[#0C120F] p-1">
                <img
                  src={item.dataUrl}
                  alt={item.shortTitle}
                  referrerPolicy="no-referrer"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
              <div
                className={`truncate px-2 py-1 text-[11px] font-medium ${
                  isActive ? 'bg-[#EFF6F2] text-[#0F2E22]' : 'bg-white text-[#46544E]'
                }`}
              >
                {item.shortTitle}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
