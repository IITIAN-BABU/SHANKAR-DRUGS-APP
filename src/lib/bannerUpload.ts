import { ALLOWED_IMAGE_MIME_TYPES, hasValidImageMagicBytes } from './sanitize';

const MAX_SOURCE_FILE_BYTES = 15 * 1024 * 1024; // 15 MB raw input cap

export interface CompressedBannerImage {
  dataUrl: string;
  sizeKb: number;
  width: number;
  height: number;
}

/**
 * Estimates binary size in KB from a base64 Data URL string.
 */
export function estimateDataUrlSizeKb(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return 0;
  const base64Len = dataUrl.length - (commaIdx + 1);
  return Math.max(1, Math.round((base64Len * 3) / 4 / 1024));
}

function loadFileAsImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read the selected image file. Please try a JPG, PNG, or WebP photo.'));
    };
    img.src = objectUrl;
  });
}

function renderResizedJpeg(
  img: HTMLImageElement,
  targetWidth: number,
  targetHeight: number,
  quality: number,
): string {
  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Your browser does not support HTML5 Canvas image compression.');
  }

  // Fill white behind transparent PNG/WebP so JPEG output has no dark artifacts
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Resizes and compresses a selected banner image on the client side via HTML5 Canvas
 * into a compact `data:image/jpeg;base64,...` string ready to store directly in Cloud Firestore
 * (no Firebase Storage required).
 *
 * Targets (Exact 16:9 Ratio, never cropped):
 * - Desktop: max 1600x900 px, under ~330 KB binary (~440k base64 chars)
 * - Mobile: max 1080x608 px, under ~250 KB binary (~340k base64 chars)
 */
export async function compressBannerImageToDataUrl(
  file: File,
  variant: 'desktop' | 'mobile',
): Promise<CompressedBannerImage> {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    throw new Error('Only JPG, PNG, and WebP images are supported.');
  }
  if (file.size > MAX_SOURCE_FILE_BYTES) {
    throw new Error('Selected image is too large (max 15 MB). Please choose a smaller photo.');
  }
  if (!(await hasValidImageMagicBytes(file))) {
    throw new Error('The selected file is not a valid JPG, PNG, or WebP image.');
  }

  const img = await loadFileAsImage(file);

  const maxWidth = variant === 'desktop' ? 1600 : 1080;
  const maxHeight = variant === 'desktop' ? 900 : 608;
  // Base64 adds ~33% overhead; keeping string <= 440k (desktop) / 340k (mobile)
  // keeps binary size cleanly under ~330 KB / ~255 KB and well inside Firestore's 1 MiB doc limit.
  const maxDataUrlChars = variant === 'desktop' ? 440_000 : 340_000;

  const baseScale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
  const scaleSteps = [1, 0.85, 0.72, 0.6];
  const qualitySteps = [0.8, 0.72, 0.64, 0.56, 0.48, 0.4];

  let bestDataUrl = '';
  let bestW = Math.max(1, Math.round(img.width * baseScale));
  let bestH = Math.max(1, Math.round(img.height * baseScale));

  for (const dimFactor of scaleSteps) {
    const w = Math.max(1, Math.round(img.width * baseScale * dimFactor));
    const h = Math.max(1, Math.round(img.height * baseScale * dimFactor));

    for (const q of qualitySteps) {
      const candidate = renderResizedJpeg(img, w, h, q);
      bestDataUrl = candidate;
      bestW = w;
      bestH = h;

      if (candidate.length <= maxDataUrlChars) {
        return {
          dataUrl: candidate,
          sizeKb: estimateDataUrlSizeKb(candidate),
          width: w,
          height: h,
        };
      }
    }
  }

  if (bestDataUrl.length > 480_000) {
    throw new Error(
      'This image could not be compressed under 350 KB. Please choose a simpler or smaller JPG/WebP image.',
    );
  }

  return {
    dataUrl: bestDataUrl,
    sizeKb: estimateDataUrlSizeKb(bestDataUrl),
    width: bestW,
    height: bestH,
  };
}

/**
 * Center-crops and resizes an uploaded App Logo to 512x512 (1:1 square) using HTML5 Canvas
 * and compresses it under ~250 KB (preserving PNG when compact, otherwise high-quality JPEG)
 * for direct storage in Cloud Firestore without Firebase Storage.
 */
export async function compressAppLogoToDataUrl(file: File): Promise<CompressedBannerImage> {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    throw new Error('Only PNG, JPG, and WebP images are supported for the App Logo.');
  }
  if (file.size > MAX_SOURCE_FILE_BYTES) {
    throw new Error('Selected logo is too large (max 15 MB). Please choose a smaller image.');
  }
  if (!(await hasValidImageMagicBytes(file))) {
    throw new Error('The selected file is not a valid PNG, JPG, or WebP image.');
  }

  const img = await loadFileAsImage(file);
  const size = 512;
  const maxDataUrlChars = 335_000; // ~245 KB binary

  // Center-crop source image to 1:1 square
  const side = Math.min(img.width, img.height);
  const sx = Math.floor((img.width - side) / 2);
  const sy = Math.floor((img.height - side) / 2);

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Your browser does not support HTML5 Canvas image compression.');
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Preserve crisp PNG if uploaded as PNG/WebP and stays compact under ~245 KB
  if (file.type === 'image/png' || file.type === 'image/webp') {
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
    const pngCandidate = canvas.toDataURL('image/png');
    if (pngCandidate.length <= maxDataUrlChars) {
      return {
        dataUrl: pngCandidate,
        sizeKb: estimateDataUrlSizeKb(pngCandidate),
        width: size,
        height: size,
      };
    }
  }

  // Otherwise render cleanly onto white background as compact high-quality JPEG
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, size, size);
  ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);

  const qualitySteps = [0.88, 0.8, 0.72, 0.64, 0.54, 0.44];
  let bestDataUrl = '';

  for (const q of qualitySteps) {
    const candidate = canvas.toDataURL('image/jpeg', q);
    bestDataUrl = candidate;
    if (candidate.length <= maxDataUrlChars) {
      return {
        dataUrl: candidate,
        sizeKb: estimateDataUrlSizeKb(candidate),
        width: size,
        height: size,
      };
    }
  }

  return {
    dataUrl: bestDataUrl,
    sizeKb: estimateDataUrlSizeKb(bestDataUrl),
    width: size,
    height: size,
  };
}
