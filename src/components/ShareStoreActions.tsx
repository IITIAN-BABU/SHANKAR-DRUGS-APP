import { Check, Link2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { StoreSettings } from '../types';
import { buildWebsiteShareWhatsAppUrl, getShareableStoreUrl } from '../lib/whatsapp';

interface ShareStoreActionsProps {
  settings: StoreSettings;
  variant: 'header-inline' | 'mobile-bar' | 'footer' | 'drawer';
}

function WhatsAppIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2m5.81 14.08c-.24.69-1.43 1.31-1.99 1.39-.51.08-1.15.11-1.86-.12-.43-.14-.98-.32-1.69-.63-2.98-1.29-4.92-4.29-5.07-4.49-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.59-.37.79-.37.2 0 .4 0 .57.01.18.01.43-.07.67.51.24.59.84 2.04.91 2.19.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.39-.45.52-.15.15-.3.31-.13.61.17.3.77 1.27 1.66 2.06 1.14 1.02 2.1 1.33 2.4 1.48.3.15.47.12.64-.07.17-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.5.22.57.34.08.13.08.73-.17 1.42Z" />
    </svg>
  );
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (!text) return false;

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to textarea copy fallback
    }
  }

  if (typeof document === 'undefined') return false;
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function ShareStoreActions({ settings, variant }: ShareStoreActionsProps) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const shareUrl = getShareableStoreUrl();
  const whatsappShareHref = buildWebsiteShareWhatsAppUrl(settings, shareUrl);

  const handleCopyLink = useCallback(async () => {
    const urlToCopy = getShareableStoreUrl();
    const ok = await copyTextToClipboard(urlToCopy);
    if (!ok) return;

    setCopied(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setCopied(false);
      timerRef.current = null;
    }, 2000);
  }, []);

  if (variant === 'header-inline') {
    return (
      <>
        <a
          href={whatsappShareHref}
          target="_blank"
          rel="noopener noreferrer"
          title="Share on WhatsApp"
          aria-label="Share on WhatsApp"
          className="inline-flex items-center justify-center gap-1.5 h-8 w-8 xl:w-auto xl:px-2.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          <WhatsAppIcon className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="hidden xl:inline">Share</span>
        </a>

        <button
          type="button"
          onClick={() => void handleCopyLink()}
          title={copied ? 'Link Copied' : 'Copy Link'}
          aria-label={copied ? 'Link Copied' : 'Copy Link'}
          className={`inline-flex items-center justify-center gap-1 h-8 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 cursor-pointer ${
            copied
              ? 'px-2 text-teal-800 bg-teal-50 font-semibold'
              : 'w-8 xl:w-auto xl:px-2.5 text-slate-600 hover:text-slate-900 hover:bg-white'
          }`}
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Link2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline">Copy</span>
            </>
          )}
        </button>
      </>
    );
  }

  if (variant === 'mobile-bar') {
    return (
      <>
        <a
          href={whatsappShareHref}
          target="_blank"
          rel="noopener noreferrer"
          title="Share on WhatsApp"
          aria-label="Share on WhatsApp"
          className="inline-flex items-center justify-center w-8 h-8 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 rounded-lg transition-colors shrink-0"
        >
          <WhatsAppIcon className="w-4 h-4 text-emerald-600 shrink-0" />
        </a>

        <button
          type="button"
          onClick={() => void handleCopyLink()}
          title={copied ? 'Link Copied' : 'Copy Link'}
          aria-label={copied ? 'Link Copied' : 'Copy Link'}
          className={`inline-flex items-center justify-center gap-1 h-8 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            copied
              ? 'px-2 text-teal-900 bg-teal-50 border-teal-200'
              : 'w-8 text-slate-600 bg-slate-50 hover:bg-slate-100 border-slate-200'
          }`}
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )}
        </button>
      </>
    );
  }

  if (variant === 'drawer') {
    return (
      <div className="pt-2 mt-1 border-t border-slate-100 grid grid-cols-2 gap-2">
        <a
          href={whatsappShareHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 rounded-lg transition-colors whitespace-nowrap"
        >
          <WhatsAppIcon className="w-4 h-4 text-emerald-600 shrink-0" />
          Share on WhatsApp
        </a>
        <button
          type="button"
          onClick={() => void handleCopyLink()}
          className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
            copied
              ? 'text-teal-900 bg-teal-50 border-teal-200'
              : 'text-slate-700 bg-slate-50 hover:bg-slate-100 border-slate-200'
          }`}
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
              Link Copied
            </>
          ) : (
            <>
              <Link2 className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />
              Copy Link
            </>
          )}
        </button>
      </div>
    );
  }

  // variant === 'footer'
  return (
    <div
      role="group"
      aria-label="Share website"
      className="inline-flex flex-wrap items-center gap-2"
    >
      <a
        href={whatsappShareHref}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50/80 hover:bg-emerald-100 border border-emerald-200/80 rounded-lg transition-colors whitespace-nowrap"
      >
        <WhatsAppIcon className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        Share on WhatsApp
      </a>

      <button
        type="button"
        onClick={() => void handleCopyLink()}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
          copied
            ? 'text-teal-900 bg-teal-50 border-teal-200'
            : 'text-slate-700 bg-slate-50 hover:bg-slate-100 border-slate-200'
        }`}
      >
        {copied ? (
          <>
            <Check className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
            Link Copied
          </>
        ) : (
          <>
            <Link2 className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
            Copy Link
          </>
        )}
      </button>
    </div>
  );
}
