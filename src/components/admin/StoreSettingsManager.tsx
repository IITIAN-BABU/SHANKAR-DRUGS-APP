import { AlertCircle, CheckCircle2, Save } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import type { StoreSettings } from '../../types';
import { FIELD_LIMITS } from '../../lib/constants';
import { saveStoreSettings } from '../../lib/storeService';
import { sanitizeWhatsappDigits } from '../../lib/whatsapp';

interface StoreSettingsManagerProps {
  settings: StoreSettings;
}

export function StoreSettingsManager({ settings }: StoreSettingsManagerProps) {
  const [form, setForm] = useState<StoreSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);
    try {
      await saveStoreSettings(form);
      setFeedback({
        type: 'success',
        text: 'Store and owner settings saved. Changes are now live across all devices.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save store settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  const whatsappPreviewDigits = sanitizeWhatsappDigits(form.whatsappNumber);

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-slate-200/80 rounded-xl p-5 sm:p-7 space-y-6"
    >
      <div className="pb-4 border-b border-slate-100">
        <h2 className="text-base font-bold text-slate-900">Store & Owner Settings</h2>
        <p className="text-xs text-slate-500 mt-1">
          Update the Business Name, Owner Name, Address, PIN, Phone, WhatsApp Order Number, and
          Google Maps link shown on the storefront.
        </p>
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

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label
            htmlFor="set-business-name"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Business Name *
          </label>
          <input
            id="set-business-name"
            type="text"
            required
            maxLength={FIELD_LIMITS.businessName}
            value={form.businessName}
            onChange={(e) => setForm((f) => ({ ...f, businessName: e.target.value }))}
            className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
          />
        </div>

        <div>
          <label
            htmlFor="set-owner-name"
            className="block text-xs font-medium text-slate-700 mb-1"
          >
            Owner / Proprietor Name *
          </label>
          <input
            id="set-owner-name"
            type="text"
            required
            maxLength={FIELD_LIMITS.ownerName}
            value={form.ownerName}
            onChange={(e) => setForm((f) => ({ ...f, ownerName: e.target.value }))}
            placeholder="Enter store owner full name"
            className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
          />
        </div>

        <div>
          <label htmlFor="set-tagline" className="block text-xs font-medium text-slate-700 mb-1">
            Store Descriptor / Tagline
          </label>
          <input
            id="set-tagline"
            type="text"
            maxLength={FIELD_LIMITS.tagline}
            value={form.tagline}
            onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
            placeholder="Wholesale Medical Store"
            className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
          />
        </div>

        <div>
          <label htmlFor="set-hours" className="block text-xs font-medium text-slate-700 mb-1">
            Business Hours
          </label>
          <input
            id="set-hours"
            type="text"
            maxLength={FIELD_LIMITS.businessHours}
            value={form.businessHours}
            onChange={(e) => setForm((f) => ({ ...f, businessHours: e.target.value }))}
            placeholder="Mon – Sat, 9:00 AM – 8:30 PM"
            className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
          />
        </div>

        <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="sm:col-span-3">
            <label htmlFor="set-address" className="block text-xs font-medium text-slate-700 mb-1">
              Store Address *
            </label>
            <input
              id="set-address"
              type="text"
              required
              maxLength={FIELD_LIMITS.address}
              value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              placeholder="Patahi, Motihari, Bihar, India"
              className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
            />
          </div>

          <div>
            <label htmlFor="set-pin" className="block text-xs font-medium text-slate-700 mb-1">
              PIN Code *
            </label>
            <input
              id="set-pin"
              type="text"
              required
              pattern="[0-9]{4,12}"
              maxLength={FIELD_LIMITS.pinCode}
              value={form.pinCode}
              onChange={(e) => setForm((f) => ({ ...f, pinCode: e.target.value }))}
              placeholder="845457"
              className="w-full h-10 px-3 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
            />
          </div>
        </div>

        <div>
          <label htmlFor="set-phone" className="block text-xs font-medium text-slate-700 mb-1">
            Contact Phone Number *
          </label>
          <input
            id="set-phone"
            type="text"
            required
            maxLength={FIELD_LIMITS.phoneNumber}
            value={form.phoneNumber}
            onChange={(e) => setForm((f) => ({ ...f, phoneNumber: e.target.value }))}
            placeholder="+91 98350 00000"
            className="w-full h-10 px-3 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
          />
        </div>

        <div>
          <label htmlFor="set-whatsapp" className="block text-xs font-medium text-slate-700 mb-1">
            WhatsApp Order Number (with Country Code) *
          </label>
          <input
            id="set-whatsapp"
            type="text"
            required
            maxLength={FIELD_LIMITS.whatsappNumber}
            value={form.whatsappNumber}
            onChange={(e) => setForm((f) => ({ ...f, whatsappNumber: e.target.value }))}
            placeholder="919835000000"
            className="w-full h-10 px-3 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
          />
          <p className="text-[11px] text-slate-500 mt-1 font-mono">
            WhatsApp target: wa.me/{whatsappPreviewDigits || '...'}
          </p>
        </div>

        <div>
          <label htmlFor="set-map-link" className="block text-xs font-medium text-slate-700 mb-1">
            Google Maps Directions Link
          </label>
          <input
            id="set-map-link"
            type="url"
            maxLength={FIELD_LIMITS.mapLink}
            value={form.mapLink}
            onChange={(e) => setForm((f) => ({ ...f, mapLink: e.target.value }))}
            placeholder="https://maps.google.com/..."
            className="w-full h-10 px-3 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
          />
        </div>

        <div>
          <label htmlFor="set-map-query" className="block text-xs font-medium text-slate-700 mb-1">
            Embedded Map Location Query
          </label>
          <input
            id="set-map-query"
            type="text"
            maxLength={FIELD_LIMITS.mapEmbedQuery}
            value={form.mapEmbedQuery}
            onChange={(e) => setForm((f) => ({ ...f, mapEmbedQuery: e.target.value }))}
            placeholder="Patahi, Motihari, Bihar 845457, India"
            className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
          />
        </div>

        <div className="md:col-span-2">
          <label htmlFor="set-note" className="block text-xs font-medium text-slate-700 mb-1">
            WhatsApp Order Informational Note
          </label>
          <textarea
            id="set-note"
            rows={2}
            maxLength={FIELD_LIMITS.orderNote}
            value={form.orderNote}
            onChange={(e) => setForm((f) => ({ ...f, orderNote: e.target.value }))}
            className="w-full p-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600 resize-none"
          />
        </div>
      </div>

      <div className="pt-2 flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
        >
          <Save className="w-4 h-4 shrink-0" aria-hidden="true" />
          {saving ? 'Saving Settings...' : 'Save Store & Owner Settings'}
        </button>
      </div>
    </form>
  );
}
