import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AnalysisResult,
  NavSection,
  PipelineStageState,
  UploadedImageMeta,
} from '../types/analysis';
import { loadAndValidateImageFile } from '../utils/imageLoader';
import {
  INITIAL_PIPELINE_STAGES,
  runRetinalProcessingPipeline,
} from '../utils/imageProcessing';

export interface RetinalAnalysisController {
  activeSection: NavSection;
  setActiveSection: (section: NavSection) => void;
  uploadedImage: UploadedImageMeta | null;
  isLoadingFile: boolean;
  isProcessing: boolean;
  uploadError: string | null;
  processingError: string | null;
  stages: PipelineStageState[];
  analysisResult: AnalysisResult | null;
  handleSelectFile: (file: File) => Promise<void>;
  handleRemoveImage: () => void;
  handleStartAnalysis: (autoNavigate?: boolean) => Promise<void>;
  handleResetAnalysis: () => void;
  clearErrors: () => void;
}

export function useRetinalAnalysis(): RetinalAnalysisController {
  const [activeSection, setActiveSection] = useState<NavSection>('upload');
  const [uploadedImage, setUploadedImage] = useState<UploadedImageMeta | null>(null);
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [processingError, setProcessingError] = useState<string | null>(null);
  const [stages, setStages] = useState<PipelineStageState[]>(() =>
    INITIAL_PIPELINE_STAGES.map((s) => ({ ...s }))
  );
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);

  const imageElementRef = useRef<HTMLImageElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const runCounterRef = useRef(0);

  // Clean up object URL on unmount
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  const revokePreviousUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  const handleSelectFile = useCallback(
    async (file: File) => {
      setUploadError(null);
      setProcessingError(null);
      setIsLoadingFile(true);

      try {
        const { meta, element } = await loadAndValidateImageFile(file);
        // Invalidate any stale previous run
        runCounterRef.current += 1;
        revokePreviousUrl();

        objectUrlRef.current = meta.objectUrl;
        imageElementRef.current = element;
        setUploadedImage(meta);
        setAnalysisResult(null);
        setStages(INITIAL_PIPELINE_STAGES.map((s) => ({ ...s })));
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unable to load the selected image file.';
        setUploadError(message);
      } finally {
        setIsLoadingFile(false);
      }
    },
    [revokePreviousUrl]
  );

  const handleRemoveImage = useCallback(() => {
    runCounterRef.current += 1;
    revokePreviousUrl();
    imageElementRef.current = null;
    setUploadedImage(null);
    setAnalysisResult(null);
    setUploadError(null);
    setProcessingError(null);
    setIsProcessing(false);
    setStages(INITIAL_PIPELINE_STAGES.map((s) => ({ ...s })));
    setActiveSection('upload');
  }, [revokePreviousUrl]);

  const handleResetAnalysis = useCallback(() => {
    runCounterRef.current += 1;
    setAnalysisResult(null);
    setProcessingError(null);
    setIsProcessing(false);
    setStages(INITIAL_PIPELINE_STAGES.map((s) => ({ ...s })));
  }, []);

  const handleStartAnalysis = useCallback(
    async (autoNavigate = true) => {
      if (!uploadedImage || !imageElementRef.current || isProcessing) {
        return;
      }

      const currentRunId = ++runCounterRef.current;
      setProcessingError(null);
      setIsProcessing(true);
      setAnalysisResult(null);
      setStages(INITIAL_PIPELINE_STAGES.map((s) => ({ ...s })));

      try {
        const result = await runRetinalProcessingPipeline(
          uploadedImage,
          imageElementRef.current,
          (updatedStages) => {
            if (runCounterRef.current === currentRunId) {
              setStages(updatedStages);
            }
          }
        );

        if (runCounterRef.current === currentRunId) {
          setAnalysisResult(result);
          if (autoNavigate) {
            setActiveSection('analysis');
          }
        }
      } catch (err) {
        if (runCounterRef.current === currentRunId) {
          const message =
            err instanceof Error
              ? err.message
              : 'An unexpected error occurred during local image processing.';
          setProcessingError(message);
        }
      } finally {
        if (runCounterRef.current === currentRunId) {
          setIsProcessing(false);
        }
      }
    },
    [uploadedImage, isProcessing]
  );

  const clearErrors = useCallback(() => {
    setUploadError(null);
    setProcessingError(null);
  }, []);

  return {
    activeSection,
    setActiveSection,
    uploadedImage,
    isLoadingFile,
    isProcessing,
    uploadError,
    processingError,
    stages,
    analysisResult,
    handleSelectFile,
    handleRemoveImage,
    handleStartAnalysis,
    handleResetAnalysis,
    clearErrors,
  };
}
