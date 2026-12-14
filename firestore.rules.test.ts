/**
 * Payload-First Security Test Suite Blueprint for Shankar Drugs Firestore Rules.
 * Verifies the 12 adversarial payloads documented in security_spec.md against
 * the Firestore Rules constraints (runnable with @firebase/rules-unit-testing).
 */

export interface SecurityAssertionCase {
  id: number;
  name: string;
  actor: 'unauthenticated' | 'nonAdminUser' | 'unverifiedAdmin' | 'verifiedAdmin';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: SecurityAssertionCase[] = [
  {
    id: 1,
    name: 'Unauthenticated client creates a medicine',
    actor: 'unauthenticated',
    operation: 'create',
    path: 'medicines/med_1',
    payload: {
      name: 'Paracetamol 650mg',
      brand: 'Micro Labs',
      category: 'Tablets & Capsules',
      packUnit: 'Strip',
      inStock: true,
      isPublic: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified admin email spoof updates storeSettings',
    actor: 'unverifiedAdmin',
    operation: 'update',
    path: 'storeSettings/main',
    payload: { ownerName: 'Spoofed Owner' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Non-admin user tries to grant themselves admin in /admins/{uid}',
    actor: 'nonAdminUser',
    operation: 'create',
    path: 'admins/user_123',
    payload: { email: 'attacker@example.com', addedBy: 'user_123' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Admin injects undeclared shadow field on medicine creation',
    actor: 'verifiedAdmin',
    operation: 'create',
    path: 'medicines/med_shadow',
    payload: {
      name: 'Azithromycin 500mg',
      brand: 'Cipla',
      category: 'Antibiotics',
      packUnit: 'Strip',
      inStock: true,
      isPublic: true,
      ghostField: 'injected',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Admin submits oversized string exceeding blueprint maxLength',
    actor: 'verifiedAdmin',
    operation: 'create',
    path: 'medicines/med_long',
    payload: {
      name: 'A'.repeat(200),
      brand: 'Cipla',
      category: 'Antibiotics',
      packUnit: 'Strip',
      inStock: true,
      isPublic: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Admin creates medicine with invalid document ID characters',
    actor: 'verifiedAdmin',
    operation: 'create',
    path: 'medicines/invalid$id@123',
    payload: {
      name: 'Cetirizine 10mg',
      brand: 'Dr. Reddys',
      category: 'Tablets & Capsules',
      packUnit: 'Strip',
      inStock: true,
      isPublic: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Admin attempts to tamper with immutable createdAt on update',
    actor: 'verifiedAdmin',
    operation: 'update',
    path: 'medicines/med_existing',
    payload: {
      createdAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Admin attempts to forge client-provided updatedAt timestamp',
    actor: 'verifiedAdmin',
    operation: 'update',
    path: 'storeSettings/main',
    payload: {
      ownerName: 'Shankar Prasad',
      updatedAt: '2020-01-01T00:00:00Z',
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Admin submits negative MRP value',
    actor: 'verifiedAdmin',
    operation: 'create',
    path: 'medicines/med_neg',
    payload: {
      name: 'Vitamin C',
      brand: 'Abbott',
      category: 'Tablets & Capsules',
      packUnit: 'Strip',
      mrp: -50,
      inStock: true,
      isPublic: true,
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Unauthenticated visitor reads inactive banner directly',
    actor: 'unauthenticated',
    operation: 'get',
    path: 'banners/inactive_banner_1',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Admin attempts to delete storeSettings/main singleton',
    actor: 'verifiedAdmin',
    operation: 'delete',
    path: 'storeSettings/main',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Admin attempts to write unauthorized singleton ID in storeSettings',
    actor: 'verifiedAdmin',
    operation: 'create',
    path: 'storeSettings/alternate',
    payload: {
      businessName: 'Shankar Drugs',
      ownerName: 'Shankar Prasad',
      address: 'Patahi, Motihari, Bihar',
      pinCode: '845457',
      phoneNumber: '+91 98350 00000',
      whatsappNumber: '919835000000',
    },
    expected: 'PERMISSION_DENIED',
  },
];
