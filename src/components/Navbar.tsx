import { Download, Menu, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import { FIELD_LIMITS } from '../lib/constants';
import { sanitizeImageUrl } from '../lib/sanitize';
import type { AppView } from '../types';

interface NavbarProps {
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

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand Wordmark (with optional Admin-uploaded square App Logo) */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleSectionLink('top');
          }}
          className="inline-flex items-center gap-2.5 font-display text-lg sm:text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700 rounded-sm"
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
          <span>{businessName}</span>
        </a>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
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
        </nav>

        {/* Zone 3: Install App Action + Primary Order List / Storefront Action */}
        <div className="flex items-center gap-2 shrink-0">
          {showInstallButton && (
            <button
              type="button"
              onClick={onInstallClick}
              aria-label={`Install ${businessName} App`}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-xs sm:text-sm font-medium text-teal-900 bg-teal-50/90 hover:bg-teal-100 border border-teal-200/90 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 cursor-pointer"
            >
              <Download className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Install App</span>
              <span className="sm:hidden">Install</span>
            </button>
          )}

          {view === 'store' ? (
            <button
              type="button"
              onClick={onOpenCart}
              className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Order List</span>
              <span className="sm:hidden">Order</span>
              {cartItemCount > 0 && (
                <span className="font-mono tabular-nums text-teal-100">({cartItemCount})</span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleSectionLink('top')}
              className="px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 cursor-pointer"
            >
              View Storefront
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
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
          <button
            type="button"
            onClick={handleAdminClick}
            className={`w-full text-left px-3 py-2.5 text-sm font-medium rounded-lg transition-colors ${
              view === 'admin'
                ? 'text-teal-800 bg-teal-50/70 font-semibold'
                : 'text-slate-700 hover:text-teal-800 hover:bg-slate-50'
            }`}
          >
            Owner Admin Panel
          </button>
        </nav>
      )}
    </header>
  );
}
