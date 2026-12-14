import { ArrowRight, ChevronLeft, ChevronRight, PackageCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Banner, StoreSettings } from '../types';

interface BannerCarouselProps {
  banners: Banner[];
  settings: StoreSettings;
  loading: boolean;
}

function BannerVisual({
  src,
  alt,
  aspectClass,
  fallbackTitle,
}: {
  src: string;
  alt: string;
  aspectClass: string;
  fallbackTitle: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`w-full ${aspectClass} bg-gradient-to-br from-slate-100 via-teal-50/60 to-slate-100 flex flex-col items-center justify-center p-8 text-center`}
      >
        <PackageCheck className="w-10 h-10 text-teal-700 mb-3" aria-hidden="true" />
        <p className="font-display text-base font-semibold text-slate-800 max-w-md">
          {fallbackTitle}
        </p>
      </div>
    );
  }

  return (
    <div className={`w-full ${aspectClass} bg-slate-100 overflow-hidden`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover block"
      />
    </div>
  );
}

export function BannerCarousel({ banners, settings, loading }: BannerCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const count = banners.length;
  const safeIndex = count > 0 ? activeIndex % count : 0;
  const current = banners[safeIndex];

  useEffect(() => {
    if (count <= 1 || isPaused) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 7000);

    return () => window.clearInterval(timer);
  }, [count, isPaused]);

  const handlePrev = () => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev - 1 + count) % count);
  };

  const handleNext = () => {
    if (count <= 1) return;
    setActiveIndex((prev) => (prev + 1) % count);
  };

  if (loading && !current) {
    return (
      <section id="announcements" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-8">
        <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden animate-pulse">
          <div className="w-full aspect-[4/3] md:aspect-[21/8] bg-slate-200/70" />
          <div className="p-6 sm:p-8 space-y-3">
            <div className="h-4 w-56 bg-slate-200 rounded" />
            <div className="h-8 w-2/3 bg-slate-200 rounded" />
            <div className="h-4 w-1/2 bg-slate-100 rounded" />
          </div>
        </div>
      </section>
    );
  }

  if (!current) {
    return null;
  }

  const desktopSrc = current.desktopImageUrl || current.mobileImageUrl;
  const mobileSrc = current.mobileImageUrl || current.desktopImageUrl;
  const isExternalCta = current.ctaLink?.startsWith('http');

  return (
    <section
      id="announcements"
      aria-label="Store announcements and banners"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        {/* Clean full-bleed visuals — separate desktop & mobile framing with zero text overlay clutter */}
        <div className="hidden md:block">
          <BannerVisual
            src={desktopSrc}
            alt={current.title}
            aspectClass="aspect-[21/8] max-h-[430px]"
            fallbackTitle={current.title}
          />
        </div>
        <div className="block md:hidden">
          <BannerVisual
            src={mobileSrc}
            alt={current.title}
            aspectClass="aspect-[4/3]"
            fallbackTitle={current.title}
          />
        </div>

        {/* Clean editorial caption & carousel control strip seated below the photograph */}
        <div className="px-5 py-6 sm:px-8 sm:py-7 border-t border-slate-100 flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
          <div className="max-w-3xl space-y-2.5">
            <p className="text-xs sm:text-sm text-slate-500 font-medium">
              <span>{settings.tagline || 'Wholesale Medical Store'}</span>
              <span className="mx-2 text-slate-300" aria-hidden="true">
                ·
              </span>
              <span>
                {settings.address} ({settings.pinCode})
              </span>
              <span className="mx-2 text-slate-300" aria-hidden="true">
                ·
              </span>
              <span>Proprietor: {settings.ownerName}</span>
            </p>
            <h1 className="text-2xl sm:text-3xl lg:text-[2rem] font-bold tracking-tight text-slate-900 leading-tight">
              {current.title}
            </h1>
            {current.subtitle && (
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                {current.subtitle}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between lg:justify-end gap-4 shrink-0">
            {current.ctaLabel && current.ctaLink && (
              <a
                href={current.ctaLink}
                target={isExternalCta ? '_blank' : undefined}
                rel={isExternalCta ? 'noopener noreferrer' : undefined}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <span>{current.ctaLabel}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>
            )}

            {count > 1 && (
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs tabular-nums text-slate-500 mr-1">
                  {String(safeIndex + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
                </span>
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Previous banner"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Next banner"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
