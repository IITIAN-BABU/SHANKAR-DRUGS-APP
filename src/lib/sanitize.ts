export const ALLOWED_IMAGE_MIME_TYPES = new Set<string>([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const SAFE_DATA_IMAGE_REGEX =
  /^data:image\/(?:jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\s]+$/;

const SAFE_LOCAL_ASSET_PREFIXES = [
  '/src/assets/',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
  '/icon.svg',
];

const SAFE_ANCHOR_REGEX = /^#[a-zA-Z][a-zA-Z0-9_-]{0,63}$/;

/**
 * Strips null bytes, control characters, and raw HTML tags/angle brackets
 * to prevent XSS or malformed HTML injection, then trims and clamps length.
 */
export function sanitizeText(
  value: string | undefined | null,
  maxLength: number,
  options?: { multiline?: boolean },
): string {
  if (typeof value !== 'string') return '';
  let cleaned = value.replace(/\0/g, '');
  // Strip control characters (retain \n only when multiline is explicitly enabled)
  cleaned = options?.multiline
    ? cleaned.replace(/[\x01-\x09\x0B-\x1F\x7F]/g, '')
    : cleaned.replace(/[\x01-\x1F\x7F]/g, ' ');
  // Strip HTML tags and stray angle brackets
  cleaned = cleaned.replace(/<[^>]*>/g, '').replace(/[<>]/g, '');
  if (!options?.multiline) {
    cleaned = cleaned.replace(/\s+/g, ' ');
  }
  return cleaned.trim().slice(0, maxLength);
}

/**
 * Sanitizes customer and admin search queries cleanly.
 */
export function sanitizeSearchQuery(value: string, maxLength = 120): string {
  return sanitizeText(value, maxLength, { multiline: false });
}

/**
 * Validates that an image source is either:
 *  - a safe compressed JPEG/PNG/WebP base64 Data URL (blocks SVG/HTML data URLs)
 *  - a valid HTTPS URL (blocks javascript:, vbscript:, file:, http:)
 *  - a known built-in local app asset path (no traversal or protocol-relative //)
 * Returns the cleaned string, or empty string if invalid/unsafe.
 */
export function sanitizeImageUrl(
  raw: string | undefined | null,
  maxLength = 500_000,
): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > maxLength) return '';

  // 1. Safe raster Data URL (strictly JPEG, PNG, or WebP)
  if (trimmed.startsWith('data:')) {
    if (SAFE_DATA_IMAGE_REGEX.test(trimmed)) {
      return trimmed;
    }
    return '';
  }

  // 2. Built-in local asset paths (block // protocol-relative and .. traversal)
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('..')) {
    const isKnownAsset = SAFE_LOCAL_ASSET_PREFIXES.some(
      (prefix) => trimmed === prefix || trimmed.startsWith(prefix),
    );
    if (isKnownAsset) {
      return trimmed;
    }
    return '';
  }

  // 3. External HTTPS URL only
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Malformed URL
  }
  return '';
}

/**
 * Validates navigation/CTA/map links so only safe https:// URLs (or safe in-page #anchors)
 * are allowed. Explicitly blocks javascript:, data:, vbscript:, blob:, and file: schemes.
 */
export function sanitizeSafeHref(
  raw: string | undefined | null,
  options?: { allowAnchor?: boolean; maxLength?: number },
): string {
  if (typeof raw !== 'string') return '';
  const maxLen = options?.maxLength ?? 500;
  const trimmed = raw.trim().slice(0, maxLen);
  if (!trimmed) return '';

  if (options?.allowAnchor && SAFE_ANCHOR_REGEX.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Malformed URL
  }
  return '';
}

/**
 * Builds a strictly safe tel: URI containing only digits and optional leading +.
 */
export function sanitizeSafeTelHref(rawPhone: string | undefined | null): string {
  if (typeof rawPhone !== 'string') return '';
  const cleaned = rawPhone.replace(/[^0-9+]/g, '');
  const normalized = cleaned.startsWith('+')
    ? `+${cleaned.slice(1).replace(/\+/g, '')}`
    : cleaned.replace(/\+/g, '');
  return normalized.length >= 6 ? `tel:${normalized}` : '';
}

/**
 * Verifies real binary file header signatures (magic bytes) for JPEG, PNG, and WebP
 * so spoofed extensions or disguised scripts/SVGs are rejected before decoding.
 */
export async function hasValidImageMagicBytes(file: File): Promise<boolean> {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    return false;
  }
  try {
    const header = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    if (header.length < 12) return false;

    // JPEG: FF D8 FF
    const isJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    const isPng =
      header[0] === 0x89 &&
      header[1] === 0x50 &&
      header[2] === 0x4e &&
      header[3] === 0x47 &&
      header[4] === 0x0d &&
      header[5] === 0x0a &&
      header[6] === 0x1a &&
      header[7] === 0x0a;
    // WebP: RIFF....WEBP
    const isWebp =
      header[0] === 0x52 &&
      header[1] === 0x49 &&
      header[2] === 0x46 &&
      header[3] === 0x46 &&
      header[8] === 0x57 &&
      header[9] === 0x45 &&
      header[10] === 0x42 &&
      header[11] === 0x50;

    return isJpeg || isPng || isWebp;
  } catch {
    return false;
  }
}
