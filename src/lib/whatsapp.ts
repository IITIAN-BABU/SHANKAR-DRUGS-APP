import type { CartItem, StoreSettings } from '../types';

export function sanitizeWhatsappDigits(rawNumber: string): string {
  const digits = rawNumber.replace(/[^0-9]/g, '');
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
  lines.push(`Hello *${settings.businessName}* (${settings.address} - ${settings.pinCode}),`);
  lines.push('');
  lines.push('I would like to inquire / place a wholesale medicine order:');
  lines.push('');

  let estimatedMrpTotal = 0;
  let hasAnyMrp = false;

  items.forEach((item, index) => {
    const { medicine, quantity } = item;
    const ratePart =
      typeof medicine.mrp === 'number' && medicine.mrp > 0
        ? ` | MRP: Rs.${medicine.mrp.toFixed(2)}`
        : '';
    if (typeof medicine.mrp === 'number' && medicine.mrp > 0) {
      estimatedMrpTotal += medicine.mrp * quantity;
      hasAnyMrp = true;
    }
    const saltPart = medicine.salt ? ` [${medicine.salt}]` : '';
    lines.push(
      `${index + 1}. *${medicine.name}* (${medicine.brand})${saltPart} — *Qty: ${quantity}* x ${medicine.packUnit}${ratePart}`,
    );
  });

  lines.push('');
  lines.push(`Total Items: ${items.length} (${items.reduce((acc, i) => acc + i.quantity, 0)} units)`);
  if (hasAnyMrp) {
    lines.push(`Est. MRP Value (indicative): Rs.${estimatedMrpTotal.toFixed(2)}`);
  }

  if (buyer?.shopName.trim()) {
    lines.push(`Chemist / Shop: ${buyer.shopName.trim()}`);
  }
  if (buyer?.buyerName.trim()) {
    lines.push(`Contact Name: ${buyer.buyerName.trim()}`);
  }
  if (buyer?.notes.trim()) {
    lines.push(`Notes: ${buyer.notes.trim()}`);
  }

  lines.push('');
  lines.push('Please confirm current stock availability and wholesale trade rates. Thank you.');

  return lines.join('\n');
}

export function buildWhatsAppUrl(whatsappNumber: string, message: string): string {
  const digits = sanitizeWhatsappDigits(whatsappNumber);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildDirectWhatsAppUrl(settings: StoreSettings): string {
  const msg = `Hello ${settings.businessName}, I would like to inquire about wholesale medicine availability.`;
  return buildWhatsAppUrl(settings.whatsappNumber, msg);
}
