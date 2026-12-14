import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type { Banner, Medicine, StoreSettings } from '../types';
import { DEFAULT_BANNERS, FIELD_LIMITS, PATTERNS } from './constants';
import { DEMO_MEDICINES_50 } from './demoMedicines';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { isValidLatLng, roundCoord } from './location';
import { sanitizeImageUrl, sanitizeSafeHref, sanitizeText } from './sanitize';

function assertAdminSession(): void {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.isAnonymous) {
    throw new Error('Your admin session has expired. Please sign in again to save changes.');
  }
}

function clampString(
  value: string | undefined,
  max: number,
  options?: { multiline?: boolean },
): string {
  return sanitizeText(value, max, options);
}

function isPermissionDeniedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = 'code' in error ? String((error as { code?: unknown }).code) : '';
  const message = 'message' in error ? String((error as { message?: unknown }).message) : '';
  return (
    code === 'permission-denied' ||
    code === 'firestore/permission-denied' ||
    message.toLowerCase().includes('missing or insufficient permissions')
  );
}

export async function saveStoreSettings(input: StoreSettings): Promise<void> {
  assertAdminSession();
  const path = 'storeSettings/main';
  const pinCode = clampString(input.pinCode, FIELD_LIMITS.pinCode);
  const whatsappNumber = clampString(input.whatsappNumber, FIELD_LIMITS.whatsappNumber);

  if (!PATTERNS.pinCode.test(pinCode)) {
    throw new Error('PIN code must contain 4 to 12 digits.');
  }
  if (!PATTERNS.whatsappNumber.test(whatsappNumber)) {
    throw new Error('WhatsApp number must contain 8 to 20 digits (spaces, + or - allowed).');
  }

  const rawMapLink = (input.mapLink ?? '').trim();
  const safeMapLink = rawMapLink ? sanitizeSafeHref(rawMapLink, { maxLength: FIELD_LIMITS.mapLink }) : '';
  if (rawMapLink && !safeMapLink) {
    throw new Error('Google Maps Directions Link must be a valid https:// URL.');
  }

  const basePayload: Record<string, unknown> = {
    businessName: clampString(input.businessName, FIELD_LIMITS.businessName),
    tagline: clampString(input.tagline, FIELD_LIMITS.tagline),
    ownerName: clampString(input.ownerName, FIELD_LIMITS.ownerName),
    address: clampString(input.address, FIELD_LIMITS.address),
    pinCode,
    phoneNumber: clampString(input.phoneNumber, FIELD_LIMITS.phoneNumber),
    whatsappNumber,
    mapLink: safeMapLink,
    mapEmbedQuery: clampString(input.mapEmbedQuery, FIELD_LIMITS.mapEmbedQuery),
    businessHours: clampString(input.businessHours, FIELD_LIMITS.businessHours),
    orderNote: clampString(input.orderNote, FIELD_LIMITS.orderNote, { multiline: true }),
    updatedAt: serverTimestamp(),
  };

  if (
    !basePayload.businessName ||
    !basePayload.ownerName ||
    !basePayload.address ||
    !basePayload.phoneNumber
  ) {
    throw new Error('Business Name, Owner Name, Address, and Phone Number are required.');
  }

  const extendedPayload: Record<string, unknown> = { ...basePayload };
  const hasCoords = isValidLatLng(input.latitude, input.longitude);
  if (hasCoords) {
    extendedPayload.latitude = roundCoord(input.latitude as number);
    extendedPayload.longitude = roundCoord(input.longitude as number);
  }
  if (typeof input.locationLocked === 'boolean') {
    extendedPayload.locationLocked = hasCoords ? input.locationLocked : false;
  }
  if (typeof input.bannerAutoSlideDefault === 'boolean') {
    extendedPayload.bannerAutoSlideDefault = input.bannerAutoSlideDefault;
  }
  if (typeof input.bannerTitle === 'string') {
    extendedPayload.bannerTitle = clampString(input.bannerTitle, FIELD_LIMITS.bannerTitle);
  }
  if (typeof input.bannerSubtitle === 'string') {
    extendedPayload.bannerSubtitle = clampString(input.bannerSubtitle, FIELD_LIMITS.bannerSubtitle, {
      multiline: true,
    });
  }
  if (typeof input.bannerCtaLabel === 'string') {
    extendedPayload.bannerCtaLabel = clampString(input.bannerCtaLabel, FIELD_LIMITS.bannerCtaLabel);
  }
  if (typeof input.bannerCtaLink === 'string') {
    const rawCtaLink = input.bannerCtaLink.trim();
    const safeCtaLink = rawCtaLink
      ? sanitizeSafeHref(rawCtaLink, { allowAnchor: true, maxLength: FIELD_LIMITS.bannerCtaLink })
      : '';
    if (rawCtaLink && !safeCtaLink) {
      throw new Error('Action Button Link must be a valid https:// URL or section anchor (e.g. #catalog).');
    }
    extendedPayload.bannerCtaLink = safeCtaLink;
  }
  if (typeof input.appLogoUrl === 'string') {
    const rawLogo = input.appLogoUrl.trim();
    const safeLogo = rawLogo ? sanitizeImageUrl(rawLogo, FIELD_LIMITS.appLogoUrl) : '';
    if (rawLogo && !safeLogo) {
      throw new Error('App Logo must be a valid uploaded PNG/JPG/WebP image or an https:// image URL.');
    }
    extendedPayload.appLogoUrl = safeLogo;
  }

  try {
    await setDoc(doc(db, 'storeSettings', 'main'), extendedPayload, { merge: false });
  } catch (error) {
    if (isPermissionDeniedError(error) && Object.keys(extendedPayload).length > Object.keys(basePayload).length) {
      if (typeof input.appLogoUrl === 'string' && input.appLogoUrl.trim().length > 0) {
        throw new Error(
          'Firestore security rules blocked saving the App Logo (appLogoUrl field). Please copy and publish the updated firestore.rules in Firebase Console -> Firestore Database -> Rules.',
        );
      }
      try {
        // Fallback if the user's published Firestore rules don't yet list extended optional fields;
        // coordinates are already preserved in mapEmbedQuery & mapLink.
        await setDoc(doc(db, 'storeSettings', 'main'), basePayload, { merge: false });
        return;
      } catch (retryError) {
        handleFirestoreError(retryError, OperationType.WRITE, path);
      }
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface MedicineInput {
  name: string;
  brand: string;
  salt: string;
  category: string;
  packUnit: string;
  mrp?: number | null;
  inStock: boolean;
}

export async function createMedicine(input: MedicineInput): Promise<void> {
  assertAdminSession();
  const path = 'medicines';
  const name = clampString(input.name, FIELD_LIMITS.medicineName);
  const brand = clampString(input.brand, FIELD_LIMITS.brand);
  const salt = clampString(input.salt, FIELD_LIMITS.salt);
  const category = clampString(input.category, FIELD_LIMITS.category) || 'Other';
  const packUnit = clampString(input.packUnit, FIELD_LIMITS.packUnit) || 'Strip';

  if (!name || !brand) {
    throw new Error('Medicine Name and Brand/Company are required.');
  }

  const payload: Record<string, unknown> = {
    name,
    brand,
    salt,
    category,
    packUnit,
    inStock: Boolean(input.inStock),
    isPublic: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (typeof input.mrp === 'number' && Number.isFinite(input.mrp) && input.mrp >= 0 && input.mrp <= 1000000) {
    payload.mrp = Number(input.mrp.toFixed(2));
  }

  try {
    await addDoc(collection(db, path), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMedicine(id: string, input: MedicineInput): Promise<void> {
  assertAdminSession();
  const path = `medicines/${id}`;
  const name = clampString(input.name, FIELD_LIMITS.medicineName);
  const brand = clampString(input.brand, FIELD_LIMITS.brand);
  const salt = clampString(input.salt, FIELD_LIMITS.salt);
  const category = clampString(input.category, FIELD_LIMITS.category) || 'Other';
  const packUnit = clampString(input.packUnit, FIELD_LIMITS.packUnit) || 'Strip';

  if (!name || !brand) {
    throw new Error('Medicine Name and Brand/Company are required.');
  }

  const payload: Record<string, unknown> = {
    name,
    brand,
    salt,
    category,
    packUnit,
    inStock: Boolean(input.inStock),
    isPublic: true,
    updatedAt: serverTimestamp(),
  };

  if (typeof input.mrp === 'number' && Number.isFinite(input.mrp) && input.mrp >= 0 && input.mrp <= 1000000) {
    payload.mrp = Number(input.mrp.toFixed(2));
  } else {
    payload.mrp = deleteField();
  }

  try {
    await updateDoc(doc(db, 'medicines', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleMedicineStock(id: string, nextInStock: boolean): Promise<void> {
  assertAdminSession();
  const path = `medicines/${id}`;
  try {
    await updateDoc(doc(db, 'medicines', id), {
      inStock: Boolean(nextInStock),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMedicine(id: string): Promise<void> {
  assertAdminSession();
  const path = `medicines/${id}`;
  try {
    await deleteDoc(doc(db, 'medicines', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function reassignMedicinesCategory(
  medicineIds: string[],
  nextCategory = 'Other',
): Promise<void> {
  assertAdminSession();
  if (medicineIds.length === 0) return;
  const path = 'medicines';
  const safeCategory = clampString(nextCategory, FIELD_LIMITS.category) || 'Other';
  try {
    const chunkSize = 400;
    for (let i = 0; i < medicineIds.length; i += chunkSize) {
      const chunk = medicineIds.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      chunk.forEach((id) => {
        batch.update(doc(db, path, id), {
          category: safeCategory,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function reassignMedicinesPackUnit(
  medicineIds: string[],
  nextPackUnit = 'Other',
): Promise<void> {
  assertAdminSession();
  if (medicineIds.length === 0) return;
  const path = 'medicines';
  const safePackUnit = clampString(nextPackUnit, FIELD_LIMITS.packUnit) || 'Other';
  try {
    const chunkSize = 400;
    for (let i = 0; i < medicineIds.length; i += chunkSize) {
      const chunk = medicineIds.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      chunk.forEach((id) => {
        batch.update(doc(db, path, id), {
          packUnit: safePackUnit,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function seedDemoMedicines(existingIds: Set<string>): Promise<number> {
  assertAdminSession();
  const path = 'medicines';
  const toCreate = DEMO_MEDICINES_50.filter((med) => !existingIds.has(med.id));
  if (toCreate.length === 0) return 0;

  const commitBatch = async (includeIsDemoFlag: boolean) => {
    const batch = writeBatch(db);
    toCreate.forEach((med) => {
      const ref = doc(db, path, med.id);
      const payload: Record<string, unknown> = {
        name: clampString(med.name, FIELD_LIMITS.medicineName),
        brand: clampString(med.brand, FIELD_LIMITS.brand),
        salt: clampString(med.salt, FIELD_LIMITS.salt),
        category: clampString(med.category, FIELD_LIMITS.category) || 'Other',
        packUnit: clampString(med.packUnit, FIELD_LIMITS.packUnit) || 'Other',
        inStock: Boolean(med.inStock),
        isPublic: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (includeIsDemoFlag) {
        payload.isDemo = true;
      }
      if (typeof med.mrp === 'number' && Number.isFinite(med.mrp)) {
        payload.mrp = Number(med.mrp.toFixed(2));
      }
      batch.set(ref, payload);
    });
    await batch.commit();
  };

  try {
    await commitBatch(true);
    return toCreate.length;
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      try {
        // Fallback if the user's published Firestore rules don't yet list `isDemo` in hasOnly();
        // deterministic `demo_med_*` document IDs still identify all demo records cleanly.
        await commitBatch(false);
        return toCreate.length;
      } catch (retryError) {
        handleFirestoreError(retryError, OperationType.WRITE, path);
      }
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeDemoMedicines(demoIds: string[]): Promise<number> {
  assertAdminSession();
  if (demoIds.length === 0) return 0;
  const path = 'medicines';
  try {
    const chunkSize = 400;
    for (let i = 0; i < demoIds.length; i += chunkSize) {
      const chunk = demoIds.slice(i, i + chunkSize);
      const batch = writeBatch(db);
      chunk.forEach((id) => {
        batch.delete(doc(db, path, id));
      });
      await batch.commit();
    }
    return demoIds.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface BannerInput {
  title: string;
  subtitle: string;
  desktopImageUrl: string;
  mobileImageUrl: string;
  ctaLabel: string;
  ctaLink: string;
  active: boolean;
  sortOrder: number;
}

export async function createBanner(input: BannerInput): Promise<void> {
  assertAdminSession();
  const path = 'banners';
  const rawDesktopInput = (input.desktopImageUrl ?? '').trim();
  const rawMobileInput = (input.mobileImageUrl ?? '').trim();
  const rawDesktop = rawDesktopInput ? sanitizeImageUrl(rawDesktopInput, FIELD_LIMITS.bannerImageUrl) : '';
  const rawMobile = rawMobileInput ? sanitizeImageUrl(rawMobileInput, FIELD_LIMITS.bannerImageUrl) : '';
  if (rawDesktopInput && !rawDesktop) {
    throw new Error('Desktop banner must be a valid uploaded JPG/PNG/WebP image or an https:// image URL.');
  }
  if (rawMobileInput && !rawMobile) {
    throw new Error('Mobile banner must be a valid uploaded JPG/PNG/WebP image or an https:// image URL.');
  }
  if (!rawDesktop && !rawMobile) {
    throw new Error('Please select or paste a banner image.');
  }

  // Never duplicate a large base64 Data URL into the empty viewport slot (saves 50% Firestore doc size;
  // storefront & admin automatically fall back to whichever viewport image is set).
  const isDataUrlDesktop = rawDesktop.startsWith('data:image/');
  const isDataUrlMobile = rawMobile.startsWith('data:image/');
  const desktopImageUrl = rawDesktop || (isDataUrlMobile ? '' : rawMobile);
  const mobileImageUrl = rawMobile || (isDataUrlDesktop ? '' : rawDesktop);

  if (desktopImageUrl.length + mobileImageUrl.length > 900_000) {
    throw new Error(
      'Combined Desktop and Mobile image size is too large for one banner document. Try uploading a single image or smaller photos.',
    );
  }

  const rawCtaLink = (input.ctaLink ?? '').trim();
  const safeCtaLink = rawCtaLink
    ? sanitizeSafeHref(rawCtaLink, { allowAnchor: true, maxLength: FIELD_LIMITS.bannerCtaLink })
    : '';
  if (rawCtaLink && !safeCtaLink) {
    throw new Error('Action Button Link must be a valid https:// URL or section anchor (e.g. #catalog).');
  }

  const title = clampString(input.title, FIELD_LIMITS.bannerTitle);
  const sortOrder = Math.max(0, Math.min(999, Math.round(Number(input.sortOrder) || 0)));

  const buildPayload = (titleValue: string) => ({
    title: titleValue,
    subtitle: clampString(input.subtitle, FIELD_LIMITS.bannerSubtitle, { multiline: true }),
    desktopImageUrl,
    mobileImageUrl,
    ctaLabel: clampString(input.ctaLabel, FIELD_LIMITS.bannerCtaLabel),
    ctaLink: safeCtaLink,
    active: Boolean(input.active),
    sortOrder,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await addDoc(collection(db, path), buildPayload(title));
  } catch (error) {
    // Backwards-compatible fallback if the user's live Firestore rules still check title.size() >= 1
    if (!title && isPermissionDeniedError(error)) {
      try {
        await addDoc(collection(db, path), buildPayload(' '));
        return;
      } catch (retryError) {
        if ((isDataUrlDesktop || isDataUrlMobile) && isPermissionDeniedError(retryError)) {
          throw new Error(
            'Firestore security rules blocked saving the compressed banner image (older rules limit image fields to 1,000 characters). Please copy the updated firestore.rules into Firebase Console -> Firestore Database -> Rules and publish.',
          );
        }
        handleFirestoreError(retryError, OperationType.CREATE, path);
      }
    }
    if ((isDataUrlDesktop || isDataUrlMobile) && isPermissionDeniedError(error)) {
      throw new Error(
        'Firestore security rules blocked saving the compressed banner image (older rules limit image fields to 1,000 characters). Please copy the updated firestore.rules into Firebase Console -> Firestore Database -> Rules and publish.',
      );
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBanner(id: string, input: BannerInput): Promise<void> {
  assertAdminSession();
  const path = `banners/${id}`;
  const rawDesktopInput = (input.desktopImageUrl ?? '').trim();
  const rawMobileInput = (input.mobileImageUrl ?? '').trim();
  const rawDesktop = rawDesktopInput ? sanitizeImageUrl(rawDesktopInput, FIELD_LIMITS.bannerImageUrl) : '';
  const rawMobile = rawMobileInput ? sanitizeImageUrl(rawMobileInput, FIELD_LIMITS.bannerImageUrl) : '';
  if (rawDesktopInput && !rawDesktop) {
    throw new Error('Desktop banner must be a valid uploaded JPG/PNG/WebP image or an https:// image URL.');
  }
  if (rawMobileInput && !rawMobile) {
    throw new Error('Mobile banner must be a valid uploaded JPG/PNG/WebP image or an https:// image URL.');
  }
  if (!rawDesktop && !rawMobile) {
    throw new Error('Please select or paste a banner image.');
  }

  const isDataUrlDesktop = rawDesktop.startsWith('data:image/');
  const isDataUrlMobile = rawMobile.startsWith('data:image/');
  const desktopImageUrl = rawDesktop || (isDataUrlMobile ? '' : rawMobile);
  const mobileImageUrl = rawMobile || (isDataUrlDesktop ? '' : rawDesktop);

  if (desktopImageUrl.length + mobileImageUrl.length > 900_000) {
    throw new Error(
      'Combined Desktop and Mobile image size is too large for one banner document. Try uploading a single image or smaller photos.',
    );
  }

  const rawCtaLink = (input.ctaLink ?? '').trim();
  const safeCtaLink = rawCtaLink
    ? sanitizeSafeHref(rawCtaLink, { allowAnchor: true, maxLength: FIELD_LIMITS.bannerCtaLink })
    : '';
  if (rawCtaLink && !safeCtaLink) {
    throw new Error('Action Button Link must be a valid https:// URL or section anchor (e.g. #catalog).');
  }

  const title = clampString(input.title, FIELD_LIMITS.bannerTitle);
  const sortOrder = Math.max(0, Math.min(999, Math.round(Number(input.sortOrder) || 0)));

  const buildPayload = (titleValue: string) => ({
    title: titleValue,
    subtitle: clampString(input.subtitle, FIELD_LIMITS.bannerSubtitle, { multiline: true }),
    desktopImageUrl,
    mobileImageUrl,
    ctaLabel: clampString(input.ctaLabel, FIELD_LIMITS.bannerCtaLabel),
    ctaLink: safeCtaLink,
    active: Boolean(input.active),
    sortOrder,
    updatedAt: serverTimestamp(),
  });

  try {
    await updateDoc(doc(db, 'banners', id), buildPayload(title));
  } catch (error) {
    if (!title && isPermissionDeniedError(error)) {
      try {
        await updateDoc(doc(db, 'banners', id), buildPayload(' '));
        return;
      } catch (retryError) {
        if ((isDataUrlDesktop || isDataUrlMobile) && isPermissionDeniedError(retryError)) {
          throw new Error(
            'Firestore security rules blocked saving the compressed banner image (older rules limit image fields to 1,000 characters). Please copy the updated firestore.rules into Firebase Console -> Firestore Database -> Rules and publish.',
          );
        }
        handleFirestoreError(retryError, OperationType.UPDATE, path);
      }
    }
    if ((isDataUrlDesktop || isDataUrlMobile) && isPermissionDeniedError(error)) {
      throw new Error(
        'Firestore security rules blocked saving the compressed banner image (older rules limit image fields to 1,000 characters). Please copy the updated firestore.rules into Firebase Console -> Firestore Database -> Rules and publish.',
      );
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleBannerActive(id: string, nextActive: boolean): Promise<void> {
  assertAdminSession();
  const path = `banners/${id}`;
  try {
    await updateDoc(doc(db, 'banners', id), {
      active: Boolean(nextActive),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBanner(id: string): Promise<void> {
  assertAdminSession();
  const path = `banners/${id}`;
  try {
    await deleteDoc(doc(db, 'banners', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedStarterBanners(): Promise<void> {
  assertAdminSession();
  const path = 'banners';
  try {
    const batch = writeBatch(db);
    DEFAULT_BANNERS.forEach((b) => {
      const ref = doc(collection(db, path));
      batch.set(ref, {
        title: clampString(b.title, FIELD_LIMITS.bannerTitle),
        subtitle: clampString(b.subtitle, FIELD_LIMITS.bannerSubtitle),
        desktopImageUrl: clampString(b.desktopImageUrl, FIELD_LIMITS.bannerImageUrl),
        mobileImageUrl: clampString(b.mobileImageUrl, FIELD_LIMITS.bannerImageUrl),
        ctaLabel: clampString(b.ctaLabel, FIELD_LIMITS.bannerCtaLabel),
        ctaLink: clampString(b.ctaLink, FIELD_LIMITS.bannerCtaLink),
        active: b.active,
        sortOrder: b.sortOrder,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface SharedBannerTextInput {
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaLink: string;
}

/**
 * Updates optional shared banner text across storeSettings/main AND all existing
 * banner slides. All text fields may be left blank to show pure full-bleed banner images.
 */
export async function updateSharedBannerText(
  settings: StoreSettings,
  banners: Banner[],
  input: SharedBannerTextInput,
): Promise<void> {
  assertAdminSession();
  const title = clampString(input.title, FIELD_LIMITS.bannerTitle);
  const subtitle = clampString(input.subtitle, FIELD_LIMITS.bannerSubtitle, { multiline: true });
  const ctaLabel = clampString(input.ctaLabel, FIELD_LIMITS.bannerCtaLabel);
  const rawCtaLink = (input.ctaLink ?? '').trim();
  const ctaLink = rawCtaLink
    ? sanitizeSafeHref(rawCtaLink, { allowAnchor: true, maxLength: FIELD_LIMITS.bannerCtaLink })
    : '';
  if (rawCtaLink && !ctaLink) {
    throw new Error('Action Button Link must be a valid https:// URL or section anchor (e.g. #catalog).');
  }

  // 1. Save to storeSettings/main (with automatic legacy-rules fallback inside saveStoreSettings)
  await saveStoreSettings({
    ...settings,
    bannerTitle: title,
    bannerSubtitle: subtitle,
    bannerCtaLabel: ctaLabel,
    bannerCtaLink: ctaLink,
  });

  // 2. Propagate cleanly to all existing banner documents in one atomic batch
  if (banners.length > 0) {
    const path = 'banners';
    const commitBannerUpdates = async (titleValue: string) => {
      const batch = writeBatch(db);
      banners.forEach((b) => {
        batch.update(doc(db, path, b.id), {
          title: titleValue,
          subtitle,
          ctaLabel,
          ctaLink,
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    };

    try {
      await commitBannerUpdates(title);
    } catch (error) {
      if (!title && isPermissionDeniedError(error)) {
        try {
          await commitBannerUpdates(' ');
          return;
        } catch (retryError) {
          handleFirestoreError(retryError, OperationType.UPDATE, path);
        }
      }
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
}

export function sortBannersByOrder(list: Banner[]): Banner[] {
  return [...list].sort((a, b) => a.sortOrder - b.sortOrder);
}

export function sortMedicinesAlphabetically(list: Medicine[]): Medicine[] {
  return [...list].sort((a, b) => a.name.localeCompare(b.name));
}
