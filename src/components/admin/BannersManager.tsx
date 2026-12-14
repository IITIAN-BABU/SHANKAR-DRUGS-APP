import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  Loader2,
  Monitor,
  Plus,
  RefreshCw,
  Smartphone,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import type { Banner, StoreSettings } from '../../types';
import { compressBannerImageToDataUrl, estimateDataUrlSizeKb } from '../../lib/bannerUpload';
import {
  DEFAULT_BANNERS,
  FIELD_LIMITS,
  GENERATED_BANNER_ASSETS,
  MAX_BANNERS,
} from '../../lib/constants';
import { sanitizeImageUrl } from '../../lib/sanitize';
import {
  createBanner,
  deleteBanner,
  saveStoreSettings,
  seedStarterBanners,
  toggleBannerActive,
  updateBanner,
  updateSharedBannerText,
} from '../../lib/storeService';

interface BannersManagerProps {
  banners: Banner[];
  loading: boolean;
  settings: StoreSettings;
}

interface SharedTextFormState {
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaLink: string;
}

interface BannerImageFormState {
  desktopImageUrl: string;
  mobileImageUrl: string;
  sortOrder: string;
  active: boolean;
}

const EMPTY_IMAGE_FORM: BannerImageFormState = {
  desktopImageUrl: '',
  mobileImageUrl: '',
  sortOrder: '1',
  active: true,
};

const EMPTY_SHARED_TEXT_FORM: SharedTextFormState = {
  title: '',
  subtitle: '',
  ctaLabel: '',
  ctaLink: '',
};

