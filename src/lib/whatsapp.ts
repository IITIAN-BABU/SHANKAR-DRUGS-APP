import type { CartItem, StoreSettings } from '../types';
import { sanitizeText } from './sanitize';

export function sanitizeWhatsappDigits(rawNumber: string): string {
  const digits = (rawNumber ?? '').replace(/[^0-9]/g, '').slice(0, 15);
  if (digits.length === 10) {
    return `91${digits}`;
  }
  return digits;
}

export interface BuyerDetails {
  buyerName: string;
  shopName: string;
  notes: string;
}

export function formatWhatsAppOrderMessage(
  items: CartItem[],
  settings: StoreSettings,
  buyer?: BuyerDetails,
): string {
  const lines: string[] = [];
  const safeBusinessName = sanitizeText(settings.businessName, 120) || 'Shankar Drugs';
  const safeAddress = sanitizeText(settings.address, 240);
  const safePin = sanitizeText(settings.pinCode, 12);

  lines.push(`Hello *${safeBusinessName}* (${safeAddress} - ${safePin}),`);
  lines.push('');
  lines.push('I would like to inquire / place a wholesale medicine order:');
  lines.push('');

  let estimatedMrpTotal = 0;
  let hasAnyMrp = false;

  items.forEach((item, index) => {
    const { medicine, quantity } = item;
    const safeQty = Math.max(1, Math.min(9999, Math.round(quantity)));
    const ratePart =
      typeof medicine.mrp === 'number' && Number.isFinite(medicine.mrp) && medicine.mrp > 0
        ? ` | MRP: Rs.${medicine.mrp.toFixed(2)}`
        : '';
    if (typeof medicine.mrp === 'number' && Number.isFinite(medicine.mrp) && medicine.mrp > 0) {
      estimatedMrpTotal += medicine.mrp * safeQty;
      hasAnyMrp = true;
    }
    const safeName = sanitizeText(medicine.name, 140);
    const safeBrand = sanitizeText(medicine.brand, 100);
    const safeSalt = sanitizeText(medicine.salt, 200);
    const safeUnit = sanitizeText(medicine.packUnit, 40);
    const saltPart = safeSalt ? ` [${safeSalt}]` : '';
    lines.push(
      `${index + 1}. *${safeName}* (${safeBrand})${saltPart} — *Qty: ${safeQty}* x ${safeUnit}${ratePart}`,
    );
  });

  lines.push('');
  lines.push(`Total Items: ${items.length} (${items.reduce((acc, i) => acc + i.quantity, 0)} units)`);
  if (hasAnyMrp) {
    lines.push(`Est. MRP Value (indicative): Rs.${estimatedMrpTotal.toFixed(2)}`);
  }

  const safeShop = sanitizeText(buyer?.shopName, 100);
  const safeBuyer = sanitizeText(buyer?.buyerName, 80);
  const safeNotes = sanitizeText(buyer?.notes, 200, { multiline: true });

  if (safeShop) {
    lines.push(`Chemist / Shop: ${safeShop}`);
  }
  if (safeBuyer) {
    lines.push(`Contact Name: ${safeBuyer}`);
  }
  if (safeNotes) {
    lines.push(`Notes: ${safeNotes}`);
  }

  lines.push('');
  lines.push('Please confirm current stock availability and wholesale trade rates. Thank you.');

  return lines.join('\n');
}

export function buildWhatsAppUrl(whatsappNumber: string, message: string): string {
  const digits = sanitizeWhatsappDigits(whatsappNumber);
  if (!digits) {
    return 'https://wa.me/';
  }
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildDirectWhatsAppUrl(settings: StoreSettings): string {
  const safeBusinessName = sanitizeText(settings.businessName, 120) || 'Shankar Drugs';
  const msg = `Hello ${safeBusinessName}, I would like to inquire about wholesale medicine availability.`;
  return buildWhatsAppUrl(settings.whatsappNumber, msg);
}

export function getShareableStoreUrl(): string {
  if (typeof window === 'undefined') return '';
  const { origin, pathname } = window.location;
  const cleanPath = pathname && pathname !== '/' ? pathname : '/';
  return `${origin}${cleanPath}`;
}

export function buildWebsiteShareWhatsAppUrl(
  settings: StoreSettings,
  customUrl?: string,
): string {
  const safeBusinessName = sanitizeText(settings.businessName, 120) || 'Shankar Drugs';
  const safeTagline = sanitizeText(settings.tagline, 160) || 'Wholesale Medical Store';
  const safeAddress = sanitizeText(settings.address, 240);
  const safePin = sanitizeText(settings.pinCode, 12);
  const storeUrl = (customUrl ?? getShareableStoreUrl()).trim();

  const lines: string[] = [
    `*${safeBusinessName}* — ${safeTagline}`,
  ];
  if (safeAddress) {
    lines.push(safePin ? `${safeAddress} (PIN: ${safePin})` : safeAddress);
  }
  lines.push('Check live medicine stock & order on WhatsApp:');
  if (storeUrl) {
    lines.push(storeUrl);
  }

  return `https://wa.me/?text=${encodeURIComponent(lines.join('\n'))}`;
}
