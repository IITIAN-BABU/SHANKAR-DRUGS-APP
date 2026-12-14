import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, doc, limit, onSnapshot, query, where } from 'firebase/firestore';
import { Lock, ShieldCheck } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { BannerCarousel } from './components/BannerCarousel';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MedicineCatalog } from './components/MedicineCatalog';
import { Navbar } from './components/Navbar';
import { OrderDrawer } from './components/OrderDrawer';
import {
  MobileInstallPromptBar,
  OfflineIndicator,
  PWAInstallModal,
} from './components/PWAInstallUI';
import { ShareStoreActions } from './components/ShareStoreActions';
import { StoreLocationSection } from './components/StoreLocationSection';
import { AdminPanel } from './components/admin/AdminPanel';
import { usePWAInstall } from './hooks/usePWAInstall';
import { DEFAULT_BANNERS, DEFAULT_STORE_SETTINGS, MAX_BANNERS } from './lib/constants';
import { auth, db } from './lib/firebase';
import { syncDynamicPwaBranding } from './lib/pwa';
import { sortBannersByOrder, sortMedicinesAlphabetically } from './lib/storeService';
import type { AppView, Banner, CartItem, Medicine, StoreSettings } from './types';

const CART_STORAGE_KEY = 'shankar_drugs_cart_v1';
const INSTALL_BANNER_DISMISSED_KEY = 'shankar_drugs_pwa_bar_dismissed_v1';

function getInitialView(): AppView {
  if (typeof window !== 'undefined') {
    const hash = window.location.hash.toLowerCase();
    if (hash === '#/admin' || hash === '#admin') {
      return 'admin';
    }
  }
  return 'store';
}

function loadSavedCartQuantities(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, number> = {};
    Object.entries(parsed).forEach(([id, val]) => {
      if (typeof val === 'number' && Number.isInteger(val) && val > 0 && val <= 9999) {
        clean[id] = val;
      }
    });
    return clean;
  } catch {
    return {};
  }
}

