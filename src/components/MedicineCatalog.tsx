import {
  CheckCircle2,
  Lock,
  MessageCircle,
  Minus,
  Plus,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { CartItem, Medicine, StoreSettings } from '../types';
import { buildDirectWhatsAppUrl } from '../lib/whatsapp';

interface MedicineCatalogProps {
  medicines: Medicine[];
  loading: boolean;
  settings: StoreSettings;
  cart: Record<string, CartItem>;
  onAddToCart: (medicine: Medicine) => void;
  onUpdateQty: (medicineId: string, nextQty: number) => void;
  onOpenAdmin: () => void;
}

type StockFilter = 'all' | 'in' | 'out';

export function MedicineCatalog({
  medicines,
  loading,
  settings,
  cart,
  onAddToCart,
  onUpdateQty,
  onOpenAdmin,
}: MedicineCatalogProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  const categories = useMemo(() => {
    const unique = new Set<string>();
    medicines.forEach((m) => {
      const cat = m.category?.trim();
      if (cat) unique.add(cat);
    });
    const sorted = Array.from(unique).sort((a, b) => {
      if (a === 'Other') return 1;
      if (b === 'Other') return -1;
      return a.localeCompare(b);
    });
    return ['All', ...sorted];
  }, [medicines]);

  const activeCategoryFilter = categories.includes(categoryFilter) ? categoryFilter : 'All';

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isSearchingAdmin =
    normalizedQuery === 'admin' ||
    normalizedQuery === 'owner' ||
    normalizedQuery === 'admin panel' ||
    normalizedQuery === 'login';

  const filteredMedicines = useMemo(() => {
    return medicines.filter((med) => {
      if (stockFilter === 'in' && !med.inStock) return false;
      if (stockFilter === 'out' && med.inStock) return false;
      if (activeCategoryFilter !== 'All' && med.category?.trim() !== activeCategoryFilter) {
        return false;
      }

      if (!normalizedQuery) return true;
      const haystack = `${med.name} ${med.brand} ${med.salt} ${med.category} ${med.packUnit}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [medicines, stockFilter, activeCategoryFilter, normalizedQuery]);

  const stockInCount = useMemo(() => medicines.filter((m) => m.inStock).length, [medicines]);
  const stockOutCount = medicines.length - stockInCount;

  return (
    <section
      id="catalog"
      aria-labelledby="catalog-heading"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10"
    >
      {/* Section Heading & Live Summary */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-6">
        <div>
          <h2
            id="catalog-heading"
            className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900"
          >
            Medicine Catalog & Live Stock
          </h2>
          <p className="text-sm text-slate-500 mt-1.5">
            <span>{medicines.length} listed</span>
            <span className="mx-2 text-slate-300" aria-hidden="true">
              ·
            </span>
            <span className="text-teal-800 font-medium">{stockInCount} Stock In</span>
            <span className="mx-2 text-slate-300" aria-hidden="true">
              ·
            </span>
            <span>{stockOutCount} Stock Out</span>
          </p>
        </div>

        {/* Stock Status Segmented Control */}
        <div
          role="group"
          aria-label="Filter by stock status"
          className="inline-flex items-center p-1 bg-slate-100 rounded-lg self-start sm:self-auto"
        >
          {(
            [
              { id: 'all', label: 'All Stock' },
              { id: 'in', label: 'Stock In' },
              { id: 'out', label: 'Stock Out' },
            ] as const
          ).map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setStockFilter(option.id)}
              className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                stockFilter === option.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {/* Search & Category Controls */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200/80 space-y-4">
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search medicine name, brand/company, salt composition, or pack..."
              aria-label="Search medicines"
              className="w-full h-11 pl-10 pr-10 text-sm text-slate-900 placeholder:text-slate-400 bg-slate-50/70 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-md cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {isSearchingAdmin && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-teal-50/70 border border-teal-200/70 rounded-lg text-sm">
              <div className="flex items-center gap-2 text-slate-700">
                <Lock className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
                <span>Looking for the store owner dashboard?</span>
              </div>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="text-sm font-semibold text-teal-800 hover:text-teal-950 underline underline-offset-4 whitespace-nowrap cursor-pointer"
              >
                Open Admin Panel
              </button>
            </div>
          )}

          {categories.length > 1 && (
            <div
              role="group"
              aria-label="Filter by medicine category"
              className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
            >
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeCategoryFilter === cat
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Loading State */}
        {loading ? (
          <div className="divide-y divide-slate-100">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="p-5 flex items-center justify-between gap-4 animate-pulse">
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-48 bg-slate-200 rounded" />
                  <div className="h-3 w-72 bg-slate-100 rounded" />
                </div>
                <div className="h-9 w-28 bg-slate-100 rounded-lg" />
              </div>
            ))}
          </div>
        ) : medicines.length === 0 ? (
          /* Empty Database State */
          <div className="px-6 py-14 text-center max-w-lg mx-auto">
            <h3 className="text-lg font-semibold text-slate-900 mb-2">
              Medicine catalog is being updated
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed mb-6">
              No medicines have been published yet. Retailers and buyers can message {settings.businessName}{' '}
              directly on WhatsApp for immediate stock availability, or the owner can sign in to add inventory.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <a
                href={buildDirectWhatsAppUrl(settings)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                Inquire on WhatsApp
              </a>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Owner Admin Sign In
              </button>
            </div>
          </div>
        ) : filteredMedicines.length === 0 ? (
          /* No Search Match State */
          <div className="px-6 py-12 text-center">
            <p className="text-base font-medium text-slate-900 mb-1">
              No matching medicines found
            </p>
            <p className="text-sm text-slate-500 mb-4">
              Try a different medicine name, brand, salt composition, or reset your active filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStockFilter('all');
                setCategoryFilter('All');
              }}
              className="px-4 py-2 text-sm font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <>
            {/* Desktop Scannable Wholesale Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/80 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3.5 pl-6 pr-4">Medicine & Composition</th>
                    <th className="py-3.5 px-4">Company & Category</th>
                    <th className="py-3.5 px-4">Pack / Unit</th>
                    <th className="py-3.5 px-4 text-right">MRP / Rate</th>
                    <th className="py-3.5 px-4">Availability</th>
                    <th className="py-3.5 pl-4 pr-6 text-right">Order Quantity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredMedicines.map((med) => {
                    const selectedQty = cart[med.id]?.quantity ?? 0;
                    return (
                      <tr
                        key={med.id}
                        className={`transition-colors ${
                          med.inStock ? 'hover:bg-slate-50/70' : 'bg-slate-50/40 text-slate-500'
                        }`}
                      >
                        <td className="py-4 pl-6 pr-4 align-top max-w-sm">
                          <div
                            className={`font-semibold ${
                              med.inStock ? 'text-slate-900' : 'text-slate-500'
                            }`}
                          >
                            {med.name}
                          </div>
                          {med.salt && (
                            <div className="text-xs text-slate-500 mt-0.5 leading-snug">
                              {med.salt}
                            </div>
                          )}
                        </td>
                        <td className="py-4 px-4 align-top">
                          <div className={med.inStock ? 'text-slate-800' : 'text-slate-500'}>
                            {med.brand}
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5">{med.category}</div>
                        </td>
                        <td className="py-4 px-4 align-top whitespace-nowrap text-slate-700">
                          {med.packUnit}
                        </td>
                        <td className="py-4 px-4 align-top text-right whitespace-nowrap font-mono tabular-nums">
                          {typeof med.mrp === 'number' && med.mrp > 0 ? (
                            <span className="text-slate-900 font-medium">
                              ₹{med.mrp.toFixed(2)}
                            </span>
                          ) : (
                            <span className="text-xs font-sans text-slate-400">On Inquiry</span>
                          )}
                        </td>
                        <td className="py-4 px-4 align-top whitespace-nowrap">
                          {med.inStock ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800">
                              <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                              Stock In
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700">
                              <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                              Stock Out
                            </span>
                          )}
                        </td>
                        <td className="py-4 pl-4 pr-6 align-top text-right whitespace-nowrap">
                          {!med.inStock ? (
                            <span className="inline-block text-xs font-medium text-slate-400 py-2">
                              Unavailable
                            </span>
                          ) : selectedQty > 0 ? (
                            <div className="inline-flex items-center border border-teal-700/30 bg-teal-50/50 rounded-lg overflow-hidden">
                              <button
                                type="button"
                                onClick={() => onUpdateQty(med.id, selectedQty - 1)}
                                aria-label={`Decrease quantity for ${med.name}`}
                                className="w-9 h-9 inline-flex items-center justify-center text-teal-900 hover:bg-teal-100/70 transition-colors cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <span className="w-10 text-center font-mono text-sm font-medium tabular-nums text-slate-900">
                                {selectedQty}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateQty(med.id, selectedQty + 1)}
                                aria-label={`Increase quantity for ${med.name}`}
                                className="w-9 h-9 inline-flex items-center justify-center text-teal-900 hover:bg-teal-100/70 transition-colors cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onAddToCart(med)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-700 hover:text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              Add to Order
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile & Tablet Responsive List */}
            <div className="lg:hidden divide-y divide-slate-100">
              {filteredMedicines.map((med) => {
                const selectedQty = cart[med.id]?.quantity ?? 0;
                return (
                  <div
                    key={med.id}
                    className={`p-4 sm:p-5 space-y-3 ${!med.inStock ? 'bg-slate-50/50' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3
                          className={`text-base font-semibold leading-snug ${
                            med.inStock ? 'text-slate-900' : 'text-slate-500'
                          }`}
                        >
                          {med.name}
                        </h3>
                        <p className="text-xs text-slate-500 mt-1">
                          <span>{med.brand}</span>
                          <span className="mx-1.5 text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span>{med.packUnit}</span>
                          <span className="mx-1.5 text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span>{med.category}</span>
                        </p>
                        {med.salt && (
                          <p className="text-xs text-slate-500 mt-1 leading-snug">{med.salt}</p>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        {typeof med.mrp === 'number' && med.mrp > 0 ? (
                          <div className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                            ₹{med.mrp.toFixed(2)}
                          </div>
                        ) : (
                          <div className="text-xs text-slate-400">Rate on inquiry</div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-1">
                      {med.inStock ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800">
                          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                          Stock In
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700">
                          <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                          Stock Out — Unavailable
                        </span>
                      )}

                      {!med.inStock ? (
                        <span className="text-xs font-medium text-slate-400">Unavailable</span>
                      ) : selectedQty > 0 ? (
                        <div className="inline-flex items-center border border-teal-700/30 bg-teal-50/50 rounded-lg overflow-hidden">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(med.id, selectedQty - 1)}
                            aria-label={`Decrease quantity for ${med.name}`}
                            className="w-11 h-11 inline-flex items-center justify-center text-teal-900 hover:bg-teal-100/70 transition-colors cursor-pointer"
                          >
                            <Minus className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <span className="w-10 text-center font-mono text-sm font-medium tabular-nums text-slate-900">
                            {selectedQty}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(med.id, selectedQty + 1)}
                            aria-label={`Increase quantity for ${med.name}`}
                            className="w-11 h-11 inline-flex items-center justify-center text-teal-900 hover:bg-teal-100/70 transition-colors cursor-pointer"
                          >
                            <Plus className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onAddToCart(med)}
                          className="inline-flex items-center gap-1.5 px-4 h-11 text-sm font-semibold text-teal-800 bg-teal-50 hover:bg-teal-700 hover:text-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Plus className="w-4 h-4" aria-hidden="true" />
                          Add to Order
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* Informational Wholesale Order Notice */}
        <div className="px-5 py-4 bg-slate-50/80 border-t border-slate-200/80 text-xs sm:text-sm text-slate-600">
          {settings.orderNote ||
            'Medicine availability and wholesale orders are confirmed directly via WhatsApp.'}
        </div>
      </div>
    </section>
  );
}
