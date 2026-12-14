import { PackageCheck } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { Banner, StoreSettings } from '../types';
import { sanitizeImageUrl, sanitizeSafeHref } from '../lib/sanitize';

interface BannerCarouselProps {
  banners: Banner[];
  settings: StoreSettings;
  loading: boolean;
}

const AUTO_SLIDE_INTERVAL_MS = 4000;
const SWIPE_THRESHOLD_PX = 45;

function BannerSlidePhoto({
  src,
  alt,
  aspectClass,
}: {
  src: string;
  alt: string;
  aspectClass: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`w-full ${aspectClass} bg-gradient-to-br from-slate-100 via-teal-50/60 to-slate-100 flex items-center justify-center p-8 select-none`}
      >
        <PackageCheck className="w-10 h-10 text-teal-700/70" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div className={`w-full ${aspectClass} bg-slate-50 overflow-hidden select-none flex items-center justify-center`}>
      <img
        src={src}
        alt={alt}
        draggable={false}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-contain block pointer-events-none select-none"
      />
    </div>
  );
}

export function BannerCarousel({ banners, settings, loading }: BannerCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoSlide, setAutoSlide] = useState<boolean>(settings.bannerAutoSlideDefault !== false);
  const [userOverrodeAutoSlide, setUserOverrodeAutoSlide] = useState(false);
  const [timerResetKey, setTimerResetKey] = useState(0);

  // Horizontal touch & mouse drag/swipe tracking
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const dragStartXRef = useRef<number | null>(null);
  const dragStartYRef = useRef<number | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);

  // Sync admin default auto-slide setting if visitor hasn't manually toggled it
  useEffect(() => {
    if (!userOverrodeAutoSlide) {
      setAutoSlide(settings.bannerAutoSlideDefault !== false);
    }
  }, [settings.bannerAutoSlideDefault, userOverrodeAutoSlide]);

  const count = banners.length;
  const safeIndex = count > 0 ? ((activeIndex % count) + count) % count : 0;
  const current = banners[safeIndex];

  // Smooth 4-second automatic transition when more than 1 active banner exists
  useEffect(() => {
    if (count <= 1 || !autoSlide || isDragging) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, AUTO_SLIDE_INTERVAL_MS);

    return () => window.clearInterval(timer);
  }, [count, autoSlide, isDragging, timerResetKey]);

  const goToSlide = (nextIdx: number) => {
    if (count <= 1) return;
    setActiveIndex(((nextIdx % count) + count) % count);
    setTimerResetKey((k) => k + 1);
  };

  const handleToggleAutoSlide = () => {
    setUserOverrodeAutoSlide(true);
    setAutoSlide((prev) => !prev);
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (count <= 1) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    // Allow clicks on optional CTA links/buttons inside the banner to work normally
    const target = e.target as HTMLElement | null;
    if (target?.closest('a, button')) return;

    activePointerIdRef.current = e.pointerId;
    dragStartXRef.current = e.clientX;
    dragStartYRef.current = e.clientY;
    setIsDragging(true);
    setDragOffsetPx(0);

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on unsupported devices
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDragging || activePointerIdRef.current !== e.pointerId) return;
    if (dragStartXRef.current === null || dragStartYRef.current === null) return;

    const deltaX = e.clientX - dragStartXRef.current;
    const deltaY = e.clientY - dragStartYRef.current;

    // On touch devices, let vertical scrolling win if user is clearly scrolling vertically
    if (e.pointerType === 'touch' && Math.abs(deltaY) > Math.abs(deltaX) && Math.abs(deltaX) < 12) {
      return;
    }

    const width = viewportRef.current?.clientWidth || 360;
    const maxOffset = width * 0.45;
    const clamped = Math.max(-maxOffset, Math.min(maxOffset, deltaX));
    setDragOffsetPx(clamped);
  };

  const finishDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isDragging || activePointerIdRef.current !== e.pointerId) return;

    const deltaX = dragOffsetPx;
    activePointerIdRef.current = null;
    dragStartXRef.current = null;
    dragStartYRef.current = null;
    setIsDragging(false);
    setDragOffsetPx(0);

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    if (Math.abs(deltaX) >= SWIPE_THRESHOLD_PX) {
      if (deltaX < 0) {
        goToSlide(safeIndex + 1);
      } else {
        goToSlide(safeIndex - 1);
      }
    }
  };

  if (loading && !current) {
    return (
      <section id="announcements" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-8">
        <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden animate-pulse">
          <div className="w-full aspect-video bg-slate-200/70" />
        </div>
      </section>
    );
  }

  if (!current) {
    return null;
  }

  // Resolve optional text strictly: if admin left text empty/cleared, render pure image only
  const hasExplicitSharedSettings =
    typeof settings.bannerTitle === 'string' ||
    typeof settings.bannerSubtitle === 'string' ||
    typeof settings.bannerCtaLabel === 'string' ||
    typeof settings.bannerCtaLink === 'string';

  const primaryBanner = banners[0] ?? current;

  const sharedTitle = hasExplicitSharedSettings
    ? (settings.bannerTitle ?? '').trim()
    : (primaryBanner.title || '').trim();
  const sharedSubtitle = hasExplicitSharedSettings
    ? (settings.bannerSubtitle ?? '').trim()
    : (primaryBanner.subtitle || '').trim();
  const sharedCtaLabel = hasExplicitSharedSettings
    ? (settings.bannerCtaLabel ?? '').trim()
    : (primaryBanner.ctaLabel || '').trim();
  const rawCtaLink = hasExplicitSharedSettings
    ? (settings.bannerCtaLink ?? '').trim()
    : (primaryBanner.ctaLink || '').trim();
  const sharedCtaLink = sanitizeSafeHref(rawCtaLink, { allowAnchor: true });

  const hasCta = Boolean(sharedCtaLabel && sharedCtaLink);
  const hasOptionalText = Boolean(sharedTitle || sharedSubtitle || hasCta);
  const isExternalCta = sharedCtaLink.startsWith('https://');

  return (
    <section
      id="announcements"
      aria-label="Store banners"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-8"
    >
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        {/* Clean full-bleed sliding viewport — zero arrows, natural touch/mouse swipe */}
        <div
          ref={viewportRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
          className={`relative w-full overflow-hidden touch-pan-y select-none ${
            count > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : ''
          }`}
        >
          <div
            className={`flex will-change-transform ${
              isDragging ? 'transition-none' : 'transition-transform duration-500 ease-out'
            }`}
            style={{
              transform: `translate3d(calc(-${safeIndex * 100}% + ${dragOffsetPx}px), 0, 0)`,
            }}
          >
            {banners.map((banner, idx) => {
              const safeDesktop = sanitizeImageUrl(banner.desktopImageUrl);
              const safeMobile = sanitizeImageUrl(banner.mobileImageUrl);
              const desktopSrc = safeDesktop || safeMobile;
              const mobileSrc = safeMobile || safeDesktop;
              const slideAlt = sharedTitle
                ? `${sharedTitle} — Slide ${idx + 1}`
                : `${settings.businessName} promotional banner ${idx + 1}`;
              return (
                <div key={banner.id} className="w-full shrink-0">
                  <div className="hidden md:block">
                    <BannerSlidePhoto
                      src={desktopSrc}
                      alt={slideAlt}
                      aspectClass="aspect-video"
                    />
                  </div>
                  <div className="block md:hidden">
                    <BannerSlidePhoto
                      src={mobileSrc}
                      alt={slideAlt}
                      aspectClass="aspect-video"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Natural overlay rendered ONLY when optional banner text/button was actually entered */}
          {hasOptionalText && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/45 to-transparent px-5 py-5 sm:px-8 sm:py-7">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="max-w-2xl space-y-1.5">
                  {sharedTitle && (
                    <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-white leading-tight drop-shadow-xs">
                      {sharedTitle}
                    </h1>
                  )}
                  {sharedSubtitle && (
                    <p className="text-xs sm:text-sm md:text-base text-slate-100/95 leading-relaxed max-w-xl">
                      {sharedSubtitle}
                    </p>
                  )}
                </div>

                {hasCta && (
                  <div className="pointer-events-auto shrink-0">
                    <a
                      href={sharedCtaLink}
                      target={isExternalCta ? '_blank' : undefined}
                      rel={isExternalCta ? 'noopener noreferrer' : undefined}
                      className="inline-flex items-center justify-center px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-teal-700 hover:bg-teal-600 rounded-lg transition-colors whitespace-nowrap shadow-sm"
                    >
                      {sharedCtaLabel}
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Minimal below-banner slide indicators + single-click Auto-Slide On/Off toggle (only when >1 banner) */}
        {count > 1 && (
          <div className="px-4 py-3 sm:px-6 bg-white border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Select banner slide"
              className="flex items-center gap-1.5"
            >
              {banners.map((banner, idx) => {
                const isActive = idx === safeIndex;
                return (
                  <button
                    key={banner.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`View banner ${idx + 1} of ${count}`}
                    onClick={() => goToSlide(idx)}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      isActive
                        ? 'w-7 bg-teal-700'
                        : 'w-2 bg-slate-200 hover:bg-slate-300'
                    }`}
                  />
                );
              })}
              <span className="ml-2 font-mono text-xs tabular-nums text-slate-400">
                {String(safeIndex + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
              </span>
            </div>

            <button
              type="button"
              aria-pressed={autoSlide}
              onClick={handleToggleAutoSlide}
              className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                autoSlide
                  ? 'bg-teal-50/70 border-teal-200/80 text-teal-900 hover:bg-teal-100/70'
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span
                aria-hidden="true"
                className={`relative inline-flex h-3.5 w-6 items-center rounded-full transition-colors ${
                  autoSlide ? 'bg-teal-700' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`inline-block h-2.5 w-2.5 transform rounded-full bg-white transition-transform ${
                    autoSlide ? 'translate-x-3' : 'translate-x-0.5'
                  }`}
                />
              </span>
              <span>Auto-Slide: {autoSlide ? 'On' : 'Off'}</span>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