function ShankarDrugsApp() {
  const [view, setView] = useState<AppView>(getInitialView);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartQuantities, setCartQuantities] = useState<Record<string, number>>(
    loadSavedCartQuantities,
  );

  // Firebase Email/Password Auth state
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  // Cloud Firestore real-time state
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [loadingMedicines, setLoadingMedicines] = useState(true);
  const [firestoreBanners, setFirestoreBanners] = useState<Banner[]>([]);
  const [loadingBanners, setLoadingBanners] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  // PWA install prompt & modal state
  const { hasNativePrompt, isInstalled, isIOS, promptNativeInstall } = usePWAInstall();
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [mobileInstallDismissed, setMobileInstallDismissed] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(INSTALL_BANNER_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  // Sync URL hash changes (#/admin <-> storefront)
  useEffect(() => {
    const onHashChange = () => {
      const h = window.location.hash.toLowerCase();
      if (h === '#/admin' || h === '#admin') {
        setView('admin');
      } else if (view === 'admin' && h !== '#/admin' && h !== '#admin') {
        setView('store');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [view]);

  // Persist cart quantities locally
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartQuantities));
    } catch {
      // Ignore storage quota errors
    }
  }, [cartQuantities]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Real-time Store Settings listener
  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, 'storeSettings', 'main'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Partial<StoreSettings>;
          setSettings({
            ...DEFAULT_STORE_SETTINGS,
            ...data,
            latitude: typeof data.latitude === 'number' ? data.latitude : undefined,
            longitude: typeof data.longitude === 'number' ? data.longitude : undefined,
            locationLocked:
              typeof data.locationLocked === 'boolean' ? data.locationLocked : undefined,
            bannerAutoSlideDefault:
              typeof data.bannerAutoSlideDefault === 'boolean'
                ? data.bannerAutoSlideDefault
                : DEFAULT_STORE_SETTINGS.bannerAutoSlideDefault,
            bannerTitle: typeof data.bannerTitle === 'string' ? data.bannerTitle : undefined,
            bannerSubtitle:
              typeof data.bannerSubtitle === 'string' ? data.bannerSubtitle : undefined,
            bannerCtaLabel:
              typeof data.bannerCtaLabel === 'string' ? data.bannerCtaLabel : undefined,
            bannerCtaLink:
              typeof data.bannerCtaLink === 'string' ? data.bannerCtaLink : undefined,
            appLogoUrl: typeof data.appLogoUrl === 'string' ? data.appLogoUrl : undefined,
          });
        } else {
          setSettings(DEFAULT_STORE_SETTINGS);
        }
      },
      (error) => {
        console.error('Firestore storeSettings error:', error);
        setSyncError(
          'Could not read store settings from Cloud Firestore. Check your Firestore security rules allow public reads on storeSettings/main, medicines, and banners.',
        );
      },
    );
    return unsubscribe;
  }, []);

  // Real-time Medicines listener
  useEffect(() => {
    if (!authReady) return;
    const medQuery = user
      ? query(collection(db, 'medicines'), limit(500))
      : query(collection(db, 'medicines'), where('isPublic', '==', true), limit(500));

    const unsubscribe = onSnapshot(
      medQuery,
      (snapshot) => {
        const list: Medicine[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            name: String(d.name ?? ''),
            brand: String(d.brand ?? ''),
            salt: String(d.salt ?? ''),
            category: String(d.category ?? 'General'),
            packUnit: String(d.packUnit ?? 'Strip'),
            mrp: typeof d.mrp === 'number' ? d.mrp : undefined,
            inStock: Boolean(d.inStock),
            isPublic: d.isPublic !== false,
            isDemo: Boolean(d.isDemo) || docSnap.id.startsWith('demo_med_'),
            createdAt: d.createdAt,
            updatedAt: d.updatedAt,
          };
        });
        setMedicines(sortMedicinesAlphabetically(list));
        setLoadingMedicines(false);
        setSyncError(null);
      },
      (error) => {
        console.error('Firestore medicines error:', error);
        setLoadingMedicines(false);
        setSyncError(
          'Could not read medicines from Cloud Firestore. Ensure Firestore is enabled and public read rules are published.',
        );
      },
    );
    return unsubscribe;
  }, [authReady, user]);

  // Real-time Banners listener
  useEffect(() => {
    if (!authReady) return;
    const bannerQuery = user
      ? query(collection(db, 'banners'), limit(25))
      : query(collection(db, 'banners'), where('active', '==', true), limit(25));

    const unsubscribe = onSnapshot(
      bannerQuery,
      (snapshot) => {
        const list: Banner[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            title: String(d.title ?? ''),
            subtitle: String(d.subtitle ?? ''),
            desktopImageUrl: String(d.desktopImageUrl ?? ''),
            mobileImageUrl: String(d.mobileImageUrl ?? ''),
            ctaLabel: String(d.ctaLabel ?? ''),
            ctaLink: String(d.ctaLink ?? ''),
            active: d.active !== false,
            sortOrder: typeof d.sortOrder === 'number' ? d.sortOrder : 1,
            createdAt: d.createdAt,
            updatedAt: d.updatedAt,
          };
        });
        setFirestoreBanners(sortBannersByOrder(list));
        setLoadingBanners(false);
      },
      (error) => {
        console.error('Firestore banners error:', error);
        setLoadingBanners(false);
      },
    );
    return unsubscribe;
  }, [authReady, user]);

  // Update document title, favicon, apple-touch-icon, and dynamic Web App Manifest when settings change
  useEffect(() => {
    document.title = `${settings.businessName} — ${settings.tagline || 'Wholesale Medical Store'}`;
    void syncDynamicPwaBranding({
      businessName: settings.businessName,
      tagline: settings.tagline,
      appLogoUrl: settings.appLogoUrl,
    });
  }, [settings.businessName, settings.tagline, settings.appLogoUrl]);

  const handleInstallAppClick = useCallback(async () => {
    if (isInstalled) return;
    if (hasNativePrompt) {
      const result = await promptNativeInstall();
      if (result === 'accepted') {
        setMobileInstallDismissed(true);
        return;
      }
      if (result === 'dismissed') {
        return;
      }
    }
    // iOS Safari (or browsers where native beforeinstallprompt is unavailable): show 2-step modal
    setInstallModalOpen(true);
  }, [isInstalled, hasNativePrompt, promptNativeInstall]);

  const handleDismissMobileInstallBar = useCallback(() => {
    setMobileInstallDismissed(true);
    try {
      window.sessionStorage.setItem(INSTALL_BANNER_DISMISSED_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Build active cart items from live in-stock medicines
  const cartMap = useMemo(() => {
    const map: Record<string, CartItem> = {};
    medicines.forEach((med) => {
      const qty = cartQuantities[med.id];
      if (med.inStock && qty && qty > 0) {
        map[med.id] = { medicine: med, quantity: qty };
      }
    });
    return map;
  }, [medicines, cartQuantities]);

  const cartItems = useMemo(() => Object.values(cartMap), [cartMap]);
  const cartTotalCount = useMemo(
    () => cartItems.reduce((acc, item) => acc + item.quantity, 0),
    [cartItems],
  );

  // Active banners for storefront (capped at MAX_BANNERS = 6; falls back to built-in banners when DB has none active)
  const storefrontBanners = useMemo(() => {
    const active = firestoreBanners.filter((b) => b.active).slice(0, MAX_BANNERS);
    return active.length > 0 ? active : DEFAULT_BANNERS;
  }, [firestoreBanners]);

  const handleAddToCart = useCallback((medicine: Medicine) => {
    if (!medicine.inStock) return;
    setCartQuantities((prev) => ({
      ...prev,
      [medicine.id]: (prev[medicine.id] ?? 0) + 1,
    }));
  }, []);

  const handleUpdateQty = useCallback((medicineId: string, nextQty: number) => {
    setCartQuantities((prev) => {
      if (nextQty <= 0) {
        const next = { ...prev };
        delete next[medicineId];
        return next;
      }
      return {
        ...prev,
        [medicineId]: Math.min(9999, nextQty),
      };
    });
  }, []);

  const handleRemoveItem = useCallback((medicineId: string) => {
    setCartQuantities((prev) => {
      const next = { ...prev };
      delete next[medicineId];
      return next;
    });
  }, []);

  const handleClearCart = useCallback(() => {
    setCartQuantities({});
  }, []);

  const handleNavigateView = useCallback((nextView: AppView, sectionId?: string) => {
    setView(nextView);
    if (nextView === 'admin') {
      window.history.replaceState(null, '', '#/admin');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (window.location.hash === '#/admin' || window.location.hash === '#admin') {
      window.history.replaceState(null, '', sectionId && sectionId !== 'top' ? `#${sectionId}` : '#');
    }

    window.setTimeout(() => {
      if (!sectionId || sectionId === 'top') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        const el = document.getElementById(sectionId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    }, 30);
  }, []);

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#F8FAFB] text-slate-900">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <Navbar
        settings={settings}
        businessName={settings.businessName}
        appLogoUrl={settings.appLogoUrl}
        view={view}
        cartItemCount={cartTotalCount}
        showInstallButton={!isInstalled}
        onInstallClick={() => void handleInstallAppClick()}
        onNavigateView={handleNavigateView}
        onOpenCart={() => setCartOpen(true)}
      />

      {syncError && (
        <div
          role="alert"
          className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4"
        >
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
            {syncError}
          </div>
        </div>
      )}

      {view === 'admin' ? (
        <div className="flex-1">
          <AdminPanel
            user={user}
            authReady={authReady}
            settings={settings}
            medicines={medicines}
            banners={firestoreBanners}
            loadingMedicines={loadingMedicines}
            loadingBanners={loadingBanners}
          />
        </div>
      ) : (
        <main className="flex-1">
          <BannerCarousel
            banners={storefrontBanners}
            settings={settings}
            loading={loadingBanners && firestoreBanners.length === 0}
          />

          <MedicineCatalog
            medicines={medicines}
            loading={loadingMedicines}
            settings={settings}
            cart={cartMap}
            onAddToCart={handleAddToCart}
            onUpdateQty={handleUpdateQty}
            onOpenAdmin={() => handleNavigateView('admin')}
          />

          <StoreLocationSection settings={settings} />
        </main>
      )}

      {/* Clean Minimal Footer */}
      <footer className="mt-auto border-t border-slate-200/80 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs sm:text-sm text-slate-500">
          <div className="space-y-1">
            <p className="font-semibold text-slate-900">
              {settings.businessName} · {settings.tagline || 'Wholesale Medical Store'}
            </p>
            <p>
              Proprietor: {settings.ownerName} · {settings.address} ({settings.pinCode})
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 sm:gap-4">
            {view === 'store' && <ShareStoreActions settings={settings} variant="footer" />}

            {view === 'admin' ? (
              <button
                type="button"
                onClick={() => handleNavigateView('store', 'top')}
                className="text-slate-600 hover:text-teal-800 hover:underline underline-offset-4 transition-colors cursor-pointer"
              >
                Back to Storefront
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleNavigateView('admin')}
                className="inline-flex items-center gap-1.5 text-slate-600 hover:text-teal-800 hover:underline underline-offset-4 transition-colors cursor-pointer"
              >
                {user ? (
                  <>
                    <ShieldCheck className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                    Owner Admin Panel
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    Owner Admin Login
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </footer>

      <OrderDrawer
        open={cartOpen}
        items={cartItems}
        settings={settings}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
      />

      <MobileInstallPromptBar
        visible={view === 'store' && !isInstalled && !mobileInstallDismissed && !cartOpen}
        settings={settings}
        businessName={settings.businessName}
        appLogoUrl={settings.appLogoUrl}
        onInstall={() => void handleInstallAppClick()}
        onDismiss={handleDismissMobileInstallBar}
      />

      <PWAInstallModal
        open={installModalOpen}
        isIOS={isIOS}
        businessName={settings.businessName}
        appLogoUrl={settings.appLogoUrl}
        onClose={() => setInstallModalOpen(false)}
      />

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ShankarDrugsApp />
    </ErrorBoundary>
  );
}
