import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  ImagePlus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { Banner } from '../../types';
import { FIELD_LIMITS, GENERATED_BANNER_ASSETS } from '../../lib/constants';
import {
  createBanner,
  deleteBanner,
  seedStarterBanners,
  toggleBannerActive,
  updateBanner,
} from '../../lib/storeService';

interface BannersManagerProps {
  banners: Banner[];
  loading: boolean;
}

interface BannerFormState {
  title: string;
  subtitle: string;
  desktopImageUrl: string;
  mobileImageUrl: string;
  ctaLabel: string;
  ctaLink: string;
  sortOrder: string;
  active: boolean;
}

const EMPTY_BANNER_FORM: BannerFormState = {
  title: '',
  subtitle: '',
  desktopImageUrl: GENERATED_BANNER_ASSETS.pharmacyDesktop,
  mobileImageUrl: GENERATED_BANNER_ASSETS.pharmacyMobile,
  ctaLabel: 'Browse Medicines',
  ctaLink: '#catalog',
  sortOrder: '1',
  active: true,
};

export function BannersManager({ banners, loading }: BannersManagerProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<BannerFormState>(EMPTY_BANNER_FORM);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const openAdd = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_BANNER_FORM,
      sortOrder: String(banners.length + 1),
    });
    setFeedback(null);
    setShowForm(true);
  };

  const openEdit = (banner: Banner) => {
    setEditingId(banner.id);
    setForm({
      title: banner.title,
      subtitle: banner.subtitle || '',
      desktopImageUrl: banner.desktopImageUrl,
      mobileImageUrl: banner.mobileImageUrl,
      ctaLabel: banner.ctaLabel || '',
      ctaLink: banner.ctaLink || '',
      sortOrder: String(banner.sortOrder ?? 1),
      active: banner.active,
    });
    setFeedback(null);
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_BANNER_FORM);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      const payload = {
        title: form.title,
        subtitle: form.subtitle,
        desktopImageUrl: form.desktopImageUrl,
        mobileImageUrl: form.mobileImageUrl,
        ctaLabel: form.ctaLabel,
        ctaLink: form.ctaLink,
        active: form.active,
        sortOrder: Number(form.sortOrder) || 1,
      };
      if (editingId) {
        await updateBanner(editingId, payload);
        setFeedback({ type: 'success', text: `Updated banner "${form.title.trim()}".` });
      } else {
        await createBanner(payload);
        setFeedback({ type: 'success', text: `Created banner "${form.title.trim()}".` });
      }
      closeForm();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save banner.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (banner: Banner) => {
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

  const handleDelete = async (banner: Banner) => {
    setBusyId(banner.id);
    setFeedback(null);
    try {
      await deleteBanner(banner.id);
      setConfirmDeleteId(null);
      setFeedback({ type: 'success', text: `Deleted banner "${banner.title}".` });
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
    setSaving(true);
    setFeedback(null);
    try {
      await seedStarterBanners();
      setFeedback({
        type: 'success',
        text: 'Loaded the 2 starter desktop & mobile banners into Firestore for editing.',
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Homepage Promotional Banners</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure separate desktop (16:9) and mobile (4:3) banner images. Active banners appear
            in the storefront carousel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {banners.length === 0 && !loading && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSeedBanners()}
              className="inline-flex items-center gap-2 px-4 h-10 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer"
            >
              <ImagePlus className="w-4 h-4 shrink-0" aria-hidden="true" />
              Save Default Banners to Database
            </button>
          )}
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 h-10 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            Add Banner
          </button>
        </div>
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

      {/* Add / Edit Banner Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <h3 className="text-base font-bold text-slate-900">
              {editingId ? 'Edit Banner' : 'Create New Banner'}
            </h3>
            <button
              type="button"
              onClick={closeForm}
              aria-label="Close banner form"
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label
                htmlFor="banner-title"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Banner Headline *
              </label>
              <input
                id="banner-title"
                type="text"
                required
                maxLength={FIELD_LIMITS.bannerTitle}
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="e.g., Fresh Seasonal & Generic Stock Arrived"
                className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
              />
            </div>

            <div className="md:col-span-2">
              <label
                htmlFor="banner-subtitle"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Supporting Announcement Text (Displayed cleanly below photo)
              </label>
              <textarea
                id="banner-subtitle"
                rows={2}
                maxLength={FIELD_LIMITS.bannerSubtitle}
                value={form.subtitle}
                onChange={(e) => setForm((f) => ({ ...f, subtitle: e.target.value }))}
                placeholder="Short notice for retail chemists and buyers..."
                className="w-full p-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600 resize-none"
              />
            </div>

            {/* Desktop Image URL + Presets */}
            <div className="space-y-2">
              <label
                htmlFor="banner-desktop-url"
                className="block text-xs font-medium text-slate-700"
              >
                Desktop Image URL (16:9 Landscape) *
              </label>
              <input
                id="banner-desktop-url"
                type="text"
                required
                maxLength={FIELD_LIMITS.bannerImageUrl}
                value={form.desktopImageUrl}
                onChange={(e) => setForm((f) => ({ ...f, desktopImageUrl: e.target.value }))}
                placeholder="https://... or built-in banner preset"
                className="w-full h-10 px-3 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
              />
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      desktopImageUrl: GENERATED_BANNER_ASSETS.pharmacyDesktop,
                    }))
                  }
                  className="px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded cursor-pointer"
                >
                  Use Store Shelves Photo
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      desktopImageUrl: GENERATED_BANNER_ASSETS.supplyDesktop,
                    }))
                  }
                  className="px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded cursor-pointer"
                >
                  Use Warehouse Dispatch Photo
                </button>
              </div>
              {form.desktopImageUrl && (
                <div className="aspect-[16/9] rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                  <img
                    src={form.desktopImageUrl}
                    alt="Desktop banner preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
            </div>

            {/* Mobile Image URL + Presets */}
            <div className="space-y-2">
              <label
                htmlFor="banner-mobile-url"
                className="block text-xs font-medium text-slate-700"
              >
                Mobile Image URL (4:3 Compact) *
              </label>
              <input
                id="banner-mobile-url"
                type="text"
                required
                maxLength={FIELD_LIMITS.bannerImageUrl}
                value={form.mobileImageUrl}
                onChange={(e) => setForm((f) => ({ ...f, mobileImageUrl: e.target.value }))}
                placeholder="https://... or built-in mobile preset"
                className="w-full h-10 px-3 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
              />
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      mobileImageUrl: GENERATED_BANNER_ASSETS.pharmacyMobile,
                    }))
                  }
                  className="px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded cursor-pointer"
                >
                  Use Medicine Counter Photo
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setForm((f) => ({
                      ...f,
                      mobileImageUrl: GENERATED_BANNER_ASSETS.supplyMobile,
                    }))
                  }
                  className="px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded cursor-pointer"
                >
                  Use Vials & Packs Photo
                </button>
              </div>
              {form.mobileImageUrl && (
                <div className="aspect-[4/3] max-h-44 rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
                  <img
                    src={form.mobileImageUrl}
                    alt="Mobile banner preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="banner-cta-label"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Button Label (Optional)
              </label>
              <input
                id="banner-cta-label"
                type="text"
                maxLength={FIELD_LIMITS.bannerCtaLabel}
                value={form.ctaLabel}
                onChange={(e) => setForm((f) => ({ ...f, ctaLabel: e.target.value }))}
                placeholder="e.g., Browse Medicines"
                className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
              />
            </div>

            <div>
              <label
                htmlFor="banner-cta-link"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Button Target Link (Optional)
              </label>
              <input
                id="banner-cta-link"
                type="text"
                maxLength={FIELD_LIMITS.bannerCtaLink}
                value={form.ctaLink}
                onChange={(e) => setForm((f) => ({ ...f, ctaLink: e.target.value }))}
                placeholder="#catalog, #location, or https://..."
                className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
              />
            </div>

            <div>
              <label
                htmlFor="banner-order"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Display Order (0 – 999)
              </label>
              <input
                id="banner-order"
                type="number"
                min="0"
                max="999"
                value={form.sortOrder}
                onChange={(e) => setForm((f) => ({ ...f, sortOrder: e.target.value }))}
                className="w-32 h-10 px-3 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 mb-1">Visibility</span>
              <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, active: true }))}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    form.active
                      ? 'bg-white text-teal-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Active
                </button>
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, active: false }))}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    !form.active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Inactive
                </button>
              </div>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={closeForm}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Banner'}
            </button>
          </div>
        </form>
      )}

      {/* Existing Banners List */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading banners...</div>
        ) : banners.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-900 mb-1">
              Using built-in storefront banners
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Add a custom banner above or click "Save Default Banners to Database" to manage and
              toggle the homepage carousel directly from Firestore.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {banners.map((banner) => {
              const isBusy = busyId === banner.id;
              const isConfirming = confirmDeleteId === banner.id;
              return (
                <div
                  key={banner.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4 min-w-0 flex-1">
                    <div className="w-28 aspect-[16/9] rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                      <img
                        src={banner.desktopImageUrl || banner.mobileImageUrl}
                        alt={banner.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-slate-900">{banner.title}</h3>
                        <span className="text-xs font-mono text-slate-400">
                          Order #{banner.sortOrder}
                        </span>
                      </div>
                      {banner.subtitle && (
                        <p className="text-xs text-slate-500 mt-1 line-clamp-2">
                          {banner.subtitle}
                        </p>
                      )}
                      <p className="text-xs text-slate-400 mt-1">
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
                      onClick={() => openEdit(banner)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      Edit
                    </button>

                    {isConfirming ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDelete(banner)}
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
                        aria-label={`Delete banner ${banner.title}`}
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
