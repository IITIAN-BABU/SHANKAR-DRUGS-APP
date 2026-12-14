import { sanitizeImageUrl, sanitizeText } from './sanitize';

const DEFAULT_ICON_SVG = '/icon.svg';
const DEFAULT_ICON_192 = '/pwa-192x192.png';
const DEFAULT_ICON_512 = '/pwa-512x512.png';
const DEFAULT_ICON_MASKABLE = '/pwa-maskable-512x512.png';
const DEFAULT_APPLE_TOUCH = '/apple-touch-icon.png';

let currentManifestBlobUrl: string | null = null;

function buildShortName(businessName: string): string {
  const trimmed = businessName.trim() || 'Shankar Drugs';
  if (trimmed.length <= 12) return trimmed;
  const compact = trimmed.replace(/\s+/g, '');
  return compact.slice(0, 12);
}

function inferImageMimeType(url: string): string {
  if (url.startsWith('data:image/png')) return 'image/png';
  if (url.startsWith('data:image/jpeg') || url.startsWith('data:image/jpg')) return 'image/jpeg';
  if (url.startsWith('data:image/webp')) return 'image/webp';
  const lower = url.toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/png';
}

function setOrCreateLink(selector: string, attrs: Record<string, string>) {
  if (typeof document === 'undefined') return;
  let link = document.head.querySelector(selector) as HTMLLinkElement | null;
  if (!link) {
    link = document.createElement('link');
    document.head.appendChild(link);
  }
  Object.entries(attrs).forEach(([k, v]) => {
    if (v) {
      link!.setAttribute(k, v);
    } else {
      link!.removeAttribute(k);
    }
  });
}

function setOrCreateMeta(name: string, content: string) {
  if (typeof document === 'undefined') return;
  let meta = document.head.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('name', name);
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', content);
}

/**
 * Generates an exact square PNG Data URL at the given size from a custom logo source
 * (used so iOS Safari apple-touch-icon and 192x192 manifest icons are always crisp PNGs).
 */
async function renderSquarePngIcon(src: string, size: number): Promise<string | null> {
  if (typeof document === 'undefined') return null;
  return new Promise((resolve) => {
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        const side = Math.min(img.width, img.height);
        const sx = Math.floor((img.width - side) / 2);
        const sy = Math.floor((img.height - side) / 2);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Dynamically synchronizes the browser favicon, apple-touch-icon, Apple Web App title,
 * and a live Blob-URL Web App Manifest (`manifest.json`) with the Admin-configured
 * App Logo and store name from Cloud Firestore.
 */
export async function syncDynamicPwaBranding(options: {
  businessName: string;
  tagline?: string;
  appLogoUrl?: string;
}): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  const origin = window.location.origin;
  const businessName = sanitizeText(options.businessName, 120) || 'Shankar Drugs';
  const tagline = sanitizeText(options.tagline, 160) || 'Wholesale Medical Store';
  const shortName = buildShortName(businessName);
  const customLogo = sanitizeImageUrl(options.appLogoUrl, 450_000);

  setOrCreateMeta('apple-mobile-web-app-title', shortName);

  // Update <link rel="icon"> and <link rel="apple-touch-icon">
  let png192DataUrl: string | null = null;
  let png180DataUrl: string | null = null;

  if (customLogo) {
    const mime = inferImageMimeType(customLogo);
    if (customLogo.startsWith('data:image/')) {
      [png192DataUrl, png180DataUrl] = await Promise.all([
        renderSquarePngIcon(customLogo, 192),
        renderSquarePngIcon(customLogo, 180),
      ]);
    }

    // Update standard favicon(s)
    document.head.querySelectorAll('link[rel="icon"]').forEach((node) => node.remove());
    setOrCreateLink('link[rel="icon"]', {
      rel: 'icon',
      type: png192DataUrl ? 'image/png' : mime,
      href: png192DataUrl || customLogo,
    });

    // iOS Safari requires PNG for apple-touch-icon
    setOrCreateLink('link[rel="apple-touch-icon"]', {
      rel: 'apple-touch-icon',
      sizes: '180x180',
      href: png180DataUrl || customLogo,
    });
  } else {
    // Restore crisp default Shankar Drugs icons
    document.head.querySelectorAll('link[rel="icon"]').forEach((node) => node.remove());
    const svgLink = document.createElement('link');
    svgLink.rel = 'icon';
    svgLink.type = 'image/svg+xml';
    svgLink.href = DEFAULT_ICON_SVG;
    document.head.appendChild(svgLink);

    const pngLink = document.createElement('link');
    pngLink.rel = 'icon';
    pngLink.type = 'image/png';
    pngLink.sizes = '192x192';
    pngLink.href = DEFAULT_ICON_192;
    document.head.appendChild(pngLink);

    setOrCreateLink('link[rel="apple-touch-icon"]', {
      rel: 'apple-touch-icon',
      sizes: '180x180',
      href: DEFAULT_APPLE_TOUCH,
    });
  }

  // Build Web App Manifest using absolute URLs so Blob URL manifest resolves cleanly in Chromium
  const customLogoAbsolute =
    customLogo && customLogo.startsWith('/') ? `${origin}${customLogo}` : customLogo;

  const icons = customLogoAbsolute
    ? [
        {
          src: png192DataUrl || customLogoAbsolute,
          sizes: '192x192',
          type: png192DataUrl ? 'image/png' : inferImageMimeType(customLogoAbsolute),
          purpose: 'any',
        },
        {
          src: customLogoAbsolute,
          sizes: '512x512',
          type: inferImageMimeType(customLogoAbsolute),
          purpose: 'any',
        },
      ]
    : [
        {
          src: `${origin}${DEFAULT_ICON_192}`,
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: `${origin}${DEFAULT_ICON_512}`,
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any',
        },
        {
          src: `${origin}${DEFAULT_ICON_MASKABLE}`,
          sizes: '512x512',
          type: 'image/png',
          purpose: 'maskable',
        },
      ];

  const manifestData = {
    id: `${origin}/`,
    name: `${businessName} — ${tagline}`,
    short_name: shortName,
    description: `${businessName} (${tagline}). Browse live medicine stock and send orders directly on WhatsApp.`,
    start_url: `${origin}/`,
    scope: `${origin}/`,
    display: 'standalone',
    theme_color: '#0F766E',
    background_color: '#F8FAFB',
    icons,
  };

  const blob = new Blob([JSON.stringify(manifestData)], { type: 'application/manifest+json' });
  const nextBlobUrl = URL.createObjectURL(blob);

  setOrCreateLink('link[rel="manifest"]', {
    rel: 'manifest',
    href: nextBlobUrl,
  });

  if (currentManifestBlobUrl) {
    URL.revokeObjectURL(currentManifestBlobUrl);
  }
  currentManifestBlobUrl = nextBlobUrl;
}
