# Security Specification — Shankar Drugs Firestore Rules

## 1. Data Invariants
1. **Default Deny**: All unspecified paths under `/databases/{database}/documents` are denied for read and write.
2. **Admin-Only Mutations**: Only verified administrators (the bootstrapped owner email `rjmathematician0007@gmail.com` with `email_verified == true`, or a verified UID present in `/admins/{uid}`) may create, update, or delete medicines, banners, store settings, or admin records.
3. **Public Storefront Scoping**:
   - `/storeSettings/main` is publicly readable via `get` only (`list` and `delete` are forbidden).
   - `/medicines/{medicineId}` allows public `get` and `list` only when `resource.data.isPublic == true`.
   - `/banners/{bannerId}` allows public `get` and `list` only when `resource.data.active == true`. Inactive banners are readable only by admins.
4. **Validation & Temporal Integrity**:
   - All single-document operations validate path IDs with `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
   - Every create/update validates strict key allowlists (`hasAll` + `hasOnly` / `affectedKeys().hasOnly`), exact field types, string size bounds matching `firebase-blueprint.json`, immutable `createdAt`, and server-enforced `request.time` timestamps.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Medicine Creation**: Anonymous client attempts to create `/medicines/med_1`.
2. **Unverified Admin Email Spoof**: User with matching email but `email_verified: false` attempts to update `/storeSettings/main`.
3. **Self-Privilege Escalation**: Non-admin signed-in user attempts to write their own UID into `/admins/{uid}`.
4. **Shadow Field Injection on Medicine**: Admin creates a medicine containing an undeclared ghost key `isFeaturedHack: true`.
5. **Oversized String Poisoning**: Admin attempts to save a medicine with a 500-char `name` (exceeds 140 maxLength).
6. **ID Path Poisoning**: Client attempts to create `/medicines/bad$id%with@chars` or >128-char ID.
7. **Immutable Timestamp Tampering**: Admin attempts to modify `createdAt` during a medicine update.
8. **Client-Spoofed Timestamp**: Admin attempts to set `updatedAt` to a custom past date instead of `request.time`.
9. **Negative MRP Poisoning**: Admin attempts to set `mrp: -50` on a medicine.
10. **Inactive Banner Scraping**: Unauthenticated visitor attempts to read or list `/banners` without filtering `active == true` (or directly `get`s an inactive banner).
11. **Store Settings Deletion**: Even an admin attempts to `delete` `/storeSettings/main`.
12. **Arbitrary Store Settings Singleton**: Admin attempts to write `/storeSettings/other_doc` instead of `/storeSettings/main`.
