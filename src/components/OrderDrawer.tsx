import { Check, Copy, MessageCircle, Minus, Plus, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CartItem, StoreSettings } from '../types';
import { buildWhatsAppUrl, formatWhatsAppOrderMessage } from '../lib/whatsapp';

interface OrderDrawerProps {
  open: boolean;
  items: CartItem[];
  settings: StoreSettings;
  onClose: () => void;
  onUpdateQty: (medicineId: string, nextQty: number) => void;
  onRemoveItem: (medicineId: string) => void;
  onClearCart: () => void;
}

export function OrderDrawer({
  open,
  items,
  settings,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
}: OrderDrawerProps) {
  const [shopName, setShopName] = useState('');
  const [buyerName, setBuyerName] = useState('');
  const [notes, setNotes] = useState('');
  const [copied, setCopied] = useState(false);

  const totalUnits = useMemo(() => items.reduce((acc, item) => acc + item.quantity, 0), [items]);

  const estimatedMrp = useMemo(() => {
    let sum = 0;
    let hasAny = false;
    items.forEach(({ medicine, quantity }) => {
      if (typeof medicine.mrp === 'number' && medicine.mrp > 0) {
        sum += medicine.mrp * quantity;
        hasAny = true;
      }
    });
    return hasAny ? sum : null;
  }, [items]);

  const formattedMessage = useMemo(
    () => formatWhatsAppOrderMessage(items, settings, { buyerName, shopName, notes }),
    [items, settings, buyerName, shopName, notes],
  );

  const whatsappHref = useMemo(
    () => buildWhatsAppUrl(settings.whatsappNumber, formattedMessage),
    [settings.whatsappNumber, formattedMessage],
  );

  const handleCopyMessage = async () => {
    try {
      await navigator.clipboard.writeText(formattedMessage);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-drawer-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <div className="relative z-10 w-full max-w-md bg-white h-full flex flex-col border-l border-slate-200 shadow-xl">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 id="order-drawer-title" className="text-lg font-bold text-slate-900">
              WhatsApp Order List
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {items.length} {items.length === 1 ? 'medicine' : 'medicines'} · {totalUnits} total{' '}
              {totalUnits === 1 ? 'unit' : 'units'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order list"
            className="w-10 h-10 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {items.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-base font-semibold text-slate-900 mb-1">
                Your order list is empty
              </p>
              <p className="text-sm text-slate-500 leading-relaxed max-w-xs mx-auto">
                Add available medicines from the catalog to prepare a wholesale order message for{' '}
                {settings.businessName}.
              </p>
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-100 border-b border-slate-100">
                {items.map(({ medicine, quantity }) => (
                  <div key={medicine.id} className="py-3.5 first:pt-0 flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-slate-900 leading-snug">
                        {medicine.name}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {medicine.brand} · {medicine.packUnit}
                      </div>
                      {typeof medicine.mrp === 'number' && medicine.mrp > 0 && (
                        <div className="text-xs font-mono tabular-nums text-slate-600 mt-1">
                          MRP ₹{medicine.mrp.toFixed(2)} each
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="inline-flex items-center border border-slate-200 rounded-lg overflow-hidden">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(medicine.id, quantity - 1)}
                          aria-label={`Decrease ${medicine.name}`}
                          className="w-8 h-8 inline-flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <span className="w-8 text-center font-mono text-xs font-medium tabular-nums text-slate-900">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQty(medicine.id, quantity + 1)}
                          aria-label={`Increase ${medicine.name}`}
                          className="w-8 h-8 inline-flex items-center justify-center text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(medicine.id)}
                        aria-label={`Remove ${medicine.name}`}
                        className="w-8 h-8 inline-flex items-center justify-center text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Optional Buyer / Chemist Info */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Buyer / Chemist Details (Optional)
                  </h3>
                  <button
                    type="button"
                    onClick={onClearCart}
                    className="text-xs font-medium text-slate-500 hover:text-rose-700 transition-colors cursor-pointer"
                  >
                    Clear All
                  </button>
                </div>

                <div>
                  <label htmlFor="buyer-shop" className="block text-xs font-medium text-slate-600 mb-1">
                    Medical Store / Clinic Name
                  </label>
                  <input
                    id="buyer-shop"
                    type="text"
                    maxLength={100}
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="e.g., Laxmi Medical Hall"
                    className="w-full h-10 px-3 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
                  />
                </div>

                <div>
                  <label htmlFor="buyer-name" className="block text-xs font-medium text-slate-600 mb-1">
                    Your Name
                  </label>
                  <input
                    id="buyer-name"
                    type="text"
                    maxLength={80}
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    placeholder="e.g., Rajesh Kumar"
                    className="w-full h-10 px-3 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
                  />
                </div>

                <div>
                  <label htmlFor="buyer-notes" className="block text-xs font-medium text-slate-600 mb-1">
                    Order Notes
                  </label>
                  <textarea
                    id="buyer-notes"
                    rows={2}
                    maxLength={200}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Pickup time, urgency, or alternate brand preference..."
                    className="w-full p-3 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600 resize-none"
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Sticky Drawer Footer */}
        {items.length > 0 && (
          <div className="p-5 border-t border-slate-200 bg-slate-50/70 space-y-3">
            {estimatedMrp !== null && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-600">Indicative MRP Total</span>
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  ₹{estimatedMrp.toFixed(2)}
                </span>
              </div>
            )}

            <p className="text-xs text-slate-500 leading-relaxed">
              Availability, wholesale trade pricing, and dispatch details are confirmed directly by{' '}
              {settings.businessName} on WhatsApp.
            </p>

            <div className="flex flex-col gap-2">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-11 inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                Send Order on WhatsApp
              </a>

              <button
                type="button"
                onClick={handleCopyMessage}
                className="w-full h-10 inline-flex items-center justify-center gap-2 px-4 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
                    Order Message Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    Copy Formatted Order Message
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
