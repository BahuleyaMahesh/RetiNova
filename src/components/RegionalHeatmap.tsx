import { useState } from 'react';
import type { RegionStats } from '../types/analysis';
import { formatInteger } from '../utils/formatters';

interface RegionalHeatmapProps {
  regions: RegionStats[];
}

function getHeatmapColors(value: number, minVal: number, maxVal: number): {
  bg: string;
  text: string;
  subtext: string;
} {
  const range = maxVal - minVal;
  const t = range > 0.001 ? Math.max(0, Math.min(1, (value - minVal) / range)) : 0.5;
  // Forest-dark (#0F2E22) -> Emerald (#059669) -> Soft Mint (#DDF3E8)
  let r: number;
  let g: number;
  let b: number;
  if (t < 0.5) {
    const k = t * 2;
    r = Math.round(15 + k * (5 - 15));
    g = Math.round(46 + k * (150 - 46));
    b = Math.round(34 + k * (105 - 34));
  } else {
    const k = (t - 0.5) * 2;
    r = Math.round(5 + k * (221 - 5));
    g = Math.round(150 + k * (243 - 150));
    b = Math.round(105 + k * (232 - 105));
  }
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const isLight = lum > 152;
  return {
    bg: `rgb(${r}, ${g}, ${b})`,
    text: isLight ? '#0F2E22' : '#FFFFFF',
    subtext: isLight ? '#2B4C3E' : 'rgba(255,255,255,0.82)',
  };
}

export function RegionalHeatmap({ regions }: RegionalHeatmapProps) {
  const [selectedIndex, setSelectedIndex] = useState<number>(4); // Center cell default

  if (regions.length !== 9) {
    return (
      <div className="py-8 text-center text-sm text-[#66756E]">
        Regional brightness data is unavailable.
      </div>
    );
  }

  const brightnessValues = regions.map((r) => r.meanBrightness);
  const minVal = Math.min(...brightnessValues);
  const maxVal = Math.max(...brightnessValues);
  const midVal = (minVal + maxVal) / 2;
  const selected = regions[selectedIndex] ?? regions[4];

  const rampSteps = [0, 0.2, 0.4, 0.6, 0.8, 1];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* 3x3 Interactive Heatmap Matrix */}
      <div className="lg:col-span-6">
        <div
          className="grid grid-cols-3 gap-1.5 rounded-lg bg-[#E6ECE9] p-1.5"
          role="grid"
          aria-label="3 by 3 regional brightness heatmap"
        >
          {regions.map((region, idx) => {
            const palette = getHeatmapColors(region.meanBrightness, minVal, maxVal);
            const isSelected = idx === selectedIndex;

            return (
              <button
                key={region.label}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                onMouseEnter={() => setSelectedIndex(idx)}
                className={`flex aspect-[4/3] flex-col items-center justify-center rounded-md px-2 py-3 text-center transition-transform duration-150 focus-visible:ring-2 focus-visible:ring-[#059669] ${
                  isSelected ? 'ring-2 ring-[#0F2E22] ring-offset-1' : 'hover:scale-[1.015]'
                }`}
                style={{ backgroundColor: palette.bg, color: palette.text }}
                aria-label={`${region.label}: mean brightness ${region.meanBrightness.toFixed(2)} out of 255`}
              >
                <span
                  className="text-[11px] font-medium tracking-wide"
                  style={{ color: palette.subtext }}
                >
                  {region.label}
                </span>
                <span className="mt-1 font-mono text-xl font-semibold tabular-nums">
                  {region.meanBrightness.toFixed(1)}
                </span>
                <span
                  className="mt-0.5 font-mono text-[10px] tabular-nums"
                  style={{ color: palette.subtext }}
                >
                  SD {region.stdDevBrightness.toFixed(1)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Calibrated discrete colour scale legend */}
        <div className="mt-3">
          <div className="grid grid-cols-6 gap-0.5 overflow-hidden rounded">
            {rampSteps.map((step) => {
              const v = minVal + step * (maxVal - minVal);
              const { bg } = getHeatmapColors(v, minVal, maxVal);
              return <div key={step} className="h-2.5" style={{ backgroundColor: bg }} />;
            })}
          </div>
          <div className="mt-1.5 flex items-center justify-between font-mono text-[11px] text-[#66756E] tabular-nums">
            <span>Min: {minVal.toFixed(2)}</span>
            <span>Mid: {midVal.toFixed(2)}</span>
            <span>Max: {maxVal.toFixed(2)}</span>
          </div>
          <p className="mt-1 text-[11px] text-[#66756E]">
            Relative 0–255 luminance scale mapped between image regional minimum and maximum.
          </p>
        </div>
      </div>

      {/* Selected Region Detail + Summary Table */}
      <div className="space-y-4 lg:col-span-6">
        <div className="rounded-lg border border-[#E5EAE7] bg-[#F8FAF9] p-4">
          <div className="flex items-baseline justify-between gap-2">
            <h4 className="text-sm font-semibold text-[#1A2420]">
              Inspected Region: {selected.label}
            </h4>
            <span className="font-mono text-xs text-[#66756E] tabular-nums">
              Row {selected.row + 1}, Col {selected.col + 1} · {formatInteger(selected.pixelCount)} px
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <p className="text-[11px] text-[#66756E]">Mean Lum.</p>
              <p className="font-mono text-base font-semibold text-[#1A2420] tabular-nums">
                {selected.meanBrightness.toFixed(2)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#66756E]">Mean Red</p>
              <p className="font-mono text-base font-semibold text-red-700 tabular-nums">
                {selected.meanRed.toFixed(1)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#66756E]">Mean Green</p>
              <p className="font-mono text-base font-semibold text-emerald-700 tabular-nums">
                {selected.meanGreen.toFixed(1)}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-[#66756E]">Mean Blue</p>
              <p className="font-mono text-base font-semibold text-blue-700 tabular-nums">
                {selected.meanBlue.toFixed(1)}
              </p>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-[#E5EAE7]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F4F7F5] text-[#46544E]">
              <tr>
                <th className="px-3 py-2 font-semibold">Region</th>
                <th className="px-3 py-2 text-right font-semibold">Mean Lum.</th>
                <th className="px-3 py-2 text-right font-semibold">Std Dev</th>
                <th className="px-3 py-2 text-right font-semibold">Mean R / G / B</th>
                <th className="px-3 py-2 text-right font-semibold">Pixels</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F0] font-mono tabular-nums">
              {regions.map((region, idx) => (
                <tr
                  key={region.label}
                  onClick={() => setSelectedIndex(idx)}
                  className={`cursor-pointer transition-colors ${
                    idx === selectedIndex
                      ? 'bg-[#EFF6F2] text-[#0F2E22]'
                      : 'bg-white text-[#46544E] hover:bg-[#F8FAF9]'
                  }`}
                >
                  <td className="px-3 py-1.5 font-sans font-medium text-[#1A2420]">
                    {region.label}
                  </td>
                  <td className="px-3 py-1.5 text-right">{region.meanBrightness.toFixed(2)}</td>
                  <td className="px-3 py-1.5 text-right">{region.stdDevBrightness.toFixed(2)}</td>
                  <td className="px-3 py-1.5 text-right">
                    {Math.round(region.meanRed)} / {Math.round(region.meanGreen)} /{' '}
                    {Math.round(region.meanBlue)}
                  </td>
                  <td className="px-3 py-1.5 text-right">{formatInteger(region.pixelCount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
