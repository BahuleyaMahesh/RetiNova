interface MetricCardProps {
  label: string;
  value: string;
  unit?: string;
  explanation: string;
  subtext?: string;
  isUnavailable?: boolean;
  accentColor?: string;
}

export function MetricCard({
  label,
  value,
  unit,
  explanation,
  subtext,
  isUnavailable = false,
  accentColor,
}: MetricCardProps) {
  return (
    <div className="flex flex-col justify-between rounded-xl border border-[#DFE5E2] bg-white p-5 shadow-[0_1px_2px_rgba(15,46,34,0.03)]">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-sans text-xs font-semibold text-[#46544E]">{label}</h3>
          {unit && (
            <span className="font-mono text-[11px] text-[#66756E] whitespace-nowrap">{unit}</span>
          )}
        </div>
        <div className="mt-2.5 flex items-baseline gap-1.5">
          <span
            className={`font-mono text-2xl font-semibold tracking-tight tabular-nums ${
              isUnavailable ? 'text-base text-[#66756E]' : 'text-[#1A2420]'
            }`}
            style={accentColor && !isUnavailable ? { color: accentColor } : undefined}
          >
            {value}
          </span>
        </div>
        {subtext && (
          <p className="mt-1 font-mono text-[11px] text-[#66756E] tabular-nums">{subtext}</p>
        )}
      </div>
      <p className="mt-3 border-t border-[#EEF2F0] pt-2.5 text-xs leading-relaxed text-[#66756E]">
        {explanation}
      </p>
    </div>
  );
}
