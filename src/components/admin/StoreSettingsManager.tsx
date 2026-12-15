import {
  AlertCircle,
  CheckCircle2,
  Crosshair,
  ExternalLink,
  ImageIcon,
  Loader2,
  Lock,
  MapPin,
  Move,
  RotateCcw,
  Save,
  Unlock,
  Upload,
} from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import type { StoreSettings } from '../../types';
import { compressAppLogoToDataUrl, estimateDataUrlSizeKb } from '../../lib/bannerUpload';
import { FIELD_LIMITS } from '../../lib/constants';
import {
  buildCoordQuery,
  buildGoogleMapsDirectionsUrl,
  formatCoordinates,
  isValidLatLng,
  parseLatLngFromText,
  resolveStoreCoordinates,
  roundCoord,
} from '../../lib/location';
import { sanitizeImageUrl, sanitizeSafeHref } from '../../lib/sanitize';
import { saveStoreSettings } from '../../lib/storeService';
import { sanitizeWhatsappDigits } from '../../lib/whatsapp';
import { StoreMapView } from '../StoreMapView';

interface StoreSettingsManagerProps {
  settings: StoreSettings;
}

export function StoreSettingsManager({ settings }: StoreSettingsManagerProps) {
  const [form, setForm] = useState<StoreSettings>(settings);
  const [latInput, setLatInput] = useState('');
  const [lngInput, setLngInput] = useState('');
  const [panSignal, setPanSignal] = useState(0);

  const [fetchingLocation, setFetchingLocation] = useState(false);
  const [gpsAccuracyMeters, setGpsAccuracyMeters] = useState<number | null>(null);
  const [locationNotice, setLocationNotice] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const [lockingLocation, setLockingLocation] = useState(false);
  const [compressingLogo, setCompressingLogo] = useState(false);
  const [savingLogo, setSavingLogo] = useState(false);
  const [logoNotice, setLogoNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Sync local form and coordinate inputs whenever live Firestore settings update
  useEffect(() => {
    const resolved = resolveStoreCoordinates(settings);
    setForm({
      ...settings,
      latitude: resolved ? resolved.lat : settings.latitude ?? null,
      longitude: resolved ? resolved.lng : settings.longitude ?? null,
      locationLocked: resolved ? resolved.locked : Boolean(settings.locationLocked),
    });
    setLatInput(resolved ? resolved.lat.toFixed(6) : '');
    setLngInput(resolved ? resolved.lng.toFixed(6) : '');
  }, [settings]);

  const hasValidCoords = isValidLatLng(form.latitude, form.longitude);
  const isLocked = Boolean(form.locationLocked && hasValidCoords);
  const activeLat = hasValidCoords ? (form.latitude as number) : null;
  const activeLng = hasValidCoords ? (form.longitude as number) : null;

  const applyCoordinates = (
    nextLat: number,
    nextLng: number,
    options?: { pan?: boolean; unlock?: boolean },
  ) => {
    const roundedLat = roundCoord(nextLat);
    const roundedLng = roundCoord(nextLng);
    setLatInput(roundedLat.toFixed(6));
    setLngInput(roundedLng.toFixed(6));
    setForm((prev) => ({
      ...prev,
      latitude: roundedLat,
      longitude: roundedLng,
      mapEmbedQuery: buildCoordQuery(roundedLat, roundedLng),
      mapLink: buildGoogleMapsDirectionsUrl(roundedLat, roundedLng),
      locationLocked: options?.unlock ? false : prev.locationLocked,
    }));
    if (options?.pan) {
      setPanSignal((n) => n + 1);
    }
  };

  const handleFetchLiveLocation = () => {
    if (fetchingLocation || lockingLocation) return;
    setLocationNotice(null);
    setFeedback(null);

    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setLocationNotice({
        type: 'error',
        text: 'Live GPS location is not supported in this browser. / इस ब्राउज़र में लाइव लोकेशन सपोर्ट नहीं है। Please enter latitude & longitude or paste a Google Maps link below.',
      });
      return;
    }

    setFetchingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude, accuracy } = position.coords;
        applyCoordinates(latitude, longitude, { pan: true, unlock: true });
        setGpsAccuracyMeters(
          typeof accuracy === 'number' && Number.isFinite(accuracy) ? Math.round(accuracy) : null,
        );
        setFetchingLocation(false);
        setLocationNotice({
          type: 'info',
          text: 'Live GPS spot fetched! Verify the pin on the map (drag or tap to fine-tune if needed), then click "Lock Location" to save it to Cloud Firestore. / लाइव लोकेशन मिल गई है — पिन जाँचें और "Lock Location" दबाएँ।',
        });
      },
      (error) => {
        setFetchingLocation(false);
        if (error.code === error.PERMISSION_DENIED) {
          setLocationNotice({
            type: 'error',
            text: 'Location permission denied. / लोकेशन की अनुमति बंद है। Please enable Location access in your browser/phone settings and tap "Fetch Live Location" again, or enter coordinates manually below.',
          });
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          setLocationNotice({
            type: 'error',
            text: 'Could not detect GPS location right now. / अभी GPS सिग्नल नहीं मिल पा रहा है। Please turn ON Location/GPS on your device near the store entrance and try again.',
          });
        } else if (error.code === error.TIMEOUT) {
          setLocationNotice({
            type: 'error',
            text: 'Location request timed out. / लोकेशन मिलने में समय लग रहा है। Please make sure phone GPS is ON and try again.',
          });
        } else {
          setLocationNotice({
            type: 'error',
            text: 'Unable to fetch live location right now. / अभी लाइव लोकेशन नहीं मिल सकी। You can try again or enter coordinates manually below.',
          });
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      },
    );
  };

  const handleManualLatChange = (value: string) => {
    setLatInput(value);
    const parsedLat = Number(value);
    const parsedLng = Number(lngInput);
    if (value.trim() !== '' && lngInput.trim() !== '' && isValidLatLng(parsedLat, parsedLng)) {
      setForm((prev) => ({
        ...prev,
        latitude: roundCoord(parsedLat),
        longitude: roundCoord(parsedLng),
        mapEmbedQuery: buildCoordQuery(parsedLat, parsedLng),
        mapLink: buildGoogleMapsDirectionsUrl(parsedLat, parsedLng),
        locationLocked: false,
      }));
      setPanSignal((n) => n + 1);
    } else if (value.trim() === '') {
      setForm((prev) => ({ ...prev, latitude: null, locationLocked: false }));
    }
  };

  const handleManualLngChange = (value: string) => {
    setLngInput(value);
    const parsedLat = Number(latInput);
    const parsedLng = Number(value);
    if (latInput.trim() !== '' && value.trim() !== '' && isValidLatLng(parsedLat, parsedLng)) {
      setForm((prev) => ({
        ...prev,
        latitude: roundCoord(parsedLat),
        longitude: roundCoord(parsedLng),
        mapEmbedQuery: buildCoordQuery(parsedLat, parsedLng),
        mapLink: buildGoogleMapsDirectionsUrl(parsedLat, parsedLng),
        locationLocked: false,
      }));
      setPanSignal((n) => n + 1);
    } else if (value.trim() === '') {
      setForm((prev) => ({ ...prev, longitude: null, locationLocked: false }));
    }
  };

  const handleMapLinkChange = (value: string) => {
    const extracted = parseLatLngFromText(value);
    if (extracted) {
      setLatInput(extracted.lat.toFixed(6));
      setLngInput(extracted.lng.toFixed(6));
      setForm((prev) => ({
        ...prev,
        mapLink: value,
        mapEmbedQuery: buildCoordQuery(extracted.lat, extracted.lng),
        latitude: extracted.lat,
        longitude: extracted.lng,
        locationLocked: false,
      }));
      setPanSignal((n) => n + 1);
    } else {
      setForm((prev) => ({ ...prev, mapLink: value }));
    }
  };

  const handleMapQueryChange = (value: string) => {
    const extracted = parseLatLngFromText(value);
    if (extracted) {
      setLatInput(extracted.lat.toFixed(6));
      setLngInput(extracted.lng.toFixed(6));
      setForm((prev) => ({
        ...prev,
        mapEmbedQuery: value,
        latitude: extracted.lat,
        longitude: extracted.lng,
        locationLocked: false,
      }));
      setPanSignal((n) => n + 1);
    } else {
      setForm((prev) => ({ ...prev, mapEmbedQuery: value }));
    }
  };

  const handleLockLocation = async () => {
    if (lockingLocation || fetchingLocation) return;
    setLocationNotice(null);
    setFeedback(null);

    if (!hasValidCoords || activeLat === null || activeLng === null) {
      setLocationNotice({
        type: 'error',
        text: 'Please tap "Fetch Live Location" or enter valid Latitude & Longitude first before locking. / लोकेशन लॉक करने से पहले "Fetch Live Location" दबाएँ या Latitude/Longitude दर्ज करें।',
      });
      return;
    }

    const lockedPayload: StoreSettings = {
      ...form,
      latitude: roundCoord(activeLat),
      longitude: roundCoord(activeLng),
      mapEmbedQuery: buildCoordQuery(activeLat, activeLng),
      mapLink: form.mapLink?.trim() || buildGoogleMapsDirectionsUrl(activeLat, activeLng),
      locationLocked: true,
    };

    setLockingLocation(true);
    try {
      await saveStoreSettings(lockedPayload);
      setForm(lockedPayload);
      setLocationNotice({
        type: 'success',
        text: `Location locked & saved (${formatCoordinates(activeLat, activeLng)})! Customers now see this exact pinned map and directions link.`,
      });
    } catch (err) {
      setLocationNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to lock store location.',
      });
    } finally {
      setLockingLocation(false);
    }
  };

  const handleUnlockLocation = () => {
    setForm((prev) => ({ ...prev, locationLocked: false }));
    setLocationNotice({
      type: 'info',
      text: 'Location unlocked for adjustment. Drag the map pin, tap a new spot, or tap "Fetch Live Location", then click "Lock Location" to save.',
    });
  };

  const handleLogoFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setCompressingLogo(true);
    setLogoNotice(null);
    setFeedback(null);
    try {
      const compressed = await compressAppLogoToDataUrl(file);
      setForm((prev) => ({ ...prev, appLogoUrl: compressed.dataUrl }));
      setLogoNotice({
        type: 'success',
        text: `App Logo compressed cleanly (${compressed.width}×${compressed.height} px · ~${compressed.sizeKb} KB). Click "Save App Logo" to publish it live.`,
      });
    } catch (err) {
      setLogoNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to process App Logo image.',
      });
    } finally {
      setCompressingLogo(false);
    }
  };

  const handleSaveAppLogo = async () => {
    if (savingLogo || compressingLogo) return;
    setLogoNotice(null);
    setFeedback(null);
    setSavingLogo(true);
    try {
      await saveStoreSettings({
        ...form,
        appLogoUrl: (form.appLogoUrl ?? '').trim(),
      });
      setLogoNotice({
        type: 'success',
        text: form.appLogoUrl?.trim()
          ? 'App Logo saved to Cloud Firestore! Browser icon and PWA home-screen logo updated.'
          : 'Reset to default Shankar Drugs app icon.',
      });
    } catch (err) {
      setLogoNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save App Logo.',
      });
    } finally {
      setSavingLogo(false);
    }
  };

  const handleResetAppLogo = async () => {
    if (savingLogo || compressingLogo) return;
    setLogoNotice(null);
    setFeedback(null);
    setSavingLogo(true);
    try {
      const nextSettings: StoreSettings = { ...form, appLogoUrl: '' };
      await saveStoreSettings(nextSettings);
      setForm(nextSettings);
      setLogoNotice({
        type: 'success',
        text: 'App Logo reset to default Shankar Drugs icon.',
      });
    } catch (err) {
      setLogoNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to reset App Logo.',
      });
    } finally {
      setSavingLogo(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving || lockingLocation) return;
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
  const safeLogoPreview = sanitizeImageUrl(form.appLogoUrl, FIELD_LIMITS.appLogoUrl);
  const fallbackAddressQuery = `${form.address}, ${form.pinCode}`.trim() || 'Patahi, Motihari, Bihar 845457';
  const directionsPreviewUrl =
    sanitizeSafeHref(form.mapLink) ||
    (hasValidCoords && activeLat !== null && activeLng !== null
      ? buildGoogleMapsDirectionsUrl(activeLat, activeLng)
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fallbackAddressQuery)}`);

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-slate-200/80 rounded-xl p-5 sm:p-7 space-y-6"
    >
      <div className="pb-4 border-b border-slate-100">
        <h2 className="text-base font-bold text-slate-900">Store, Owner & App Settings</h2>
        <p className="text-xs text-slate-500 mt-1">
          Update the Business Name, Owner Name, Address, PIN, Phone, WhatsApp Order Number, PWA App
          Logo, and locked GPS store location shown on the storefront.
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
            Calling Phone Number (Call Now Button) *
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
          <p className="text-[11px] text-slate-500 mt-1">
            Used for direct one-tap calling from the top header &amp; store contact card.
          </p>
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

        {/* Admin-Only App Icon / Logo Management (Firestore-Based, No Firebase Storage) */}
        <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-900 inline-flex items-center gap-1.5">
                <ImageIcon className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                App Icon / Logo (Installable PWA Home-Screen Icon)
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Recommended Size:{' '}
                <span className="font-mono font-semibold text-slate-900">
                  512 × 512 px (1:1 Square)
                </span>
                , PNG/JPG, lightweight under 300 KB. Uploaded logos are automatically resized to
                512×512 and saved directly in Cloud Firestore.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {form.appLogoUrl?.trim() && (
                <button
                  type="button"
                  disabled={savingLogo || compressingLogo}
                  onClick={() => void handleResetAppLogo()}
                  className="inline-flex items-center gap-1.5 px-3 h-9 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Reset Default
                </button>
              )}
              <button
                type="button"
                disabled={savingLogo || compressingLogo}
                onClick={() => void handleSaveAppLogo()}
                className="inline-flex items-center gap-1.5 px-3.5 h-9 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer"
              >
                {savingLogo ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                    Saving Logo...
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    Save App Logo
                  </>
                )}
              </button>
            </div>
          </div>

          {logoNotice && (
            <div
              role="status"
              className={`p-3 rounded-lg border text-xs leading-relaxed flex items-start gap-2 ${
                logoNotice.type === 'success'
                  ? 'bg-teal-50 border-teal-200 text-teal-900'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {logoNotice.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span>{logoNotice.text}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            {/* Live 1:1 Home-Screen Icon Preview */}
            <div className="flex items-center gap-3 shrink-0">
              <div className="w-20 h-20 rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-xs shrink-0">
                <img
                  src={safeLogoPreview || '/pwa-192x192.png'}
                  alt="App Icon preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="sm:hidden text-xs text-slate-600">
                <p className="font-semibold text-slate-900">
                  {safeLogoPreview ? 'Custom App Logo' : 'Default Store Icon'}
                </p>
                <p className="text-[11px] text-slate-500">512 × 512 px · 1:1 Square</p>
              </div>
            </div>

            {/* Upload Control + Optional Direct URL */}
            <div className="flex-1 w-full space-y-2.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <label
                  htmlFor="app-logo-file"
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border border-dashed transition-colors ${
                    compressingLogo
                      ? 'bg-teal-50 border-teal-300 text-teal-800 cursor-wait'
                      : 'bg-white border-slate-300 text-slate-800 hover:border-teal-600 hover:bg-teal-50/40 cursor-pointer'
                  }`}
                >
                  {compressingLogo ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-teal-700" aria-hidden="true" />
                      Resizing to 512×512...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4 text-teal-700" aria-hidden="true" />
                      {safeLogoPreview ? 'Change App Logo' : 'Upload App Logo'}
                    </>
                  )}
                  <input
                    id="app-logo-file"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={compressingLogo || savingLogo}
                    onChange={(e) => void handleLogoFileChange(e)}
                    className="sr-only"
                  />
                </label>

                {form.appLogoUrl?.startsWith('data:image/') && (
                  <span className="text-[11px] font-medium text-teal-800">
                    512×512 ready (~{estimateDataUrlSizeKb(form.appLogoUrl)} KB)
                  </span>
                )}
              </div>

              <input
                id="app-logo-url"
                type="text"
                maxLength={2000}
                value={form.appLogoUrl?.startsWith('data:image/') ? '' : (form.appLogoUrl ?? '')}
                onChange={(e) => setForm((f) => ({ ...f, appLogoUrl: e.target.value }))}
                placeholder={
                  form.appLogoUrl?.startsWith('data:image/')
                    ? 'Uploaded 512×512 logo ready — or paste an https:// image URL to replace'
                    : 'Optional: paste direct square logo URL (https://...)'
                }
                aria-label="Optional App Logo direct image URL"
                className="w-full h-9 px-3 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
              />
            </div>
          </div>
        </div>

        {/* Dedicated Store GPS Pin & Location Lock Panel */}
        <div className="md:col-span-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="text-sm font-bold text-slate-900 inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                  Store Map Location & GPS Pin
                </h3>
                {isLocked ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 bg-emerald-100/90 border border-emerald-200 rounded-md">
                    <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                    Location Locked
                  </span>
                ) : hasValidCoords ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-semibold text-amber-900 bg-amber-100 border border-amber-200 rounded-md">
                    <Unlock className="w-3 h-3 shrink-0" aria-hidden="true" />
                    Unlocked — Ready to Lock
                  </span>
                ) : null}
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Stand at {form.businessName || 'your store'}, tap{' '}
                <span className="font-semibold text-slate-800">Fetch Live Location</span>, adjust
                the pin if needed, and click{' '}
                <span className="font-semibold text-slate-800">Lock Location</span> so buyers
                always get accurate Google Maps directions.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={fetchingLocation || lockingLocation}
                onClick={handleFetchLiveLocation}
                className="inline-flex items-center gap-1.5 px-3.5 h-9 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer"
              >
                {fetchingLocation ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                    Fetching GPS...
                  </>
                ) : (
                  <>
                    <Crosshair className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    {isLocked ? 'Re-fetch Live Location' : 'Fetch Live Location'}
                  </>
                )}
              </button>

              {isLocked ? (
                <button
                  type="button"
                  disabled={fetchingLocation || lockingLocation}
                  onClick={handleUnlockLocation}
                  className="inline-flex items-center gap-1.5 px-3.5 h-9 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer"
                >
                  <Unlock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Unlock / Adjust
                </button>
              ) : (
                <button
                  type="button"
                  disabled={lockingLocation || fetchingLocation || !hasValidCoords}
                  onClick={() => void handleLockLocation()}
                  className="inline-flex items-center gap-1.5 px-3.5 h-9 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {lockingLocation ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                      Locking...
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Lock Location
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Locked Location Summary Bar */}
          {isLocked && activeLat !== null && activeLng !== null && (
            <div className="p-3.5 bg-emerald-50/80 border border-emerald-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-emerald-950">
              <div className="space-y-0.5">
                <p className="font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  Exact store pin is locked in Cloud Firestore
                </p>
                <p className="text-emerald-900/85">
                  Coordinates:{' '}
                  <span className="font-mono font-semibold tabular-nums">
                    {formatCoordinates(activeLat, activeLng)}
                  </span>{' '}
                  · {form.address} ({form.pinCode})
                </p>
              </div>
              <a
                href={directionsPreviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline whitespace-nowrap shrink-0"
              >
                Test Directions
                <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>
            </div>
          )}

          {/* Location Fetch / Lock Feedback (English + Hindi friendly) */}
          {locationNotice && (
            <div
              role="status"
              className={`p-3 rounded-lg border text-xs leading-relaxed flex items-start gap-2 ${
                locationNotice.type === 'success'
                  ? 'bg-teal-50 border-teal-200 text-teal-900'
                  : locationNotice.type === 'info'
                    ? 'bg-sky-50 border-sky-200 text-sky-900'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {locationNotice.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span>{locationNotice.text}</span>
            </div>
          )}

          {/* Live Map Preview with Draggable Pin */}
          <div className="rounded-xl overflow-hidden border border-slate-200 bg-white">
            <StoreMapView
              lat={activeLat}
              lng={activeLng}
              fallbackQuery={form.mapEmbedQuery?.trim() || fallbackAddressQuery}
              businessName={form.businessName || 'Shankar Drugs'}
              address={form.address}
              pinCode={form.pinCode}
              directionsUrl={directionsPreviewUrl}
              draggable={!isLocked}
              locked={isLocked}
              panSignal={panSignal}
              heightClassName="h-[290px] sm:h-[320px]"
              onPositionChange={(nextLat, nextLng) => {
                applyCoordinates(nextLat, nextLng, { pan: false, unlock: true });
                setGpsAccuracyMeters(null);
              }}
            />
            <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              {hasValidCoords && activeLat !== null && activeLng !== null ? (
                <span className="inline-flex items-center gap-1.5">
                  {!isLocked ? (
                    <>
                      <Move className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                      Drag the pin or tap anywhere on the map to fine-tune the exact shop spot
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                      Pin locked at{' '}
                      <span className="font-mono font-medium text-slate-900 tabular-nums">
                        {formatCoordinates(activeLat, activeLng)}
                      </span>
                    </>
                  )}
                </span>
              ) : (
                <span>
                  Showing address preview. Tap <strong>Fetch Live Location</strong> at your shop to
                  place an exact GPS pin.
                </span>
              )}

              {gpsAccuracyMeters !== null && !isLocked && (
                <span className="font-mono text-[11px] text-teal-800 tabular-nums">
                  GPS accuracy: ±{gpsAccuracyMeters} m
                </span>
              )}
            </div>
          </div>

          {/* Fine-tune Latitude, Longitude, Directions Link & Query */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label htmlFor="set-lat" className="block text-xs font-medium text-slate-700 mb-1">
                Latitude (GPS Pin)
              </label>
              <input
                id="set-lat"
                type="text"
                inputMode="decimal"
                disabled={isLocked}
                value={latInput}
                onChange={(e) => handleManualLatChange(e.target.value)}
                placeholder="e.g., 26.645120"
                className="w-full h-10 px-3 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 disabled:bg-slate-100 disabled:text-slate-500"
              />
            </div>

            <div>
              <label htmlFor="set-lng" className="block text-xs font-medium text-slate-700 mb-1">
                Longitude (GPS Pin)
              </label>
              <input
                id="set-lng"
                type="text"
                inputMode="decimal"
                disabled={isLocked}
                value={lngInput}
                onChange={(e) => handleManualLngChange(e.target.value)}
                placeholder="e.g., 85.123450"
                className="w-full h-10 px-3 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 disabled:bg-slate-100 disabled:text-slate-500"
              />
            </div>

            <div>
              <label
                htmlFor="set-map-link"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Google Maps Directions Link
              </label>
              <input
                id="set-map-link"
                type="url"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.mapLink}
                value={form.mapLink}
                onChange={(e) => handleMapLinkChange(e.target.value)}
                placeholder="https://www.google.com/maps/dir/?api=1&destination=..."
                className="w-full h-10 px-3 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 disabled:bg-slate-100 disabled:text-slate-500"
              />
            </div>

            <div>
              <label
                htmlFor="set-map-query"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Embedded Map Location Query
              </label>
              <input
                id="set-map-query"
                type="text"
                disabled={isLocked}
                maxLength={FIELD_LIMITS.mapEmbedQuery}
                value={form.mapEmbedQuery}
                onChange={(e) => handleMapQueryChange(e.target.value)}
                placeholder="Patahi, Motihari, Bihar 845457, India"
                className="w-full h-10 px-3 text-xs font-mono bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 disabled:bg-slate-100 disabled:text-slate-500"
              />
            </div>
          </div>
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
          disabled={saving || lockingLocation}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
        >
          <Save className="w-4 h-4 shrink-0" aria-hidden="true" />
          {saving ? 'Saving Settings...' : 'Save Store & Owner Settings'}
        </button>
      </div>
    </form>
  );
}
