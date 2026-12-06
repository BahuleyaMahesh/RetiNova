import { FileText } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { EmptyState } from '../components/EmptyState';
import { RegionalHeatmap } from '../components/RegionalHeatmap';
import { CHART_COLORS } from '../styles/tokens';
import type { AnalysisResult } from '../types/analysis';
import { formatInteger, formatNumber, formatPercentage } from '../utils/formatters';
import {
  buildBrightnessDistributionData,
  buildContrastDistributionData,
  buildGrayscaleHistogramData,
  buildIntensityComparisonData,
  buildQualityMetricIndicators,
  buildRgbDistributionData,
} from '../utils/graphData';

interface MeasurementsGraphsPageProps {
  hasUploadedImage: boolean;
  isProcessing: boolean;
  result: AnalysisResult | null;
  onGoToUpload: () => void;
  onGoToReport: () => void;
  onStartAnalysis: () => Promise<void>;
}

export function MeasurementsGraphsPage({
  hasUploadedImage,
  isProcessing,
  result,
  onGoToUpload,
  onGoToReport,
  onStartAnalysis,
}: MeasurementsGraphsPageProps) {
  const [rgbBinSize, setRgbBinSize] = useState<1 | 4 | 8>(8);
  const [rgbMode, setRgbMode] = useState<'count' | 'percent'>('count');
  const [grayBinSize, setGrayBinSize] = useState<1 | 4>(1);

  const rgbData = useMemo(
    () => (result ? buildRgbDistributionData(result, rgbBinSize) : []),
    [result, rgbBinSize]
  );
  const grayData = useMemo(
    () => (result ? buildGrayscaleHistogramData(result, grayBinSize) : []),
    [result, grayBinSize]
  );
  const brightnessData = useMemo(
    () => (result ? buildBrightnessDistributionData(result) : []),
    [result]
  );
  const contrastData = useMemo(
    () => (result ? buildContrastDistributionData(result) : []),
    [result]
  );
  const comparisonData = useMemo(
    () => (result ? buildIntensityComparisonData(result) : []),
    [result]
  );
  const qualityIndicators = useMemo(
    () => (result ? buildQualityMetricIndicators(result) : []),
    [result]
  );

  if (!result) {
    return (
      <div className="space-y-6">
        <div className="border-b border-[#DFE5E2] pb-5">
          <h1 className="text-2xl font-bold tracking-tight text-[#1A2420]">
            Measurements & Graphs
          </h1>
          <p className="mt-1 text-sm text-[#46544E]">
            Interactive histograms, channel comparisons, quality indicators, and regional heatmap.
          </p>
        </div>
        <EmptyState
          title={
            hasUploadedImage
              ? 'Run analysis to generate charts'
              : 'Upload an image to view measurements and graphs'
          }
          description={
            hasUploadedImage
              ? 'All seven charts are computed directly from your uploaded retinal image. Start analysis to compute real histograms and regional distributions.'
              : 'RETINOVA never displays fabricated or sample charts. Upload a JPG, JPEG, or PNG retinal fundus image to inspect its actual quantitative graphs.'
          }
          hasUploadedImage={hasUploadedImage}
          isProcessing={isProcessing}
          onGoToUpload={onGoToUpload}
          onStartAnalysis={onStartAnalysis}
        />
      </div>
    );
  }

  const totalPixels = result.imageInfo.totalAnalysisPixels;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 border-b border-[#DFE5E2] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1A2420]">
            Measurements & Graphs
          </h1>
          <p className="mt-1 text-xs text-[#66756E] sm:text-sm">
            Derived strictly from{' '}
            <span className="font-mono text-[#1A2420]">{result.imageInfo.filename}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {formatInteger(totalPixels)} analysed pixels ({result.imageInfo.analysisWidth} ×{' '}
              {result.imageInfo.analysisHeight})
            </span>
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToReport}
          className="inline-flex items-center gap-1.5 self-start rounded-lg bg-[#059669] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#047857] sm:self-auto whitespace-nowrap"
        >
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          Open PDF Report
        </button>
      </div>

      {/* 1. RGB CHANNEL DISTRIBUTION */}
      <section className="rounded-xl border border-[#DFE5E2] bg-white p-5 shadow-[0_1px_2px_rgba(15,46,34,0.03)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#1A2420]">1. RGB Channel Distribution</h2>
            <p className="mt-0.5 text-xs text-[#66756E]">
              Pixel intensity frequency across Red, Green, and Blue channels (0–255 scale)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-0.5 rounded-lg bg-[#EFF3F1] p-0.5 text-[11px]">
              {([8, 4, 1] as const).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setRgbBinSize(b)}
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                    rgbBinSize === b
                      ? 'bg-white text-[#0F2E22] shadow-xs'
                      : 'text-[#46544E] hover:text-[#1A2420]'
                  }`}
                >
                  {b === 1 ? '256 bins' : `${256 / b} bins`}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-0.5 rounded-lg bg-[#EFF3F1] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setRgbMode('count')}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                  rgbMode === 'count'
                    ? 'bg-white text-[#0F2E22] shadow-xs'
                    : 'text-[#46544E] hover:text-[#1A2420]'
                }`}
              >
                Pixel Count
              </button>
              <button
                type="button"
                onClick={() => setRgbMode('percent')}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                  rgbMode === 'percent'
                    ? 'bg-white text-[#0F2E22] shadow-xs'
                    : 'text-[#46544E] hover:text-[#1A2420]'
                }`}
              >
                Share (%)
              </button>
            </div>
          </div>
        </div>

        <div className="mt-4 h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rgbData} margin={{ top: 10, right: 20, left: 10, bottom: 22 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
              <XAxis
                dataKey="binLabel"
                tick={{ fontSize: 11, fill: CHART_COLORS.axis }}
                interval={rgbBinSize === 1 ? 31 : rgbBinSize === 4 ? 7 : 3}
                label={{
                  value: 'Intensity Level (0–255)',
                  position: 'insideBottom',
                  offset: -14,
                  fontSize: 11,
                  fill: CHART_COLORS.axis,
                }}
              />
              <YAxis
                tick={{ fontSize: 11, fill: CHART_COLORS.axis }}
                tickFormatter={(v: number) =>
                  rgbMode === 'percent' ? `${v}%` : v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`
                }
                label={{
                  value: rgbMode === 'percent' ? 'Pixels (%)' : 'Pixel Count',
                  angle: -90,
                  position: 'insideLeft',
                  offset: 0,
                  style: { textAnchor: 'middle', fontSize: 11, fill: CHART_COLORS.axis },
                }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: CHART_COLORS.tooltipBg,
                  borderColor: CHART_COLORS.tooltipBorder,
                  borderRadius: 8,
                  fontSize: 12,
                }}
                formatter={(value: unknown, name: unknown) => {
                  const num = typeof value === 'number' ? value : Number(value);
                  return [
                    rgbMode === 'percent' ? `${num.toFixed(2)}%` : `${formatInteger(num)} px`,
                    String(name),
                  ];
                }}
                labelFormatter={(label) => `Intensity: ${label}`}
              />
              <Legend verticalAlign="top" height={28} wrapperStyle={{ fontSize: 12 }} />
              <Line
                type="monotone"
                dataKey={rgbMode === 'percent' ? 'redPct' : 'red'}
                name="Red Channel"
                stroke={CHART_COLORS.red}
                strokeWidth={1.8}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey={rgbMode === 'percent' ? 'greenPct' : 'green'}
                name="Green Channel"
                stroke={CHART_COLORS.green}
                strokeWidth={1.8}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey={rgbMode === 'percent' ? 'bluePct' : 'blue'}
                name="Blue Channel"
                stroke={CHART_COLORS.blue}
                strokeWidth={1.8}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* 2. GRAYSCALE HISTOGRAM */}
      <section className="rounded-xl border border-[#DFE5E2] bg-white p-5 shadow-[0_1px_2px_rgba(15,46,34,0.03)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#1A2420]">2. Grayscale Histogram</h2>
            <p className="mt-0.5 text-xs text-[#66756E]">
              Distribution of BT.601 grayscale luminance pixel counts from 0 (black) to 255 (white)
            </p>
          </div>
          <div className="flex items-center gap-0.5 rounded-lg bg-[#EFF3F1] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setGrayBinSize(1)}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                grayBinSize === 1
                  ? 'bg-white text-[#0F2E22] shadow-xs'
                  : 'text-[#46544E] hover:text-[#1A2420]'
              }`}
            >
              Exact 0–255
            </button>
            <button
              type="button"
              onClick={() => setGrayBinSize(4)}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                grayBinSize === 4
                  ? 'bg-white text-[#0F2E22] shadow-xs'
                  : 'text-[#46544E] hover:text-[#1A2420]'
              }`}
            >
              64 bins
            </button>
          </div>
        </div>

        <div className="mt-4 h-[270px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={grayData} margin={{ top: 10, right: 20, left: 10, bottom: 22 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: CHART_COLORS.axis }}
                interval={grayBinSize === 1 ? 31 : 7}
                label={{
                  value: 'Grayscale Luminance (0–255)',
                  position: 'insideBottom',
                  offset: -14,
                  fontSize: 11,
                  fill: CHART_COLORS.axis,
                }}
              />
              <YAxis
                tick={{ fontSize: 11, fill: CHART_COLORS.axis }}
                tickFormatter={(v: number) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`)}
                label={{
                  value: 'Pixel Count',
                  angle: -90,
                  position: 'insideLeft',
                  style: { textAnchor: 'middle', fontSize: 11, fill: CHART_COLORS.axis },
                }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: CHART_COLORS.tooltipBg,
                  borderColor: CHART_COLORS.tooltipBorder,
                  borderRadius: 8,
                  fontSize: 12,
                }}
                formatter={(value: unknown, _name: unknown, props: { payload?: { percentage?: number } }) => {
                  const num = typeof value === 'number' ? value : Number(value);
                  const pct = props?.payload?.percentage ?? 0;
                  return [`${formatInteger(num)} px (${pct.toFixed(2)}%)`, 'Grayscale'];
                }}
                labelFormatter={(label) => `Luminance: ${label}`}
              />
              <Area
                type="monotone"
                dataKey="count"
                name="Pixel Count"
                stroke={CHART_COLORS.grayscale}
                fill={CHART_COLORS.grayscaleFill}
                strokeWidth={1.6}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-[#EEF2F0] pt-3 font-mono text-xs text-[#46544E] tabular-nums">
          <span>Mean: {formatNumber(result.colour.grayscale.mean, 2)}</span>
          <span>Median: {formatNumber(result.colour.grayscale.median, 0)}</span>
          <span>Min: {formatNumber(result.colour.grayscale.min, 0)}</span>
          <span>Max: {formatNumber(result.colour.grayscale.max, 0)}</span>
          <span>Total Sum: {formatInteger(totalPixels)} px</span>
        </div>
      </section>

      {/* 3 & 4. BRIGHTNESS DISTRIBUTION + CONTRAST DISTRIBUTION */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 3. Brightness Distribution */}
        <section className="rounded-xl border border-[#DFE5E2] bg-white p-5 shadow-[0_1px_2px_rgba(15,46,34,0.03)] sm:p-6">
          <h2 className="text-base font-semibold text-[#1A2420]">3. Brightness Distribution</h2>
          <p className="mt-0.5 text-xs text-[#66756E]">
            Percentage and count of pixels across five luminance bands (0–255)
          </p>

          <div className="mt-4 h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={brightnessData}
                margin={{ top: 10, right: 14, left: 4, bottom: 22 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
                <XAxis
                  dataKey="band"
                  tick={{ fontSize: 11, fill: CHART_COLORS.axis }}
                  label={{
                    value: 'Brightness Range Category',
                    position: 'insideBottom',
                    offset: -14,
                    fontSize: 11,
                    fill: CHART_COLORS.axis,
                  }}
                />
                <YAxis
                  domain={[0, 'auto']}
                  tick={{ fontSize: 11, fill: CHART_COLORS.axis }}
                  tickFormatter={(v: number) => `${v}%`}
                  label={{
                    value: 'Share (%)',
                    angle: -90,
                    position: 'insideLeft',
                    style: { textAnchor: 'middle', fontSize: 11, fill: CHART_COLORS.axis },
                  }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: CHART_COLORS.tooltipBg,
                    borderColor: CHART_COLORS.tooltipBorder,
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(
                    value: unknown,
                    _name: unknown,
                    props: { payload?: { count?: number; range?: string } }
                  ) => {
                    const num = typeof value === 'number' ? value : Number(value);
                    const cnt = props?.payload?.count ?? 0;
                    return [`${num.toFixed(2)}% (${formatInteger(cnt)} px)`, 'Pixels'];
                  }}
                  labelFormatter={(label, payload) => {
                    const range = payload?.[0]?.payload?.range;
                    return range ? `${label} (${range})` : String(label);
                  }}
                />
                <Bar
                  dataKey="percentage"
                  name="Pixel Share (%)"
                  fill={CHART_COLORS.emerald}
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#EEF2F0] pt-3 font-mono text-[11px] text-[#46544E] tabular-nums">
            <span>Dark (&lt;50): {formatPercentage(result.brightness.darkPixelPercentage, 2)}</span>
            <span>Bright (&gt;205): {formatPercentage(result.brightness.brightPixelPercentage, 2)}</span>
          </div>
        </section>

        {/* 4. Contrast Distribution */}
        <section className="rounded-xl border border-[#DFE5E2] bg-white p-5 shadow-[0_1px_2px_rgba(15,46,34,0.03)] sm:p-6">
          <h2 className="text-base font-semibold text-[#1A2420]">4. Contrast Distribution</h2>
          <p className="mt-0.5 text-xs text-[#66756E]">
            Pixel distribution by absolute luminance deviation from mean (|I − μ|)
          </p>

          <div className="mt-4 h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={contrastData} margin={{ top: 10, right: 14, left: 4, bottom: 22 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
                <XAxis
                  dataKey="range"
                  tick={{ fontSize: 10, fill: CHART_COLORS.axis }}
                  tickFormatter={(v: string) => v.replace('|I - μ| ', '')}
                  label={{
                    value: 'Absolute Deviation |I − μ| (levels)',
                    position: 'insideBottom',
                    offset: -14,
                    fontSize: 11,
                    fill: CHART_COLORS.axis,
                  }}
                />
                <YAxis
                  domain={[0, 'auto']}
                  tick={{ fontSize: 11, fill: CHART_COLORS.axis }}
                  tickFormatter={(v: number) => `${v}%`}
                  label={{
                    value: 'Share (%)',
                    angle: -90,
                    position: 'insideLeft',
                    style: { textAnchor: 'middle', fontSize: 11, fill: CHART_COLORS.axis },
                  }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: CHART_COLORS.tooltipBg,
                    borderColor: CHART_COLORS.tooltipBorder,
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(
                    value: unknown,
                    _name: unknown,
                    props: { payload?: { count?: number } }
                  ) => {
                    const num = typeof value === 'number' ? value : Number(value);
                    const cnt = props?.payload?.count ?? 0;
                    return [`${num.toFixed(2)}% (${formatInteger(cnt)} px)`, 'Pixels'];
                  }}
                />
                <Bar
                  dataKey="percentage"
                  name="Pixel Share (%)"
                  fill={CHART_COLORS.forest}
                  radius={[4, 4, 0, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-[#EEF2F0] pt-3 font-mono text-[11px] text-[#46544E] tabular-nums">
            <span>Std Dev: {formatNumber(result.contrast.stdDev, 2)}</span>
            <span>Range: {result.contrast.intensityRange ?? '–'}</span>
            <span>P5–P95: {result.contrast.interPercentileRange ?? '–'}</span>
            <span>Michelson: {formatNumber(result.contrast.michelsonContrast, 3)}</span>
          </div>
        </section>
      </div>

      {/* 5 & 6. IMAGE QUALITY METRICS + PIXEL INTENSITY COMPARISON */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 5. Image Quality Metrics (separate honest scales!) */}
        <section className="rounded-xl border border-[#DFE5E2] bg-white p-5 shadow-[0_1px_2px_rgba(15,46,34,0.03)] sm:p-6">
          <h2 className="text-base font-semibold text-[#1A2420]">5. Image Quality Metrics</h2>
          <p className="mt-0.5 text-xs text-[#66756E]">
            Brightness, contrast, and sharpness plotted on independent scales to avoid unit distortion
          </p>

          <div className="mt-5 space-y-5">
            {qualityIndicators.map((metric) => {
              const singleData = [
                {
                  name: metric.name,
                  value: metric.value !== null ? Number(metric.value.toFixed(2)) : 0,
                },
              ];
              return (
                <div key={metric.key} className="space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1A2420]">{metric.name}</span>
                    <span className="font-mono text-sm font-semibold text-[#0F2E22] tabular-nums">
                      {metric.value !== null ? metric.value.toFixed(2) : 'Unavailable'}{' '}
                      <span className="text-[11px] font-normal text-[#66756E]">{metric.unit}</span>
                    </span>
                  </div>
                  <div className="h-9 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={singleData}
                        layout="vertical"
                        margin={{ top: 2, right: 8, left: 0, bottom: 2 }}
                      >
                        <XAxis type="number" domain={[0, metric.scaleMax]} hide />
                        <YAxis type="category" dataKey="name" hide />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: CHART_COLORS.tooltipBg,
                            borderColor: CHART_COLORS.tooltipBorder,
                            borderRadius: 6,
                            fontSize: 11,
                          }}
                          formatter={(val: unknown) => {
                            const num = typeof val === 'number' ? val : Number(val);
                            return [`${num.toFixed(2)} ${metric.unit}`, metric.name];
                          }}
                        />
                        <Bar
                          dataKey="value"
                          background={{ fill: '#EBF0ED', radius: 4 }}
                          fill={
                            metric.key === 'brightness'
                              ? '#059669'
                              : metric.key === 'contrast'
                              ? '#0F2E22'
                              : '#2563EB'
                          }
                          radius={[4, 4, 4, 4]}
                          barSize={16}
                          isAnimationActive={false}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#66756E]">
                    <span>{metric.note}</span>
                    <span className="font-mono tabular-nums whitespace-nowrap">
                      Scale: {metric.scaleLabel}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 6. Pixel Intensity Comparison */}
        <section className="rounded-xl border border-[#DFE5E2] bg-white p-5 shadow-[0_1px_2px_rgba(15,46,34,0.03)] sm:p-6">
          <h2 className="text-base font-semibold text-[#1A2420]">6. Pixel Intensity Comparison</h2>
          <p className="mt-0.5 text-xs text-[#66756E]">
            Mean 8-bit intensity values across Red, Green, Blue, and Grayscale channels (0–255)
          </p>

          <div className="mt-4 h-[265px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={comparisonData}
                margin={{ top: 12, right: 16, left: 6, bottom: 22 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_COLORS.grid} />
                <XAxis
                  dataKey="channel"
                  tick={{ fontSize: 12, fill: CHART_COLORS.axis }}
                  label={{
                    value: 'Channel',
                    position: 'insideBottom',
                    offset: -14,
                    fontSize: 11,
                    fill: CHART_COLORS.axis,
                  }}
                />
                <YAxis
                  domain={[0, 255]}
                  ticks={[0, 64, 128, 192, 255]}
                  tick={{ fontSize: 11, fill: CHART_COLORS.axis }}
                  label={{
                    value: 'Mean Intensity (0–255)',
                    angle: -90,
                    position: 'insideLeft',
                    style: { textAnchor: 'middle', fontSize: 11, fill: CHART_COLORS.axis },
                  }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: CHART_COLORS.tooltipBg,
                    borderColor: CHART_COLORS.tooltipBorder,
                    borderRadius: 8,
                    fontSize: 12,
                  }}
                  formatter={(
                    value: unknown,
                    _name: unknown,
                    props: { payload?: { stdDev?: number; min?: number; max?: number } }
                  ) => {
                    const num = typeof value === 'number' ? value : Number(value);
                    const sd = props?.payload?.stdDev ?? 0;
                    const min = props?.payload?.min ?? 0;
                    const max = props?.payload?.max ?? 0;
                    return [`${num.toFixed(2)} (SD ${sd.toFixed(2)}, range ${min}–${max})`, 'Mean'];
                  }}
                />
                <Bar dataKey="mean" name="Mean Intensity" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                  {comparisonData.map((entry) => (
                    <Cell key={entry.channel} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 grid grid-cols-4 gap-2 border-t border-[#EEF2F0] pt-3 text-center font-mono text-xs tabular-nums">
            {comparisonData.map((c) => (
              <div key={c.channel}>
                <span className="block font-sans text-[11px] text-[#66756E]">{c.channel}</span>
                <span className="font-semibold" style={{ color: c.color }}>
                  {c.mean.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 7. IMAGE REGION ANALYSIS (3x3 HEATMAP) */}
      <section className="rounded-xl border border-[#DFE5E2] bg-white p-5 shadow-[0_1px_2px_rgba(15,46,34,0.03)] sm:p-6">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-[#1A2420]">
            7. Image Region Analysis (3×3 Spatial Heatmap)
          </h2>
          <p className="mt-0.5 text-xs text-[#66756E]">
            Normalised image divided into 9 non-overlapping regions; click or hover a cell to
            inspect mean luminance, standard deviation, and RGB channel averages
          </p>
        </div>
        <RegionalHeatmap regions={result.regions} />
      </section>
    </div>
  );
}
