import type { Timestamp } from 'firebase/firestore';

export interface StoreSettings {
  businessName: string;
  tagline: string;
  ownerName: string;
  address: string;
  pinCode: string;
  phoneNumber: string;
  whatsappNumber: string;
  mapLink: string;
  mapEmbedQuery: string;
  latitude?: number | null;
  longitude?: number | null;
  locationLocked?: boolean;
  bannerAutoSlideDefault?: boolean;
  bannerTitle?: string;
  bannerSubtitle?: string;
  bannerCtaLabel?: string;
  bannerCtaLink?: string;
  appLogoUrl?: string;
  businessHours: string;
  orderNote: string;
  updatedAt?: Timestamp;
}

export interface Medicine {
  id: string;
  name: string;
  brand: string;
  salt: string;
  category: string;
  packUnit: string;
  mrp?: number;
  inStock: boolean;
  isPublic: boolean;
  isDemo?: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Banner {
  id: string;
  title: string;
  subtitle: string;
  desktopImageUrl: string;
  mobileImageUrl: string;
  ctaLabel: string;
  ctaLink: string;
  active: boolean;
  sortOrder: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CartItem {
  medicine: Medicine;
  quantity: number;
}

export type AppView = 'store' | 'admin';
export type AdminTab = 'medicines' | 'banners' | 'settings';
