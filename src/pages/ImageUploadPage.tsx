import {
  AlertCircle,
  ArrowRight,
  ImagePlus,
  Loader2,
  Lock,
  Play,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { PipelineProgress } from '../components/PipelineProgress';
import { MAX_FILE_SIZE_BYTES } from '../styles/tokens';
import type {
  AnalysisResult,
  PipelineStageState,
  UploadedImageMeta,
} from '../types/analysis';
import { formatFileSize, formatInteger, formatTimestamp } from '../utils/formatters';

interface ImageUploadPageProps {
  uploadedImage: UploadedImageMeta | null;
  isLoadingFile: boolean;
  isProcessing: boolean;
  uploadError: string | null;
  processingError: string | null;
  stages: PipelineStageState[];
  analysisResult: AnalysisResult | null;
  onSelectFile: (file: File) => Promise<void>;
  onRemoveImage: () => void;
  onStartAnalysis: () => Promise<void>;
  onResetAnalysis: () => void;
  onGoToAnalysis: () => void;
  onClearErrors: () => void;
}

export function ImageUploadPage({
  uploadedImage,
  isLoadingFile,
  isProcessing,
  uploadError,
  processingError,
  stages,
  analysisResult,
  onSelectFile,
  onRemoveImage,
  onStartAnalysis,
  onResetAnalysis,
  onGoToAnalysis,
  onClearErrors,
}: ImageUploadPageProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const openFilePicker = () => {
    if (isLoadingFile || isProcessing) return;
    fileInputRef.current?.click();
  };

  const handleInputChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Clear input value so re-selecting the same file still fires onChange
    e.target.value = '';
    if (file) {
      await onSelectFile(file);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isLoadingFile && !isProcessing) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (isLoadingFile || isProcessing) return;

    const file = e.dataTransfer.files?.[0];
    if (file) {
      await onSelectFile(file);
    }
  };

  const activeError = uploadError || processingError;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-2 border-b border-[#DFE5E2] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1A2420]">Image Upload</h1>
          <p className="mt-1 text-sm text-[#46544E]">
            Load a single retinal fundus photograph to run local quantitative pixel analysis.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#66756E]">
          <span>Upload</span>
          <span aria-hidden="true">·</span>
          <span>Process</span>
          <span aria-hidden="true">·</span>
          <span>Measure</span>
          <span aria-hidden="true">·</span>
          <span>Visualise</span>
          <span aria-hidden="true">·</span>
          <span>Report</span>
        </div>
      </div>

      {/* Hidden native file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,.png,image/jpeg,image/png"
        onChange={handleInputChange}
        className="sr-only"
        aria-label="Upload retinal fundus image file"
      />

      {/* Validation / Processing Error Alert */}
      {activeError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-900"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
            <div>
              <p className="font-semibold">
                {uploadError ? 'File validation error' : 'Image processing error'}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-red-800">{activeError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClearErrors}
            className="rounded-md p-1 text-red-700 hover:bg-red-100"
            aria-label="Dismiss error message"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Main 2-column split */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left: Dropzone or Preview Card */}
        <div className="space-y-4 lg:col-span-7">
          {!uploadedImage ? (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={openFilePicker}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openFilePicker();
                }
              }}
              role="button"
              tabIndex={0}
              aria-label="Drop a retinal image here or click to browse files"
              className={`flex min-h-[380px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed bg-white px-6 py-12 text-center transition-colors duration-150 ${
                isDragging
                  ? 'border-[#059669] bg-[#EFF6F2]'
                  : 'border-[#C8D2CD] hover:border-[#059669]/70 hover:bg-[#FAFDFB]'
              }`}
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-[#EFF6F2] text-[#0F2E22]">
                {isLoadingFile ? (
                  <Loader2 className="h-6 w-6 animate-spin text-[#059669]" aria-hidden="true" />
                ) : (
                  <Upload className="h-6 w-6" aria-hidden="true" />
                )}
              </div>

              <h2 className="mt-5 text-lg font-semibold text-[#1A2420]">
                {isLoadingFile
                  ? 'Validating image file…'
                  : isDragging
                  ? 'Release to load retinal image'
                  : 'Drop retinal fundus image here'}
              </h2>
              <p className="mt-2 max-w-sm text-sm text-[#46544E]">
                Drag and drop a fundus photograph directly into this workspace, or browse files from
                your computer.
              </p>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openFilePicker();
                }}
                disabled={isLoadingFile}
                className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#059669] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
              >
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
                Browse Files
              </button>

              <p className="mt-6 text-xs text-[#66756E]">
                Accepted formats: JPG, JPEG, PNG · Maximum size:{' '}
                {formatFileSize(MAX_FILE_SIZE_BYTES)} · Single image per session
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-[#DFE5E2] bg-white shadow-[0_1px_2px_rgba(15,46,34,0.03)]">
              {/* Preview header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EEF2F0] px-5 py-3.5">
                <div className="min-w-0">
                  <p className="truncate font-mono text-sm font-medium text-[#1A2420]" title={uploadedImage.filename}>
                    {uploadedImage.filename}
                  </p>
                  <p className="mt-0.5 text-xs text-[#66756E]">
                    Loaded {formatTimestamp(uploadedImage.loadedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={openFilePicker}
                    disabled={isProcessing || isLoadingFile}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8D2CD] bg-white px-3 py-1.5 text-xs font-medium text-[#1A2420] transition-colors hover:bg-[#F4F6F5] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={onRemoveImage}
                    disabled={isProcessing}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#DFE5E2] bg-white px-3 py-1.5 text-xs font-medium text-red-700 transition-colors hover:border-red-200 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </div>

              {/* Retinal Image Preview (supports drag-replace) */}
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`relative flex h-[340px] items-center justify-center bg-[#0C120F] p-3 sm:h-[380px] ${
                  isDragging ? 'ring-2 ring-inset ring-[#059669]' : ''
                }`}
              >
                <img
                  src={uploadedImage.objectUrl}
                  alt={`Preview of uploaded retinal image ${uploadedImage.filename}`}
                  referrerPolicy="no-referrer"
                  className="max-h-full max-w-full rounded-sm object-contain"
                />
                {isDragging && (
                  <div className="absolute inset-0 flex items-center justify-center bg-[#0F2E22]/75 text-sm font-medium text-white">
                    Drop image to replace current file
                  </div>
                )}
              </div>

              {/* Metadata Grid */}
              <dl className="grid grid-cols-2 divide-y divide-[#EEF2F0] border-t border-[#EEF2F0] text-xs sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="px-4 py-3">
                  <dt className="text-[#66756E]">Dimensions</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-[#1A2420] tabular-nums">
                    {uploadedImage.naturalWidth} × {uploadedImage.naturalHeight} px
                  </dd>
                </div>
                <div className="px-4 py-3">
                  <dt className="text-[#66756E]">File Size</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-[#1A2420] tabular-nums">
                    {formatFileSize(uploadedImage.fileSizeBytes)}
                  </dd>
                </div>
                <div className="px-4 py-3">
                  <dt className="text-[#66756E]">Aspect Ratio</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-[#1A2420] tabular-nums">
                    {uploadedImage.aspectRatioLabel}
                  </dd>
                </div>
                <div className="px-4 py-3">
                  <dt className="text-[#66756E]">Source Pixels</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-[#1A2420] tabular-nums">
                    {formatInteger(uploadedImage.naturalWidth * uploadedImage.naturalHeight)}
                  </dd>
                </div>
              </dl>

              {/* Primary Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EEF2F0] bg-[#F8FAF9] px-5 py-4">
                <span className="text-xs text-[#46544E]">
                  {isProcessing
                    ? 'Running local pixel-processing pipeline…'
                    : analysisResult
                    ? `Analysis completed in ${analysisResult.processingDurationMs} ms`
                    : 'Ready to execute 8-stage image-processing pipeline'}
                </span>
                <div className="flex flex-wrap items-center gap-2.5">
                  {analysisResult && !isProcessing && (
                    <>
                      <button
                        type="button"
                        onClick={onResetAnalysis}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#C8D2CD] bg-white px-3.5 py-2 text-xs font-medium text-[#46544E] transition-colors hover:bg-[#F4F6F5] whitespace-nowrap"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        Reset Analysis
                      </button>
                      <button
                        type="button"
                        onClick={onGoToAnalysis}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#059669] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#047857] whitespace-nowrap"
                      >
                        View Results
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </>
                  )}
                  {!analysisResult && (
                    <button
                      type="button"
                      onClick={onStartAnalysis}
                      disabled={isProcessing || isLoadingFile}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#059669] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#047857] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap"
                    >
                      {isProcessing ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                          Processing…
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4" aria-hidden="true" />
                          Start Analysis
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Privacy & Non-Diagnostic Notice */}
          <div className="rounded-xl border border-[#DFE5E2] bg-white px-5 py-4 text-xs leading-relaxed text-[#46544E]">
            <div className="flex items-start gap-2.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold text-[#1A2420]">Local Browser Processing & Privacy</p>
                <p>
                  All image decoding, canvas normalisation, histogram calculations, sharpness
                  estimation, and PDF generation execute strictly inside your browser memory.
                  Uploaded images are never sent to external servers, stored in a database, or
                  retained after you close or refresh this tab.
                </p>
                <p className="text-[#66756E]">
                  RETINOVA performs deterministic pixel-level image processing without AI or machine
                  learning models. It does not diagnose diabetic retinopathy or provide clinical
                  assessments.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right: 8-Stage Pipeline Status */}
        <div className="lg:col-span-5">
          <PipelineProgress
            stages={stages}
            isProcessing={isProcessing}
            processingDurationMs={analysisResult?.processingDurationMs}
          />
        </div>
      </div>
    </div>
  );
}
