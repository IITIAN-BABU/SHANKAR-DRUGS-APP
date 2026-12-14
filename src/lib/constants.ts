import type { Banner, Medicine, StoreSettings } from '../types';

// Verbatim validation bounds synchronized with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  businessName: 120,
  tagline: 160,
  ownerName: 120,
  address: 240,
  pinCode: 12,
  phoneNumber: 24,
  whatsappNumber: 20,
  mapLink: 500,
  mapEmbedQuery: 240,
  businessHours: 120,
  orderNote: 300,
  medicineName: 140,
  brand: 100,
  salt: 200,
  category: 60,
  packUnit: 40,
  bannerTitle: 120,
  bannerSubtitle: 220,
  bannerImageUrl: 500000,
  bannerCtaLabel: 40,
  bannerCtaLink: 500,
  appLogoUrl: 360000,
} as const;

export const PATTERNS = {
  pinCode: /^[0-9]{4,12}$/,
  whatsappNumber: /^[0-9+\-\s]{8,20}$/,
} as const;

export const GENERATED_BANNER_ASSETS = {
  pharmacyDesktop: '/src/assets/images/banner_desktop_pharmacy_1797268663473.jpg',
  pharmacyMobile: '/src/assets/images/banner_mobile_pharmacy_1797268664794.jpg',
  supplyDesktop: '/src/assets/images/banner_desktop_supply_1797268666447.jpg',
  supplyMobile: '/src/assets/images/banner_mobile_supply_1797268665707.jpg',
} as const;

export const MAX_BANNERS = 6;

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  businessName: 'Shankar Drugs',
  tagline: 'Wholesale Medical Store',
  ownerName: 'Shankar Prasad',
  address: 'Patahi, Motihari, Bihar, India',
  pinCode: '845457',
  phoneNumber: '+91 98350 00000',
  whatsappNumber: '919835000000',
  mapLink: 'https://www.google.com/maps/search/?api=1&query=Patahi+Motihari+Bihar+845457',
  mapEmbedQuery: 'Patahi, Motihari, Bihar 845457, India',
  bannerAutoSlideDefault: true,
  businessHours: 'Mon – Sat, 9:00 AM – 8:30 PM',
  orderNote:
    'Live catalog for retail chemists and buyers. Final stock availability, batch expiry, and wholesale billing rates are confirmed directly via WhatsApp.',
};

export const DEFAULT_BANNERS: Banner[] = [
  {
    id: 'default-wholesale-supply',
    title: 'Genuine Wholesale Pharmaceutical Supply in Patahi, Motihari',
    subtitle:
      'Direct trade supply for retail chemists, clinics, and medical stores across East Champaran. Check live stock below and send your order list on WhatsApp.',
    desktopImageUrl: GENERATED_BANNER_ASSETS.pharmacyDesktop,
    mobileImageUrl: GENERATED_BANNER_ASSETS.pharmacyMobile,
    ctaLabel: 'Browse Medicines',
    ctaLink: '#catalog',
    active: true,
    sortOrder: 1,
  },
  {
    id: 'default-fast-dispatch',
    title: 'Fast Order Confirmation & Cold-Chain Handling',
    subtitle:
      'Select required strips, boxes, bottles, or vials in one list and share directly with Shankar Drugs for prompt confirmation and counter pickup.',
    desktopImageUrl: GENERATED_BANNER_ASSETS.supplyDesktop,
    mobileImageUrl: GENERATED_BANNER_ASSETS.supplyMobile,
    ctaLabel: 'Store Location',
    ctaLink: '#location',
    active: true,
    sortOrder: 2,
  },
];

export const MEDICINE_CATEGORIES = [
  'Tablets & Capsules',
  'Syrups & Drops',
  'Injections & IV',
  'Creams & Gels',
  'Surgical & Ortho',
  'General & OTC',
  'Other',
] as const;

export const PACK_UNITS = [
  'Strip (10 Tabs)',
  'Strip (15 Tabs)',
  'Box',
  'Bottle',
  'Vial / Ampoule',
  'Tube',
  'Pack / Sachet',
  'Piece / Unit',
  'Other',
] as const;

export const STARTER_MEDICINES: Array<Omit<Medicine, 'id' | 'createdAt' | 'updatedAt'>> = [
  {
    name: 'Dolo 650 Tablet',
    brand: 'Micro Labs',
    salt: 'Paracetamol 650mg',
    category: 'Tablets & Capsules',
    packUnit: 'Strip (15 Tabs)',
    mrp: 33.75,
    inStock: true,
    isPublic: true,
  },
  {
    name: 'Azithral 500 Tablet',
    brand: 'Alembic Pharmaceuticals',
    salt: 'Azithromycin 500mg',
    category: 'Tablets & Capsules',
    packUnit: 'Strip (10 Tabs)',
    mrp: 131.95,
    inStock: true,
    isPublic: true,
  },
  {
    name: 'Pan-D Capsule PR',
    brand: 'Alkem Laboratories',
    salt: 'Pantoprazole 40mg + Domperidone 30mg',
    category: 'Tablets & Capsules',
    packUnit: 'Strip (15 Tabs)',
    mrp: 199.0,
    inStock: true,
    isPublic: true,
  },
  {
    name: 'Augmentin 625 Duo Tablet',
    brand: 'GSK Pharmaceuticals',
    salt: 'Amoxycillin 500mg + Clavulanic Acid 125mg',
    category: 'Tablets & Capsules',
    packUnit: 'Strip (10 Tabs)',
    mrp: 223.0,
    inStock: true,
    isPublic: true,
  },
  {
    name: 'Calpol Paediatric Suspension 60ml',
    brand: 'GSK Pharmaceuticals',
    salt: 'Paracetamol 120mg / 5ml',
    category: 'Syrups & Drops',
    packUnit: 'Bottle',
    mrp: 48.5,
    inStock: true,
    isPublic: true,
  },
  {
    name: 'Pantop IV Injection 40mg',
    brand: 'Aristo Pharmaceuticals',
    salt: 'Pantoprazole Sodium 40mg',
    category: 'Injections & IV',
    packUnit: 'Vial / Ampoule',
    mrp: 54.0,
    inStock: true,
    isPublic: true,
  },
  {
    name: 'Betadine 10% Ointment 20g',
    brand: 'Win-Medicare',
    salt: 'Povidone-Iodine 10% w/w',
    category: 'Creams & Gels',
    packUnit: 'Tube',
    mrp: 138.0,
    inStock: true,
    isPublic: true,
  },
  {
    name: 'Montair LC Tablet',
    brand: 'Cipla',
    salt: 'Montelukast 10mg + Levocetirizine 5mg',
    category: 'General & OTC',
    packUnit: 'Strip (15 Tabs)',
    mrp: 325.0,
    inStock: false,
    isPublic: true,
  },
];
