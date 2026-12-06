import { AlertCircle, CheckCircle2, Circle, Loader2 } from 'lucide-react';
import type { PipelineStageState } from '../types/analysis';

interface PipelineProgressProps {
  stages: PipelineStageState[];
  isProcessing: boolean;
  processingDurationMs?: number;
}

export function PipelineProgress({
  stages,
  isProcessing,
  processingDurationMs,
}: PipelineProgressProps) {
  const completedCount = stages.filter((s) => s.status === 'completed').length;
  const progressPct = stages.length > 0 ? Math.round((completedCount / stages.length) * 100) : 0;

  return (
    <div className="rounded-xl border border-[#DFE5E2] bg-white p-5 shadow-[0_1px_2px_rgba(15,46,34,0.03)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#1A2420]">Image-Processing Pipeline</h3>
          <p className="text-xs text-[#66756E]">
            {isProcessing
              ? `Executing stage ${Math.min(completedCount + 1, stages.length)} of ${stages.length}…`
              : completedCount === stages.length && stages.length > 0
              ? `All ${stages.length} stages completed${processingDurationMs ? ` in ${processingDurationMs} ms` : ''}`
              : '8-stage deterministic pixel-processing workflow'}
          </p>
        </div>
        <span className="font-mono text-xs font-medium text-[#0F2E22] tabular-nums">
          {completedCount}/{stages.length} · {progressPct}%
        </span>
      </div>

      {/* Progress track */}
      <div
        className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#E8EEEC]"
        role="progressbar"
        aria-valuenow={progressPct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full bg-[#059669] transition-all duration-150"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Stage rows */}
      <ol className="mt-4 divide-y divide-[#EEF2F0]">
        {stages.map((stage) => (
          <li key={stage.stage} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
            <div className="mt-0.5 shrink-0">
              {stage.status === 'completed' ? (
                <CheckCircle2 className="h-4 w-4 text-[#059669]" aria-label="Completed" />
              ) : stage.status === 'running' ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#059669]" aria-label="Running" />
              ) : stage.status === 'error' ? (
                <AlertCircle className="h-4 w-4 text-red-600" aria-label="Error" />
              ) : (
                <Circle className="h-4 w-4 text-[#C8D2CD]" aria-label="Pending" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <span className="text-xs font-medium text-[#1A2420]">
                  {stage.stage}. {stage.name}
                </span>
                {stage.detail && (
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      stage.status === 'error' ? 'text-red-700' : 'text-[#46544E]'
                    }`}
                  >
                    {stage.detail}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#66756E]">{stage.description}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
