import { Download, Menu, Phone, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import { FIELD_LIMITS } from '../lib/constants';
import { sanitizeImageUrl, sanitizeSafeTelHref } from '../lib/sanitize';
import type { AppView, StoreSettings } from '../types';
import { ShareStoreActions } from './ShareStoreActions';

interface NavbarProps {
  settings: StoreSettings;
  businessName: string;
  appLogoUrl?: string;
  view: AppView;
  cartItemCount: number;
  showInstallButton: boolean;
  onInstallClick: () => void;
  onNavigateView: (nextView: AppView, sectionId?: string) => void;
  onOpenCart: () => void;
}

export function Navbar({
  settings,
  businessName,
  appLogoUrl,
  view,
  cartItemCount,
  showInstallButton,
  onInstallClick,
  onNavigateView,
  onOpenCart,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSectionLink = (sectionId: string) => {
    setMobileMenuOpen(false);
    onNavigateView('store', sectionId);
  };

  const handleAdminClick = () => {
    setMobileMenuOpen(false);
    onNavigateView('admin');
  };

  const customLogo = sanitizeImageUrl(appLogoUrl, FIELD_LIMITS.appLogoUrl);
  const callHref =
    sanitizeSafeTelHref(settings.phoneNumber) ||
    sanitizeSafeTelHref(settings.whatsappNumber);

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-5 lg:gap-6">
        {/* Zone 1: Brand Wordmark (with optional Admin-uploaded square App Logo) */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleSectionLink('top');
          }}
          className="inline-flex items-center gap-2 font-display text-base sm:text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap min-w-0 shrink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700 rounded-sm"
        >
          {customLogo && (
            <img
              src={customLogo}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-lg object-cover border border-slate-200 shrink-0 bg-white"
            />
          )}
          <span className="truncate">{businessName}</span>
        </a>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-5 lg:gap-7 text-sm font-medium text-slate-600"
        >
          <a
            href="#announcements"
            onClick={(e) => {
              e.preventDefault();
              handleSectionLink('announcements');
            }}
            className="hover:text-teal-800 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Banners
          </a>
          <a
            href="#catalog"
            onClick={(e) => {
              e.preventDefault();
              handleSectionLink('catalog');
            }}
            className="hover:text-teal-800 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Medicines
          </a>
          <a
            href="#location"
            onClick={(e) => {
              e.preventDefault();
              handleSectionLink('location');
            }}
            className="hover:text-teal-800 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
          >
            Location
          </a>
          <a
            href="#/admin"
            onClick={(e) => {
              e.preventDefault();
              handleAdminClick();
            }}
            className={`transition-colors whitespace-nowrap shrink-0 hover:underline underline-offset-4 ${
              view === 'admin' ? 'text-teal-800 font-semibold' : 'hover:text-teal-800'
            }`}
          >
            Admin
          </a>
          {callHref && (
            <a
              href={callHref}
              title={`Call ${businessName} (${settings.phoneNumber || settings.whatsappNumber})`}
              aria-label={`Call ${businessName} now`}
              className="inline-flex items-center gap-1.5 px-2.5 lg:px-3 h-8 text-xs lg:text-sm font-semibold text-teal-800 bg-teal-50/90 hover:bg-teal-100 border border-teal-200/80 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              <Phone className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">Call Now</span>
              <span className="lg:hidden">Call</span>
            </a>
          )}
        </nav>

        {/* Zone 3: Unified [Install App | Share | Copy] Utility Group + Order List Action */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {view === 'store' ? (
            <div
              role="group"
              aria-label="Install and share store"
              className="inline-flex items-center gap-0.5 p-0.5 bg-slate-50 border border-slate-200/90 rounded-lg shrink-0"
            >
              {showInstallButton && (
                <>
                  <button
                    type="button"
                    onClick={onInstallClick}
                    aria-label={`Install ${businessName} App`}
                    className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 h-8 text-[11px] sm:text-xs font-semibold text-teal-900 bg-teal-50/90 hover:bg-teal-100 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                    <span className="hidden lg:inline">Install App</span>
                    <span className="lg:hidden">Install</span>
                  </button>
                  <span className="w-px h-4 bg-slate-200 shrink-0" aria-hidden="true" />
                </>
              )}
              <ShareStoreActions settings={settings} variant="header-inline" />
            </div>
          ) : (
            showInstallButton && (
              <button
                type="button"
                onClick={onInstallClick}
                aria-label={`Install ${businessName} App`}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 h-9 text-xs sm:text-sm font-medium text-teal-900 bg-teal-50/90 hover:bg-teal-100 border border-teal-200/90 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 cursor-pointer"
              >
                <Download className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Install App</span>
                <span className="sm:hidden">Install</span>
              </button>
            )
          )}

          {view === 'store' ? (
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={cartItemCount > 0 ? `Order List (${cartItemCount} items)` : 'Order List'}
              className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 h-9 text-xs sm:text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Order List</span>
              {cartItemCount > 0 && (
                <span className="font-mono tabular-nums text-teal-100">({cartItemCount})</span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleSectionLink('top')}
              className="px-3 sm:px-4 h-9 text-xs sm:text-sm font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 cursor-pointer"
            >
              View Storefront
            </button>
          )}

          {callHref && (
            <a
              href={callHref}
              title={`Call ${businessName}`}
              aria-label={`Call ${businessName} now`}
              className="md:hidden inline-flex items-center justify-center gap-1 w-9 sm:w-auto sm:px-2.5 h-9 text-xs font-semibold text-teal-800 bg-teal-50/90 hover:bg-teal-100 border border-teal-200/80 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              <Phone className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Call</span>
            </a>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-9 h-9 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors shrink-0 cursor-pointer"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile Navigation"
          className="md:hidden border-t border-slate-200 bg-white px-4 py-3 flex flex-col gap-1"
        >
          <button
            type="button"
            onClick={() => handleSectionLink('announcements')}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-slate-700 hover:text-teal-800 hover:bg-slate-50 rounded-lg transition-colors"
          >
            Banners
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('catalog')}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-slate-700 hover:text-teal-800 hover:bg-slate-50 rounded-lg transition-colors"
          >
            Medicines Catalog
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('location')}
            className="w-full text-left px-3 py-2.5 text-sm font-medium text-slate-700 hover:text-teal-800 hover:bg-slate-50 rounded-lg transition-colors"
          >
            Store Location &amp; Contact
          </button>
          {showInstallButton && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onInstallClick();
              }}
              className="w-full text-left px-3 py-2.5 text-sm font-semibold text-teal-800 hover:bg-teal-50 rounded-lg transition-colors inline-flex items-center gap-2"
            >
              <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
              Install {businessName} App
            </button>
          )}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={handleAdminClick}
              className={`w-full text-center px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                view === 'admin'
                  ? 'text-teal-800 bg-teal-50/70 border-teal-200'
                  : 'text-slate-700 bg-slate-50 hover:text-teal-800 hover:bg-slate-100 border-slate-200'
              }`}
            >
              Admin Panel
            </button>
            {callHref && (
              <a
                href={callHref}
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200/80 rounded-lg transition-colors whitespace-nowrap"
              >
                <Phone className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                Call Now
              </a>
            )}
          </div>
          {view === 'store' && <ShareStoreActions settings={settings} variant="drawer" />}
        </nav>
      )}
    </header>
  );
}
