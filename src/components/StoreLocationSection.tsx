import { Clock, ExternalLink, MapPin, MessageCircle, Phone, User } from 'lucide-react';
import type { StoreSettings } from '../types';
import { buildDirectWhatsAppUrl } from '../lib/whatsapp';

interface StoreLocationSectionProps {
  settings: StoreSettings;
}

export function StoreLocationSection({ settings }: StoreLocationSectionProps) {
  const mapQuery = encodeURIComponent(
    settings.mapEmbedQuery?.trim() || `${settings.address}, ${settings.pinCode}`,
  );
  const embedSrc = `https://maps.google.com/maps?q=${mapQuery}&t=&z=14&ie=UTF8&iwloc=&output=embed`;
  const directionsUrl =
    settings.mapLink?.trim() ||
    `https://www.google.com/maps/search/?api=1&query=${mapQuery}`;
  const telHref = `tel:${settings.phoneNumber.replace(/[^0-9+]/g, '')}`;
  const directWhatsappUrl = buildDirectWhatsAppUrl(settings);

  return (
    <section
      id="location"
      aria-labelledby="location-heading"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12"
    >
      <div className="mb-6">
        <h2
          id="location-heading"
          className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900"
        >
          Store Details & Location
        </h2>
        <p className="text-sm text-slate-500 mt-1.5">
          Visit {settings.businessName} for counter billing or reach out directly by phone and WhatsApp.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Store & Owner Information */}
        <div className="lg:col-span-5 bg-white border border-slate-200/80 rounded-xl p-6 sm:p-7 flex flex-col justify-between gap-6">
          <div className="space-y-5">
            <div className="pb-5 border-b border-slate-100">
              <h3 className="text-xl font-bold text-slate-900">{settings.businessName}</h3>
              <p className="text-sm text-slate-500 mt-0.5">
                {settings.tagline || 'Wholesale Medical Store'}
              </p>
            </div>

            <dl className="space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <User className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <dt className="text-xs font-medium text-slate-500">Owner / Proprietor</dt>
                  <dd className="text-slate-900 font-semibold mt-0.5">{settings.ownerName}</dd>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <dt className="text-xs font-medium text-slate-500">Store Address</dt>
                  <dd className="text-slate-800 mt-0.5 leading-relaxed">
                    {settings.address} —{' '}
                    <span className="font-mono tabular-nums font-medium">
                      PIN: {settings.pinCode}
                    </span>
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <dt className="text-xs font-medium text-slate-500">Phone & WhatsApp Desk</dt>
                  <dd className="mt-0.5 space-y-0.5 font-mono tabular-nums text-slate-900">
                    <div>
                      <a href={telHref} className="hover:text-teal-800 hover:underline">
                        {settings.phoneNumber}
                      </a>
                    </div>
                    <div className="text-xs text-slate-500 font-sans">
                      WhatsApp:{' '}
                      <span className="font-mono text-slate-700">{settings.whatsappNumber}</span>
                    </div>
                  </dd>
                </div>
              </div>

              {settings.businessHours && (
                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-teal-700 mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Business Hours</dt>
                    <dd className="text-slate-800 mt-0.5">{settings.businessHours}</dd>
                  </div>
                </div>
              )}
            </dl>
          </div>

          <div className="pt-5 border-t border-slate-100 flex flex-wrap gap-3">
            <a
              href={directWhatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              WhatsApp Store
            </a>
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
            >
              <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
              Get Directions
            </a>
          </div>
        </div>

        {/* Right: Embedded Google Maps Location View */}
        <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-xl overflow-hidden flex flex-col min-h-[340px]">
          <iframe
            title={`${settings.businessName} location map`}
            src={embedSrc}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="w-full flex-1 min-h-[300px] lg:h-full border-0"
          />
          <div className="px-5 py-3 bg-slate-50/80 border-t border-slate-200/80 flex items-center justify-between gap-4 text-xs text-slate-600">
            <span className="truncate">
              {settings.address} ({settings.pinCode})
            </span>
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-teal-800 hover:underline whitespace-nowrap shrink-0"
            >
              Open in Maps
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
