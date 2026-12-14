import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import { useEffect, useState } from 'react';
import { buildCoordQuery, buildGoogleMapsDirectionsUrl, roundCoord } from '../lib/location';
import { sanitizeSafeHref } from '../lib/sanitize';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() ?? '';

interface StoreMapViewProps {
  lat: number | null;
  lng: number | null;
  fallbackQuery: string;
  businessName: string;
  address: string;
  pinCode: string;
  directionsUrl?: string;
  draggable?: boolean;
  locked?: boolean;
  /** Increment to pan and zoom the map camera to the latest lat/lng (e.g., after GPS fetch). */
  panSignal?: number;
  heightClassName?: string;
  onPositionChange?: (lat: number, lng: number) => void;
}

interface CameraControllerProps {
  lat: number;
  lng: number;
  panSignal: number;
}

function CameraController({ lat, lng, panSignal }: CameraControllerProps) {
  const map = useMap();

  useEffect(() => {
    if (!map || panSignal <= 0) return;
    map.panTo({ lat, lng });
    const currentZoom = map.getZoom();
    if (typeof currentZoom === 'number' && currentZoom < 16) {
      map.setZoom(17);
    }
  }, [map, lat, lng, panSignal]);

  return null;
}

interface StoreMarkerProps {
  lat: number;
  lng: number;
  businessName: string;
  address: string;
  pinCode: string;
  directionsUrl: string;
  draggable: boolean;
  locked: boolean;
  onPositionChange?: (lat: number, lng: number) => void;
}

function StoreMarker({
  lat,
  lng,
  businessName,
  address,
  pinCode,
  directionsUrl,
  draggable,
  locked,
  onPositionChange,
}: StoreMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(false);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat, lng }}
        draggable={draggable}
        title={draggable ? 'Drag pin to adjust store entrance' : businessName}
        onClick={() => {
          if (!draggable) {
            setInfoOpen((prev) => !prev);
          }
        }}
        onDragEnd={(event) => {
          if (!draggable || !onPositionChange) return;
          const nextLat = event.latLng?.lat();
          const nextLng = event.latLng?.lng();
          if (typeof nextLat === 'number' && typeof nextLng === 'number') {
            onPositionChange(roundCoord(nextLat), roundCoord(nextLng));
          }
        }}
      >
        <Pin
          background={locked ? '#0F766E' : '#0D9488'}
          borderColor={locked ? '#115E59' : '#0F766E'}
          glyphColor="#FFFFFF"
          scale={draggable ? 1.2 : 1.1}
        />
      </AdvancedMarker>

      {!draggable && infoOpen && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={240}
          onCloseClick={() => setInfoOpen(false)}
        >
          <div className="p-1 text-slate-800 space-y-1">
            <p className="text-xs font-bold text-slate-900">{businessName}</p>
            <p className="text-[11px] text-slate-600 leading-snug">
              {address} ({pinCode})
            </p>
            <a
              href={directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-[11px] font-semibold text-teal-700 hover:underline pt-0.5"
            >
              Get Directions →
            </a>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function StoreMapView({
  lat,
  lng,
  fallbackQuery,
  businessName,
  address,
  pinCode,
  directionsUrl,
  draggable = false,
  locked = false,
  panSignal = 0,
  heightClassName = 'h-[300px]',
  onPositionChange,
}: StoreMapViewProps) {
  const [quotaFallback, setQuotaFallback] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setQuotaFallback(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const hasValidCoords =
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180;

  const resolvedDirections =
    sanitizeSafeHref(directionsUrl) ||
    (hasValidCoords
      ? buildGoogleMapsDirectionsUrl(lat, lng)
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(fallbackQuery)}`);

  // Use interactive Google Maps JavaScript SDK when API key is configured, coordinates exist, and quota is healthy
  if (MAPS_API_KEY && hasValidCoords && !quotaFallback) {
    const handleMapClick = (event: MapMouseEvent) => {
      if (!draggable || !onPositionChange) return;
      const clicked = event.detail.latLng;
      if (clicked && typeof clicked.lat === 'number' && typeof clicked.lng === 'number') {
        onPositionChange(roundCoord(clicked.lat), roundCoord(clicked.lng));
      }
    };

    return (
      <div className={`w-full ${heightClassName} relative bg-slate-100`}>
        <APIProvider
          apiKey={MAPS_API_KEY}
          libraries={['marker']}
          language="en"
          region="IN"
        >
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={{ lat, lng }}
            defaultZoom={17}
            gestureHandling="greedy"
            streetViewControl={false}
            fullscreenControl={false}
            mapTypeControl={true}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            onClick={handleMapClick}
            className="w-full h-full"
          >
            <CameraController lat={lat} lng={lng} panSignal={panSignal} />
            <StoreMarker
              lat={lat}
              lng={lng}
              businessName={businessName}
              address={address}
              pinCode={pinCode}
              directionsUrl={resolvedDirections}
              draggable={draggable}
              locked={locked}
              onPositionChange={onPositionChange}
            />
          </GoogleMap>
        </APIProvider>
      </div>
    );
  }

  // Graceful embed fallback when coordinates are not yet fetched or Maps JS quota fallback is active
  const embedQuery = hasValidCoords ? buildCoordQuery(lat, lng) : fallbackQuery;
  const embedSrc = `https://maps.google.com/maps?q=${encodeURIComponent(embedQuery)}&t=&z=${
    hasValidCoords ? 17 : 14
  }&ie=UTF8&iwloc=&output=embed`;

  return (
    <div className={`w-full ${heightClassName} bg-slate-100`}>
      <iframe
        title={`${businessName} location map`}
        src={embedSrc}
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        className="w-full h-full border-0"
      />
    </div>
  );
}
