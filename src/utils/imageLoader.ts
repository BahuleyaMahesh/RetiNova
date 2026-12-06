import type { UploadedImageMeta } from '../types/analysis';
import { computeAspectRatioLabel } from './formatters';
import { validateImageDimensions, validateImageFile } from './imageValidation';

export interface LoadedImageBundle {
  meta: UploadedImageMeta;
  element: HTMLImageElement;
}

export async function loadAndValidateImageFile(file: File): Promise<LoadedImageBundle> {
  const fileCheck = validateImageFile(file);
  if (!fileCheck.valid) {
    throw new Error(fileCheck.error || 'Invalid image file.');
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.decoding = 'async';

      image.onload = () => {
        resolve(image);
      };

      image.onerror = () => {
        reject(
          new Error(
            `Unable to decode "${file.name}". The file may be corrupted, truncated, or not a valid JPG/PNG image.`
          )
        );
      };

      image.src = objectUrl;
    });

    const naturalWidth = img.naturalWidth;
    const naturalHeight = img.naturalHeight;

    const dimCheck = validateImageDimensions(naturalWidth, naturalHeight);
    if (!dimCheck.valid) {
      throw new Error(dimCheck.error || 'Invalid image dimensions.');
    }

    const meta: UploadedImageMeta = {
      file,
      objectUrl,
      filename: file.name,
      fileSizeBytes: file.size,
      mimeType: file.type || (file.name.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg'),
      naturalWidth,
      naturalHeight,
      aspectRatio: naturalWidth / naturalHeight,
      aspectRatioLabel: computeAspectRatioLabel(naturalWidth, naturalHeight),
      loadedAt: new Date().toISOString(),
    };

    return { meta, element: img };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}
