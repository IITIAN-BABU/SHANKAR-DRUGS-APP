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
import { DEFAULT_BANNERS, FIELD_LIMITS, PATTERNS, STARTER_MEDICINES } from './constants';
import { db, handleFirestoreError, OperationType } from './firebase';

function clampString(value: string | undefined, max: number): string {
  return (value ?? '').trim().slice(0, max);
}

export async function saveStoreSettings(input: StoreSettings): Promise<void> {
  const path = 'storeSettings/main';
  const pinCode = clampString(input.pinCode, FIELD_LIMITS.pinCode);
  const whatsappNumber = clampString(input.whatsappNumber, FIELD_LIMITS.whatsappNumber);

  if (!PATTERNS.pinCode.test(pinCode)) {
    throw new Error('PIN code must contain 4 to 12 digits.');
  }
  if (!PATTERNS.whatsappNumber.test(whatsappNumber)) {
    throw new Error('WhatsApp number must contain 8 to 20 digits (spaces, + or - allowed).');
  }

  const payload = {
    businessName: clampString(input.businessName, FIELD_LIMITS.businessName),
    tagline: clampString(input.tagline, FIELD_LIMITS.tagline),
    ownerName: clampString(input.ownerName, FIELD_LIMITS.ownerName),
    address: clampString(input.address, FIELD_LIMITS.address),
    pinCode,
    phoneNumber: clampString(input.phoneNumber, FIELD_LIMITS.phoneNumber),
    whatsappNumber,
    mapLink: clampString(input.mapLink, FIELD_LIMITS.mapLink),
    mapEmbedQuery: clampString(input.mapEmbedQuery, FIELD_LIMITS.mapEmbedQuery),
    businessHours: clampString(input.businessHours, FIELD_LIMITS.businessHours),
    orderNote: clampString(input.orderNote, FIELD_LIMITS.orderNote),
    updatedAt: serverTimestamp(),
  };

  if (!payload.businessName || !payload.ownerName || !payload.address || !payload.phoneNumber) {
    throw new Error('Business Name, Owner Name, Address, and Phone Number are required.');
  }

  try {
    await setDoc(doc(db, 'storeSettings', 'main'), payload, { merge: false });
  } catch (error) {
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
  const path = 'medicines';
  const name = clampString(input.name, FIELD_LIMITS.medicineName);
  const brand = clampString(input.brand, FIELD_LIMITS.brand);
  const salt = clampString(input.salt, FIELD_LIMITS.salt);
  const category = clampString(input.category, FIELD_LIMITS.category) || 'General';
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
  const path = `medicines/${id}`;
  const name = clampString(input.name, FIELD_LIMITS.medicineName);
  const brand = clampString(input.brand, FIELD_LIMITS.brand);
  const salt = clampString(input.salt, FIELD_LIMITS.salt);
  const category = clampString(input.category, FIELD_LIMITS.category) || 'General';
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
  const path = `medicines/${id}`;
  try {
    await deleteDoc(doc(db, 'medicines', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedStarterMedicines(): Promise<void> {
  const path = 'medicines';
  try {
    const batch = writeBatch(db);
    STARTER_MEDICINES.forEach((med) => {
      const ref = doc(collection(db, path));
      const payload: Record<string, unknown> = {
        name: clampString(med.name, FIELD_LIMITS.medicineName),
        brand: clampString(med.brand, FIELD_LIMITS.brand),
        salt: clampString(med.salt, FIELD_LIMITS.salt),
        category: clampString(med.category, FIELD_LIMITS.category),
        packUnit: clampString(med.packUnit, FIELD_LIMITS.packUnit),
        inStock: med.inStock,
        isPublic: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (typeof med.mrp === 'number') {
        payload.mrp = med.mrp;
      }
      batch.set(ref, payload);
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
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
  const path = 'banners';
  const title = clampString(input.title, FIELD_LIMITS.bannerTitle);
  if (!title) {
    throw new Error('Banner title is required.');
  }

  const sortOrder = Math.max(0, Math.min(999, Math.round(Number(input.sortOrder) || 0)));

  const payload = {
    title,
    subtitle: clampString(input.subtitle, FIELD_LIMITS.bannerSubtitle),
    desktopImageUrl: clampString(input.desktopImageUrl, FIELD_LIMITS.bannerImageUrl),
    mobileImageUrl: clampString(input.mobileImageUrl, FIELD_LIMITS.bannerImageUrl),
    ctaLabel: clampString(input.ctaLabel, FIELD_LIMITS.bannerCtaLabel),
    ctaLink: clampString(input.ctaLink, FIELD_LIMITS.bannerCtaLink),
    active: Boolean(input.active),
    sortOrder,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await addDoc(collection(db, path), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateBanner(id: string, input: BannerInput): Promise<void> {
  const path = `banners/${id}`;
  const title = clampString(input.title, FIELD_LIMITS.bannerTitle);
  if (!title) {
    throw new Error('Banner title is required.');
  }

  const sortOrder = Math.max(0, Math.min(999, Math.round(Number(input.sortOrder) || 0)));

  const payload = {
    title,
    subtitle: clampString(input.subtitle, FIELD_LIMITS.bannerSubtitle),
    desktopImageUrl: clampString(input.desktopImageUrl, FIELD_LIMITS.bannerImageUrl),
    mobileImageUrl: clampString(input.mobileImageUrl, FIELD_LIMITS.bannerImageUrl),
    ctaLabel: clampString(input.ctaLabel, FIELD_LIMITS.bannerCtaLabel),
    ctaLink: clampString(input.ctaLink, FIELD_LIMITS.bannerCtaLink),
    active: Boolean(input.active),
    sortOrder,
    updatedAt: serverTimestamp(),
  };

  try {
    await updateDoc(doc(db, 'banners', id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleBannerActive(id: string, nextActive: boolean): Promise<void> {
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
  const path = `banners/${id}`;
  try {
    await deleteDoc(doc(db, 'banners', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedStarterBanners(): Promise<void> {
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

export function sortBannersByOrder(list: Banner[]): Banner[] {
  return [...list].sort((a, b) => a.sortOrder - b.sortOrder);
}

export function sortMedicinesAlphabetically(list: Medicine[]): Medicine[] {
  return [...list].sort((a, b) => a.name.localeCompare(b.name));
}
