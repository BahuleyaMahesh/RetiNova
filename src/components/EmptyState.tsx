import { ArrowLeft, Play, Upload } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  hasUploadedImage: boolean;
  isProcessing?: boolean;
  onGoToUpload: () => void;
  onStartAnalysis?: () => void;
}

export function EmptyState({
  title,
  description,
  hasUploadedImage,
  isProcessing = false,
  onGoToUpload,
  onStartAnalysis,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-[#DFE5E2] bg-white px-6 py-16 text-center shadow-[0_1px_2px_rgba(15,46,34,0.04)]">
      <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#EFF6F2] text-[#0F2E22]">
        <Upload className="h-5 w-5" aria-hidden="true" />
      </div>
      <h2 className="mt-4 text-lg font-semibold text-[#1A2420]">{title}</h2>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-[#46544E]">{description}</p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {hasUploadedImage && onStartAnalysis ? (
          <>
            <button
              type="button"
              onClick={onStartAnalysis}
              disabled={isProcessing}
              className="inline-flex items-center gap-2 rounded-lg bg-[#059669] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              {isProcessing ? 'Processing Image…' : 'Start Analysis'}
            </button>
            <button
              type="button"
              onClick={onGoToUpload}
              className="inline-flex items-center gap-2 rounded-lg border border-[#C8D2CD] bg-white px-4 py-2.5 text-sm font-medium text-[#1A2420] transition-colors hover:bg-[#F4F6F5] whitespace-nowrap"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Image Upload
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={onGoToUpload}
            className="inline-flex items-center gap-2 rounded-lg bg-[#059669] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#047857] whitespace-nowrap"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Upload Retinal Image
          </button>
        )}
      </div>
    </div>
  );
}
