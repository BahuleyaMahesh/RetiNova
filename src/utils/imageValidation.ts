import {
  ALLOWED_EXTENSIONS,
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  MAX_RECOMMENDED_SOURCE_PIXELS,
  MIN_IMAGE_DIMENSION,
} from '../styles/tokens';
import { formatFileSize } from './formatters';

export interface FileValidationOutcome {
  valid: boolean;
  error?: string;
}

export function validateImageFile(file: File | null | undefined): FileValidationOutcome {
  if (!file) {
    return { valid: false, error: 'No file was provided. Please select a JPG, JPEG, or PNG image.' };
  }

  if (file.size === 0) {
    return {
      valid: false,
      error: `The file "${file.name}" is empty (0 bytes) and cannot be processed.`,
    };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: `File size (${formatFileSize(file.size)}) exceeds the maximum supported limit of ${formatFileSize(MAX_FILE_SIZE_BYTES)}.`,
    };
  }

  const lowerName = file.name.toLowerCase();
  const hasValidExt = ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const hasValidMime =
    file.type === ''
      ? hasValidExt
      : (ALLOWED_MIME_TYPES as readonly string[]).includes(file.type.toLowerCase());

  if (!hasValidExt || !hasValidMime) {
    return {
      valid: false,
      error: `Unsupported file format (${file.type || 'unknown'}). Please upload a JPG, JPEG, or PNG retinal image.`,
    };
  }

  return { valid: true };
}

export function validateImageDimensions(width: number, height: number): FileValidationOutcome {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return {
      valid: false,
      error: 'The image reported invalid dimensions (0 × 0 px). It may be corrupted.',
    };
  }

  if (width < MIN_IMAGE_DIMENSION || height < MIN_IMAGE_DIMENSION) {
    return {
      valid: false,
      error: `Image dimensions (${width} × ${height} px) are too small. Minimum required size is ${MIN_IMAGE_DIMENSION} × ${MIN_IMAGE_DIMENSION} px.`,
    };
  }

  if (width * height > MAX_RECOMMENDED_SOURCE_PIXELS) {
    return {
      valid: false,
      error: `Image resolution (${width} × ${height} px, ${((width * height) / 1e6).toFixed(1)} MP) exceeds safe browser canvas memory limits (40 MP). Please resize the image before uploading.`,
    };
  }

  return { valid: true };
}

export function checkBrowserCanvasSupport(): FileValidationOutcome {
  if (typeof document === 'undefined') {
    return { valid: false, error: 'Browser DOM is unavailable.' };
  }
  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return {
        valid: false,
        error: 'HTML5 2D Canvas context is unavailable in this browser.',
      };
    }
    return { valid: true };
  } catch {
    return {
      valid: false,
      error: 'Unable to initialize HTML5 Canvas for local image processing.',
    };
  }
}
