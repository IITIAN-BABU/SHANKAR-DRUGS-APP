import type { StoreSettings } from '../types';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface ResolvedStoreLocation extends LatLngPoint {
  locked: boolean;
}

export function isValidLatitude(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= -90 && val <= 90;
}

export function isValidLongitude(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= -180 && val <= 180;
}

export function isValidLatLng(lat: unknown, lng: unknown): boolean {
  return isValidLatitude(lat) && isValidLongitude(lng);
}

export function roundCoord(value: number): number {
  return Number(value.toFixed(6));
}

export function formatCoordinates(lat: number, lng: number): string {
  return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
}

export function buildCoordQuery(lat: number, lng: number): string {
  return `${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export function buildGoogleMapsPinUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

export function buildGoogleMapsDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(6)},${lng.toFixed(6)}`;
}

/**
 * Extracts latitude and longitude from either a plain "lat, lng" string
 * or a Google Maps URL containing query=, destination=, q=, or @lat,lng.
 */
export function parseLatLngFromText(raw?: string): LatLngPoint | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Direct "lat, lng" format
  const directMatch = trimmed.match(/^(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (directMatch) {
    const lat = Number(directMatch[1]);
    const lng = Number(directMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { lat: roundCoord(lat), lng: roundCoord(lng) };
    }
  }

  // Embedded in Google Maps URL (?query=lat,lng, ?destination=lat,lng, ?q=lat,lng, or @lat,lng)
  const urlCoordMatch = trimmed.match(
    /(?:[?&](?:query|q|destination|ll)=|@)(-?\d{1,2}(?:\.\d+)?)(?:%2C|,)\s*(-?\d{1,3}(?:\.\d+)?)/i,
  );
  if (urlCoordMatch) {
    const lat = Number(urlCoordMatch[1]);
    const lng = Number(urlCoordMatch[2]);
    if (isValidLatLng(lat, lng)) {
      return { lat: roundCoord(lat), lng: roundCoord(lng) };
    }
  }

  return null;
}

/**
 * Resolves exact store coordinates from StoreSettings, falling back cleanly to
 * parsing coordinates stored in mapEmbedQuery or mapLink if Firestore rules
 * haven't yet been updated to store dedicated latitude/longitude fields.
 */
export function resolveStoreCoordinates(settings: StoreSettings): ResolvedStoreLocation | null {
  if (isValidLatLng(settings.latitude, settings.longitude)) {
    return {
      lat: roundCoord(settings.latitude as number),
      lng: roundCoord(settings.longitude as number),
      locked: Boolean(settings.locationLocked),
    };
  }

  const fromQuery = parseLatLngFromText(settings.mapEmbedQuery);
  if (fromQuery) {
    return {
      ...fromQuery,
      locked: settings.locationLocked !== false,
    };
  }

  const fromLink = parseLatLngFromText(settings.mapLink);
  if (fromLink) {
    return {
      ...fromLink,
      locked: settings.locationLocked !== false,
    };
  }

  return null;
}