export function BannersManager({ banners, loading, settings }: BannersManagerProps) {
  // Optional shared banner text editor state
  const [showSharedTextForm, setShowSharedTextForm] = useState(false);
  const [sharedForm, setSharedForm] = useState<SharedTextFormState>(EMPTY_SHARED_TEXT_FORM);
  const [savingSharedText, setSavingSharedText] = useState(false);

  // Add / Replace banner slide image form state
  const [showImageForm, setShowImageForm] = useState(false);
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [showOptionalInlineText, setShowOptionalInlineText] = useState(false);
  const [inlineOptionalText, setInlineOptionalText] =
    useState<SharedTextFormState>(EMPTY_SHARED_TEXT_FORM);
  const [imageForm, setImageForm] = useState<BannerImageFormState>(EMPTY_IMAGE_FORM);
  const [uploadingVariant, setUploadingVariant] = useState<'desktop' | 'mobile' | null>(null);

  // General action states
  const [saving, setSaving] = useState(false);
  const [savingAutoSlide, setSavingAutoSlide] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const isAtBannerLimit = banners.length >= MAX_BANNERS;
  const autoSlideDefaultEnabled = settings.bannerAutoSlideDefault !== false;

  // Strictly resolve currently configured optional shared text (never auto-inject defaults onto user uploads)
  const hasExplicitSharedSettings =
    typeof settings.bannerTitle === 'string' ||
    typeof settings.bannerSubtitle === 'string' ||
    typeof settings.bannerCtaLabel === 'string' ||
    typeof settings.bannerCtaLink === 'string';

  const activeSharedText: SharedTextFormState = hasExplicitSharedSettings
    ? {
        title: (settings.bannerTitle ?? '').trim(),
        subtitle: (settings.bannerSubtitle ?? '').trim(),
        ctaLabel: (settings.bannerCtaLabel ?? '').trim(),
        ctaLink: (settings.bannerCtaLink ?? '').trim(),
      }
    : banners.length > 0
      ? {
          title: (banners[0].title || '').trim(),
          subtitle: (banners[0].subtitle || '').trim(),
          ctaLabel: (banners[0].ctaLabel || '').trim(),
          ctaLink: (banners[0].ctaLink || '').trim(),
        }
      : EMPTY_SHARED_TEXT_FORM;

  const hasAnySharedText = Boolean(
    activeSharedText.title ||
      activeSharedText.subtitle ||
      (activeSharedText.ctaLabel && activeSharedText.ctaLink),
  );

  const openSharedTextEditor = () => {
    setShowImageForm(false);
    setEditingBannerId(null);
    setSharedForm({ ...activeSharedText });
    setFeedback(null);
    setShowSharedTextForm(true);
  };

  const closeSharedTextEditor = () => {
    setShowSharedTextForm(false);
  };

  const handleSaveSharedText = async (e: FormEvent) => {
    e.preventDefault();
    if (savingSharedText) return;
    setFeedback(null);
    setSavingSharedText(true);
    try {
      await updateSharedBannerText(settings, banners, sharedForm);
      const savedHasText = Boolean(
        sharedForm.title.trim() ||
          sharedForm.subtitle.trim() ||
          (sharedForm.ctaLabel.trim() && sharedForm.ctaLink.trim()),
      );
      setShowSharedTextForm(false);
      setFeedback({
        type: 'success',
        text: savedHasText
          ? 'Saved optional shared banner text across your banners.'
          : 'Cleared banner text. Your homepage now displays pure full-bleed banner images.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update shared banner text.',
      });
    } finally {
      setSavingSharedText(false);
    }
  };

  const handleClearSharedText = async () => {
    if (savingSharedText) return;
    setFeedback(null);
    setSavingSharedText(true);
    try {
      await updateSharedBannerText(settings, banners, EMPTY_SHARED_TEXT_FORM);
      setShowSharedTextForm(false);
      setFeedback({
        type: 'success',
        text: 'Cleared all optional banner text. Storefront banners now display clean images only.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to clear banner text.',
      });
    } finally {
      setSavingSharedText(false);
    }
  };

  const openAddBanner = () => {
    if (isAtBannerLimit) {
      setFeedback({
        type: 'error',
        text: `Maximum limit of ${MAX_BANNERS} banners reached. Replace an existing banner image or delete one first.`,
      });
      return;
    }

    // Always start completely fresh — image is the only required field
    setShowSharedTextForm(false);
    setEditingBannerId(null);
    setShowOptionalInlineText(false);
    setInlineOptionalText(EMPTY_SHARED_TEXT_FORM);
    setImageForm({
      desktopImageUrl: '',
      mobileImageUrl: '',
      sortOrder: String(banners.length + 1),
      active: true,
    });
    setFeedback(null);
    setShowImageForm(true);
  };

  const openReplaceBannerImage = (banner: Banner) => {
    setShowSharedTextForm(false);
    setEditingBannerId(banner.id);
    setShowOptionalInlineText(false);
    setInlineOptionalText(EMPTY_SHARED_TEXT_FORM);
    setImageForm({
      desktopImageUrl: banner.desktopImageUrl,
      mobileImageUrl: banner.mobileImageUrl,
      sortOrder: String(banner.sortOrder ?? 1),
      active: banner.active,
    });
    setFeedback(null);
    setShowImageForm(true);
  };

  const closeImageForm = () => {
    setShowImageForm(false);
    setEditingBannerId(null);
    setShowOptionalInlineText(false);
    setInlineOptionalText(EMPTY_SHARED_TEXT_FORM);
    setImageForm(EMPTY_IMAGE_FORM);
  };

  const handleFileUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    variant: 'desktop' | 'mobile',
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploadingVariant(variant);
    setFeedback(null);
    try {
      const compressed = await compressBannerImageToDataUrl(file, variant);
      setImageForm((prev) => ({
        ...prev,
        desktopImageUrl: variant === 'desktop' ? compressed.dataUrl : prev.desktopImageUrl,
        mobileImageUrl: variant === 'mobile' ? compressed.dataUrl : prev.mobileImageUrl,
      }));
      setFeedback({
        type: 'success',
        text: `${variant === 'desktop' ? 'Desktop' : 'Phone / Mobile'} image compressed cleanly (${compressed.width}×${compressed.height} px · ~${compressed.sizeKb} KB). Click "Upload Banner" below to save to Firestore.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to process banner image.',
      });
    } finally {
      setUploadingVariant(null);
    }
  };

  const handleSubmitImageForm = async (e: FormEvent) => {
    e.preventDefault();
    if (saving || uploadingVariant !== null) return;
    setFeedback(null);

    if (!editingBannerId && banners.length >= MAX_BANNERS) {
      setFeedback({
        type: 'error',
        text: `Maximum limit of ${MAX_BANNERS} banners reached. Delete or replace an existing banner first.`,
      });
      return;
    }

    const desktopUrl = imageForm.desktopImageUrl.trim();
    const mobileUrl = imageForm.mobileImageUrl.trim();

    if (!desktopUrl && !mobileUrl) {
      setFeedback({
        type: 'error',
        text: 'Please select a banner image (or paste an image URL) to continue.',
      });
      return;
    }

    // Only apply optional inline text if the admin actively typed something into it;
    // otherwise reuse whatever optional shared text is currently set (blank if none)
    const inlineHasText = Boolean(
      inlineOptionalText.title.trim() ||
        inlineOptionalText.subtitle.trim() ||
        inlineOptionalText.ctaLabel.trim() ||
        inlineOptionalText.ctaLink.trim(),
    );
    const textToApply = showOptionalInlineText && inlineHasText ? inlineOptionalText : activeSharedText;

    setSaving(true);
    try {
      const payload = {
        title: textToApply.title,
        subtitle: textToApply.subtitle,
        desktopImageUrl: desktopUrl,
        mobileImageUrl: mobileUrl,
        ctaLabel: textToApply.ctaLabel,
        ctaLink: textToApply.ctaLink,
        active: imageForm.active,
        sortOrder: Number(imageForm.sortOrder) || 1,
      };

      if (editingBannerId) {
        await updateBanner(editingBannerId, payload);
        setFeedback({ type: 'success', text: 'Updated banner slide image successfully.' });
      } else {
        await createBanner(payload);
        if (showOptionalInlineText && inlineHasText) {
          await saveStoreSettings({
            ...settings,
            bannerTitle: inlineOptionalText.title.trim(),
            bannerSubtitle: inlineOptionalText.subtitle.trim(),
            bannerCtaLabel: inlineOptionalText.ctaLabel.trim(),
            bannerCtaLink: inlineOptionalText.ctaLink.trim(),
          });
        }
        const nextSlotNum = banners.length + 1;
        setFeedback({
          type: 'success',
          text: `Banner Slide #${nextSlotNum} (${nextSlotNum}/${MAX_BANNERS}) saved and live on the homepage.`,
        });
      }

      closeImageForm();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save banner.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAutoSlideDefault = async () => {
    if (savingAutoSlide) return;
    const nextValue = !autoSlideDefaultEnabled;
    setSavingAutoSlide(true);
    setFeedback(null);
    try {
      await saveStoreSettings({
        ...settings,
        bannerAutoSlideDefault: nextValue,
      });
      setFeedback({
        type: 'success',
        text: `Homepage banner auto-slide default set to ${nextValue ? 'On (every 4 seconds)' : 'Off'}. Visitors can still toggle it anytime below the banner.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update auto-slide default.',
      });
    } finally {
      setSavingAutoSlide(false);
    }
  };

  const handleToggleActive = async (banner: Banner) => {
    if (busyId) return;
    setBusyId(banner.id);
    setFeedback(null);
    try {
      await toggleBannerActive(banner.id, !banner.active);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to toggle banner status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (banner: Banner, slotIndex: number) => {
    if (busyId) return;
    setBusyId(banner.id);
    setFeedback(null);
    try {
      await deleteBanner(banner.id);
      setConfirmDeleteId(null);
      setFeedback({ type: 'success', text: `Deleted Banner Slide #${slotIndex + 1}.` });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to delete banner.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSeedBanners = async () => {
    if (saving) return;
    setSaving(true);
    setFeedback(null);
    try {
      await seedStarterBanners();
      await saveStoreSettings({
        ...settings,
        bannerTitle: DEFAULT_BANNERS[0].title,
        bannerSubtitle: DEFAULT_BANNERS[0].subtitle,
        bannerCtaLabel: DEFAULT_BANNERS[0].ctaLabel,
        bannerCtaLink: DEFAULT_BANNERS[0].ctaLink,
      });
      setFeedback({
        type: 'success',
        text: 'Loaded the 2 starter desktop & mobile banners into Firestore.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to seed starter banners.',
      });
    } finally {
      setSaving(false);
    }
  };

  const isUploading = uploadingVariant !== null;
  const safeDesktopPreview = sanitizeImageUrl(
    imageForm.desktopImageUrl,
    FIELD_LIMITS.bannerImageUrl,
  );
  const safeMobilePreview = sanitizeImageUrl(
    imageForm.mobileImageUrl,
    FIELD_LIMITS.bannerImageUrl,
  );

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <h2 className="text-base font-bold text-slate-900">Homepage Promotional Banners</h2>
            <span
              className={`text-xs font-mono font-semibold tabular-nums ${
                isAtBannerLimit ? 'text-amber-800' : 'text-teal-800'
              }`}
            >
              Banners: {banners.length} / {MAX_BANNERS}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload up to {MAX_BANNERS} banner images — only an image is required; all text fields
            are 100% optional. Active slides auto-slide every 4 seconds and support swipe.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={savingAutoSlide}
            aria-pressed={autoSlideDefaultEnabled}
            onClick={() => void handleToggleAutoSlideDefault()}
            className={`inline-flex items-center gap-2 px-3.5 h-10 text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer ${
              autoSlideDefaultEnabled
                ? 'bg-teal-50 border-teal-200 text-teal-900 hover:bg-teal-100'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <span
              aria-hidden="true"
              className={`relative inline-flex h-4 w-7 items-center rounded-full transition-colors ${
                autoSlideDefaultEnabled ? 'bg-teal-700' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-3 w-3 transform rounded-full bg-white transition-transform ${
                  autoSlideDefaultEnabled ? 'translate-x-3.5' : 'translate-x-0.5'
                }`}
              />
            </span>
            <span>Default Auto-Slide: {autoSlideDefaultEnabled ? 'On' : 'Off'}</span>
          </button>

          {banners.length === 0 && !loading && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSeedBanners()}
              className="inline-flex items-center gap-2 px-4 h-10 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer"
            >
              <ImagePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
              Save Default Banners
            </button>
          )}

          <button
            type="button"
            disabled={isAtBannerLimit}
            onClick={openAddBanner}
            title={
              isAtBannerLimit
                ? `Maximum of ${MAX_BANNERS} banners reached. Replace or delete an existing banner first.`
                : 'Upload a new banner image'
            }
            className="inline-flex items-center gap-2 px-4 h-10 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            {isAtBannerLimit ? `Limit Reached (${MAX_BANNERS}/${MAX_BANNERS})` : 'Add Banner'}
          </button>
        </div>
      </div>

      {isAtBannerLimit && !showImageForm && (
        <div
          role="status"
          className="p-3.5 bg-amber-50/90 border border-amber-200 rounded-lg text-xs text-amber-950 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            You have reached the maximum of <strong>{MAX_BANNERS} banners</strong> (Banners:{' '}
            {banners.length} / {MAX_BANNERS}). Use <strong>Replace Image</strong> on an existing
            slide, or delete one to upload a new banner.
          </span>
        </div>
      )}

      {/* Admin-Only Compact Banner Size Guide */}
      <div className="bg-slate-50/90 border border-slate-200/80 rounded-xl p-4 sm:px-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2.5 border-b border-slate-200/70">
          <h3 className="text-xs font-semibold text-slate-900">
            Banner Size Guide (Admin Reference)
          </h3>
          <span className="text-[11px] text-slate-500">
            Keep files lightweight:{' '}
            <strong className="font-medium text-slate-700">200–500 KB</strong> (JPG / WebP)
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 text-xs">
          <div className="flex items-start gap-2.5">
            <Monitor className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" aria-hidden="true" />
            <div className="text-slate-600 leading-relaxed">
              <span className="font-semibold text-slate-900">Laptop / Desktop Banner:</span>{' '}
              <span className="font-mono font-semibold text-slate-900">1600 × 900 px</span> (Exact{' '}
              <span className="font-mono text-slate-800">16:9</span> Ratio). Zero cropping on
              laptop &amp; desktop screens.
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Smartphone className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" aria-hidden="true" />
            <div className="text-slate-600 leading-relaxed">
              <span className="font-semibold text-slate-900">Phone / Mobile Banner:</span>{' '}
              <span className="font-mono font-semibold text-slate-900">1080 × 608 px</span> (Exact{' '}
              <span className="font-mono text-slate-800">16:9</span> Ratio). Falls back to Desktop
              banner if left blank.
            </div>
          </div>
        </div>
      </div>

      {/* Optional Shared Banner Text Card */}
      <div className="bg-white border border-slate-200/80 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Type className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
              <h3 className="text-sm font-bold text-slate-900">Shared Banner Text</h3>
              <span className="text-[11px] font-medium text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">
                100% Optional
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Leave blank to show clean full-bleed banner images with zero text overlay, or add
              optional shared text once to apply across all slides.
            </p>
          </div>

          {!showSharedTextForm && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {hasAnySharedText && (
                <button
                  type="button"
                  disabled={savingSharedText}
                  onClick={() => void handleClearSharedText()}
                  className="inline-flex items-center gap-1.5 px-3 h-9 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer"
                >
                  Clear Text
                </button>
              )}
              <button
                type="button"
                onClick={openSharedTextEditor}
                className="inline-flex items-center gap-1.5 px-3.5 h-9 text-xs font-semibold text-teal-900 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                {hasAnySharedText ? 'Edit Shared Banner Text' : 'Add Optional Banner Text'}
              </button>
            </div>
          )}
        </div>

        {showSharedTextForm ? (
          <form
            onSubmit={handleSaveSharedText}
            noValidate
            className="mt-4 pt-4 border-t border-slate-100 space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label
                  htmlFor="shared-banner-title"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Banner Headline (Optional)
                </label>
                <input
                  id="shared-banner-title"
                  type="text"
                  maxLength={FIELD_LIMITS.bannerTitle}
                  value={sharedForm.title}
                  onChange={(e) => setSharedForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="Leave blank for image-only banners..."
                  className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="shared-banner-subtitle"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Supporting Tagline / Subtitle (Optional)
                </label>
                <textarea
                  id="shared-banner-subtitle"
                  rows={2}
                  maxLength={FIELD_LIMITS.bannerSubtitle}
                  value={sharedForm.subtitle}
                  onChange={(e) => setSharedForm((f) => ({ ...f, subtitle: e.target.value }))}
                  placeholder="Optional short notice..."
                  className="w-full p-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600 resize-none"
                />
              </div>

              <div>
                <label
                  htmlFor="shared-banner-cta-label"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Action Button Label (Optional)
                </label>
                <input
                  id="shared-banner-cta-label"
                  type="text"
                  maxLength={FIELD_LIMITS.bannerCtaLabel}
                  value={sharedForm.ctaLabel}
                  onChange={(e) => setSharedForm((f) => ({ ...f, ctaLabel: e.target.value }))}
                  placeholder="e.g., Browse Medicines"
                  className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
                />
              </div>

              <div>
                <label
                  htmlFor="shared-banner-cta-link"
                  className="block text-xs font-medium text-slate-700 mb-1"
                >
                  Action Button Link (Optional)
                </label>
                <input
                  id="shared-banner-cta-link"
                  type="text"
                  maxLength={FIELD_LIMITS.bannerCtaLink}
                  value={sharedForm.ctaLink}
                  onChange={(e) => setSharedForm((f) => ({ ...f, ctaLink: e.target.value }))}
                  placeholder="#catalog, #location, or https://..."
                  className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={closeSharedTextEditor}
                className="px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingSharedText}
                className="px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
              >
                {savingSharedText ? 'Saving...' : 'Save Optional Text'}
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-3.5 pt-3 border-t border-slate-100">
            {hasAnySharedText ? (
              <div className="space-y-1">
                {activeSharedText.title && (
                  <p className="text-sm font-semibold text-slate-900">{activeSharedText.title}</p>
                )}
                {activeSharedText.subtitle && (
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {activeSharedText.subtitle}
                  </p>
                )}
                {activeSharedText.ctaLabel && activeSharedText.ctaLink && (
                  <p className="text-xs text-slate-500 pt-0.5">
                    Button:{' '}
                    <span className="font-medium text-slate-800">{activeSharedText.ctaLabel}</span>{' '}
                    <span className="font-mono text-slate-400">({activeSharedText.ctaLink})</span>
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                No banner text set — homepage renders clean, full-bleed banner images only.
              </p>
            )}
          </div>
        )}
      </div>

      {feedback && (
        <div
          role="status"
          className={`p-3.5 rounded-lg border text-sm flex items-start gap-2.5 ${
            feedback.type === 'success'
              ? 'bg-teal-50 border-teal-200 text-teal-900'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Image-First Add / Replace Banner Form (Image is the ONLY mandatory field) */}
      {showImageForm && (
        <form
          onSubmit={handleSubmitImageForm}
          noValidate
          className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {editingBannerId
                  ? 'Replace Banner Image'
                  : `Upload Banner Image (Slot ${banners.length + 1} of ${MAX_BANNERS})`}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Upload your banner image below and click save — no heading or text is required.
              </p>
            </div>
            <button
              type="button"
              onClick={closeImageForm}
              aria-label="Close banner form"
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Banner Image Upload Controls (Desktop + Optional Phone/Mobile) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Desktop Banner Image */}
            <div className="space-y-2.5 p-4 bg-slate-50/70 border border-slate-200/80 rounded-xl">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <label
                    htmlFor="banner-desktop-file"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-900"
                  >
                    <Monitor className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                    Laptop / Desktop Banner *
                  </label>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    <span className="font-mono font-semibold text-slate-800">1600 × 900 px</span>{' '}
                    (Exact <span className="font-mono">16:9</span> Ratio) · Lightweight JPG/WebP
                  </p>
                </div>
                {imageForm.desktopImageUrl && (
                  <button
                    type="button"
                    onClick={() => setImageForm((f) => ({ ...f, desktopImageUrl: '' }))}
                    className="text-[11px] font-medium text-slate-500 hover:text-rose-700 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              <label
                htmlFor="banner-desktop-file"
                className={`flex items-center justify-center gap-2 w-full px-3.5 py-3 text-xs font-semibold rounded-lg border border-dashed transition-colors ${
                  uploadingVariant === 'desktop'
                    ? 'bg-teal-50 border-teal-300 text-teal-800 cursor-wait'
                    : 'bg-white border-slate-300 text-slate-800 hover:border-teal-600 hover:bg-teal-50/40 cursor-pointer'
                }`}
              >
                {uploadingVariant === 'desktop' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-teal-700" aria-hidden="true" />
                    Compressing Desktop Image...
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4 text-teal-700" aria-hidden="true" />
                    {imageForm.desktopImageUrl
                      ? 'Choose Different Desktop Image'
                      : 'Select Desktop Banner Image'}
                  </>
                )}
                <input
                  id="banner-desktop-file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={isUploading}
                  onChange={(e) => void handleFileUpload(e, 'desktop')}
                  className="sr-only"
                />
              </label>

              {safeDesktopPreview && (
                <div className="space-y-1">
                  <div className="aspect-video rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
                    <img
                      src={safeDesktopPreview}
                      alt="Desktop banner preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  {safeDesktopPreview.startsWith('data:image/') && (
                    <p className="text-[11px] font-medium text-teal-800">
                      Compressed photo ready (~{estimateDataUrlSizeKb(safeDesktopPreview)}{' '}
                      KB) — saves directly to Cloud Firestore.
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-1.5 pt-1">
                <input
                  id="banner-desktop-url"
                  type="text"
                  maxLength={2000}
                  value={
                    imageForm.desktopImageUrl.startsWith('data:image/')
                      ? ''
                      : imageForm.desktopImageUrl
                  }
                  onChange={(e) =>
                    setImageForm((f) => ({ ...f, desktopImageUrl: e.target.value }))
                  }
                  placeholder={
                    imageForm.desktopImageUrl.startsWith('data:image/')
                      ? 'Or paste an https:// image URL to replace uploaded photo'
                      : 'Or paste direct image URL (https://...)'
                  }
                  aria-label="Desktop banner image URL"
                  className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setImageForm((f) => ({
                        ...f,
                        desktopImageUrl: GENERATED_BANNER_ASSETS.pharmacyDesktop,
                      }))
                    }
                    className="px-2 py-1 text-[11px] font-medium bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded cursor-pointer"
                  >
                    Store Shelves Preset
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setImageForm((f) => ({
                        ...f,
                        desktopImageUrl: GENERATED_BANNER_ASSETS.supplyDesktop,
                      }))
                    }
                    className="px-2 py-1 text-[11px] font-medium bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded cursor-pointer"
                  >
                    Warehouse Preset
                  </button>
                </div>
              </div>
            </div>

            {/* Phone / Mobile Banner Image (Optional) */}
            <div className="space-y-2.5 p-4 bg-slate-50/70 border border-slate-200/80 rounded-xl">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <label
                    htmlFor="banner-mobile-file"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-900"
                  >
                    <Smartphone className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                    Phone / Mobile Banner (Optional)
                  </label>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    <span className="font-mono font-semibold text-slate-800">1080 × 608 px</span>{' '}
                    (Exact <span className="font-mono">16:9</span> Ratio) · Leave blank to reuse
                    Desktop
                  </p>
                </div>
                {imageForm.mobileImageUrl && (
                  <button
                    type="button"
                    onClick={() => setImageForm((f) => ({ ...f, mobileImageUrl: '' }))}
                    className="text-[11px] font-medium text-slate-500 hover:text-rose-700 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              <label
                htmlFor="banner-mobile-file"
                className={`flex items-center justify-center gap-2 w-full px-3.5 py-3 text-xs font-semibold rounded-lg border border-dashed transition-colors ${
                  uploadingVariant === 'mobile'
                    ? 'bg-teal-50 border-teal-300 text-teal-800 cursor-wait'
                    : 'bg-white border-slate-300 text-slate-800 hover:border-teal-600 hover:bg-teal-50/40 cursor-pointer'
                }`}
              >
                {uploadingVariant === 'mobile' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-teal-700" aria-hidden="true" />
                    Compressing Mobile Image...
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4 text-teal-700" aria-hidden="true" />
                    {imageForm.mobileImageUrl
                      ? 'Choose Different Mobile Image'
                      : 'Select Mobile Banner Image'}
                  </>
                )}
                <input
                  id="banner-mobile-file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={isUploading}
                  onChange={(e) => void handleFileUpload(e, 'mobile')}
                  className="sr-only"
                />
              </label>

              {safeMobilePreview && (
                <div className="space-y-1">
                  <div className="aspect-video rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
                    <img
                      src={safeMobilePreview}
                      alt="Mobile banner preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  {safeMobilePreview.startsWith('data:image/') && (
                    <p className="text-[11px] font-medium text-teal-800">
                      Compressed photo ready (~{estimateDataUrlSizeKb(safeMobilePreview)}{' '}
                      KB) — saves directly to Cloud Firestore.
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-1.5 pt-1">
                <input
                  id="banner-mobile-url"
                  type="text"
                  maxLength={2000}
                  value={
                    imageForm.mobileImageUrl.startsWith('data:image/')
                      ? ''
                      : imageForm.mobileImageUrl
                  }
                  onChange={(e) =>
                    setImageForm((f) => ({ ...f, mobileImageUrl: e.target.value }))
                  }
                  placeholder={
                    imageForm.mobileImageUrl.startsWith('data:image/')
                      ? 'Or paste an https:// image URL to replace uploaded photo'
                      : 'Or paste direct image URL (https://...)'
                  }
                  aria-label="Mobile banner image URL"
                  className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setImageForm((f) => ({
                        ...f,
                        mobileImageUrl: GENERATED_BANNER_ASSETS.pharmacyMobile,
                      }))
                    }
                    className="px-2 py-1 text-[11px] font-medium bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded cursor-pointer"
                  >
                    Counter Preset
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setImageForm((f) => ({
                        ...f,
                        mobileImageUrl: GENERATED_BANNER_ASSETS.supplyMobile,
                      }))
                    }
                    className="px-2 py-1 text-[11px] font-medium bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded cursor-pointer"
                  >
                    Vials & Packs Preset
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Optional Collapsible Text Drawer (Only when adding first banner with no text yet) */}
          {!editingBannerId && !hasAnySharedText && (
            <div className="border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowOptionalInlineText((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-teal-800 transition-colors cursor-pointer"
              >
                {showOptionalInlineText ? (
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                Add optional overlay text (Heading, Tagline, Button — completely optional)
              </button>

              {showOptionalInlineText && (
                <div className="mt-3 p-4 bg-slate-50/80 border border-slate-200/80 rounded-xl grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div className="md:col-span-2">
                    <label
                      htmlFor="inline-banner-title"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Headline (Optional)
                    </label>
                    <input
                      id="inline-banner-title"
                      type="text"
                      maxLength={FIELD_LIMITS.bannerTitle}
                      value={inlineOptionalText.title}
                      onChange={(e) =>
                        setInlineOptionalText((f) => ({ ...f, title: e.target.value }))
                      }
                      placeholder="Leave blank to display image only"
                      className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label
                      htmlFor="inline-banner-subtitle"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Tagline / Subtitle (Optional)
                    </label>
                    <textarea
                      id="inline-banner-subtitle"
                      rows={2}
                      maxLength={FIELD_LIMITS.bannerSubtitle}
                      value={inlineOptionalText.subtitle}
                      onChange={(e) =>
                        setInlineOptionalText((f) => ({ ...f, subtitle: e.target.value }))
                      }
                      placeholder="Optional short notice..."
                      className="w-full p-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 resize-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="inline-banner-cta-label"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Button Label (Optional)
                    </label>
                    <input
                      id="inline-banner-cta-label"
                      type="text"
                      maxLength={FIELD_LIMITS.bannerCtaLabel}
                      value={inlineOptionalText.ctaLabel}
                      onChange={(e) =>
                        setInlineOptionalText((f) => ({ ...f, ctaLabel: e.target.value }))
                      }
                      placeholder="e.g., Browse Medicines"
                      className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="inline-banner-cta-link"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      Button Link (Optional)
                    </label>
                    <input
                      id="inline-banner-cta-link"
                      type="text"
                      maxLength={FIELD_LIMITS.bannerCtaLink}
                      value={inlineOptionalText.ctaLink}
                      onChange={(e) =>
                        setInlineOptionalText((f) => ({ ...f, ctaLink: e.target.value }))
                      }
                      placeholder="#catalog, #location, or https://..."
                      className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Display Order, Visibility & One-Click Save */}
          <div className="flex flex-wrap items-end gap-5 pt-1">
            <div>
              <label
                htmlFor="banner-order"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Slide Order
              </label>
              <input
                id="banner-order"
                type="number"
                min="0"
                max="999"
                value={imageForm.sortOrder}
                onChange={(e) => setImageForm((f) => ({ ...f, sortOrder: e.target.value }))}
                className="w-24 h-10 px-3 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 mb-1">Visibility</span>
              <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setImageForm((f) => ({ ...f, active: true }))}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    imageForm.active
                      ? 'bg-white text-teal-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Active
                </button>
                <button
                  type="button"
                  onClick={() => setImageForm((f) => ({ ...f, active: false }))}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    !imageForm.active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Inactive
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2.5 ml-auto">
              <button
                type="button"
                onClick={closeImageForm}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || isUploading}
                className="px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
              >
                {saving
                  ? 'Saving...'
                  : editingBannerId
                    ? 'Save Banner Image'
                    : 'Upload Banner'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Existing Banner Slides List */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading banners...</div>
        ) : banners.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-900 mb-1">
              Using built-in storefront banners
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Click "Add Banner" above to upload your own banner image in one step (no text
              required), or click "Save Default Banners" to start from presets.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {banners.map((banner, idx) => {
              const isBusy = busyId === banner.id;
              const isConfirming = confirmDeleteId === banner.id;
              const safeDeskThumb = sanitizeImageUrl(
                banner.desktopImageUrl,
                FIELD_LIMITS.bannerImageUrl,
              );
              const safeMobThumb = sanitizeImageUrl(
                banner.mobileImageUrl,
                FIELD_LIMITS.bannerImageUrl,
              );
              const primaryThumb = safeDeskThumb || safeMobThumb;
              const hasSeparateMobile = Boolean(safeMobThumb) && safeMobThumb !== safeDeskThumb;
              return (
                <div
                  key={banner.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-4 min-w-0 flex-1">
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="w-28 sm:w-32 aspect-video rounded-lg overflow-hidden bg-slate-50 border border-slate-200">
                        {primaryThumb && (
                          <img
                            src={primaryThumb}
                            alt={`Banner Slide ${idx + 1} desktop`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain"
                          />
                        )}
                      </div>
                      {hasSeparateMobile && (
                        <div className="w-20 aspect-video rounded-md overflow-hidden bg-slate-50 border border-slate-200 hidden sm:block">
                          <img
                            src={safeMobThumb}
                            alt={`Banner Slide ${idx + 1} mobile`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain"
                          />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">
                          Banner Slide #{idx + 1}
                        </h3>
                        <span className="text-xs font-mono text-slate-400">
                          Order #{banner.sortOrder}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {hasSeparateMobile
                          ? 'Separate Desktop & Phone images'
                          : 'Single responsive banner image'}
                        <span className="mx-1.5 text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        {banner.active ? 'Visible on homepage' : 'Hidden from homepage'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleActive(banner)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap disabled:opacity-50 cursor-pointer ${
                        banner.active
                          ? 'bg-teal-50 border-teal-200 text-teal-800 hover:bg-teal-100'
                          : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {banner.active ? (
                        <>
                          <Eye className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          Active
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          Inactive
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openReplaceBannerImage(banner)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      Replace Image
                    </button>

                    {isConfirming ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDelete(banner, idx)}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-lg cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(banner.id)}
                        aria-label={`Delete Banner Slide ${idx + 1}`}
                        className="w-8 h-8 inline-flex items-center justify-center text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
