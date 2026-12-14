import { Download, MoreVertical, PlusSquare, Share, WifiOff, X } from 'lucide-react';
import { useEffect } from 'react';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import { FIELD_LIMITS } from '../lib/constants';
import { sanitizeImageUrl } from '../lib/sanitize';
import type { StoreSettings } from '../types';
import { ShareStoreActions } from './ShareStoreActions';

interface PWAInstallModalProps {
  open: boolean;
  isIOS: boolean;
  businessName: string;
  appLogoUrl?: string;
  onClose: () => void;
}

export function PWAInstallModal({
  open,
  isIOS,
  businessName,
  appLogoUrl,
  onClose,
}: PWAInstallModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const iconSrc = sanitizeImageUrl(appLogoUrl, FIELD_LIMITS.appLogoUrl) || '/pwa-192x192.png';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xl space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={iconSrc}
              alt={businessName}
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-xl border border-slate-200 object-cover shrink-0 bg-white"
            />
            <div className="min-w-0">
              <h3
                id="pwa-install-modal-title"
                className="text-base font-bold text-slate-900 truncate"
              >
                Install {businessName}
              </h3>
              <p className="text-xs text-slate-500">
                {isIOS ? 'Add to your iPhone / iPad Home Screen' : 'Quick 2-step installation'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close install instructions"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {isIOS ? (
          <ol className="space-y-3 text-sm text-slate-700">
            <li className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <span className="w-6 h-6 rounded-full bg-teal-700 text-white text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <div className="leading-snug">
                Tap the{' '}
                <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                  <Share className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                  Share
                </span>{' '}
                button in Safari&apos;s toolbar.
              </div>
            </li>
            <li className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <span className="w-6 h-6 rounded-full bg-teal-700 text-white text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <div className="leading-snug">
                Scroll down and select{' '}
                <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                  <PlusSquare className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                  Add to Home Screen
                </span>
                , then tap <strong>Add</strong>.
              </div>
            </li>
          </ol>
        ) : (
          <ol className="space-y-3 text-sm text-slate-700">
            <li className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <span className="w-6 h-6 rounded-full bg-teal-700 text-white text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <div className="leading-snug">
                Open your browser menu{' '}
                <span className="inline-flex items-center font-semibold text-slate-900">
                  (<MoreVertical className="w-3.5 h-3.5 text-teal-700 inline" aria-hidden="true" />)
                </span>{' '}
                or address bar install icon.
              </div>
            </li>
            <li className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
              <span className="w-6 h-6 rounded-full bg-teal-700 text-white text-xs font-bold inline-flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <div className="leading-snug">
                Tap <strong className="text-slate-900">Install app</strong> or{' '}
                <strong className="text-slate-900">Add to Home screen</strong> for instant one-tap
                access.
              </div>
            </li>
          </ol>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
        >
          Got it
        </button>
      </div>
    </div>
  );
}

interface MobileInstallPromptBarProps {
  visible: boolean;
  settings: StoreSettings;
  businessName: string;
  appLogoUrl?: string;
  onInstall: () => void;
  onDismiss: () => void;
}

export function MobileInstallPromptBar({
  visible,
  settings,
  businessName,
  appLogoUrl,
  onInstall,
  onDismiss,
}: MobileInstallPromptBarProps) {
  if (!visible) return null;

  const iconSrc = sanitizeImageUrl(appLogoUrl, FIELD_LIMITS.appLogoUrl) || '/pwa-192x192.png';

  return (
    <div
      role="region"
      aria-label={`Install ${businessName} App`}
      className="md:hidden fixed bottom-3 inset-x-3 z-40"
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-lg px-3 py-2.5 flex items-center gap-2">
        <img
          src={iconSrc}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="w-9 h-9 rounded-lg border border-slate-200 object-cover shrink-0 bg-white"
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-slate-900 truncate">
            {businessName}
          </p>
          <p className="text-[11px] text-slate-500 truncate">
            Install or share store
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onInstall}
            className="inline-flex items-center gap-1 px-2.5 h-8 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Install
          </button>
          <ShareStoreActions settings={settings} variant="mobile-bar" />
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss install banner"
            className="w-7 h-7 inline-flex items-center justify-center rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 inline-flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white shadow-md"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>Offline Mode — Showing cached view</span>
    </div>
  );
}
