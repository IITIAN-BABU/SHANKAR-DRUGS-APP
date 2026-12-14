import {
  AlertCircle,
  CheckCircle2,
  Database,
  Edit3,
  Plus,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import type { Medicine } from '../../types';
import { FIELD_LIMITS, MEDICINE_CATEGORIES, PACK_UNITS } from '../../lib/constants';
import {
  createMedicine,
  deleteMedicine,
  seedStarterMedicines,
  toggleMedicineStock,
  updateMedicine,
} from '../../lib/storeService';

interface MedicinesManagerProps {
  medicines: Medicine[];
  loading: boolean;
}

interface MedicineFormState {
  name: string;
  brand: string;
  salt: string;
  category: string;
  packUnit: string;
  mrp: string;
  inStock: boolean;
}

const EMPTY_FORM: MedicineFormState = {
  name: '',
  brand: '',
  salt: '',
  category: MEDICINE_CATEGORIES[0],
  packUnit: PACK_UNITS[0],
  mrp: '',
  inStock: true,
};

export function MedicinesManager({ medicines, loading }: MedicinesManagerProps) {
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<MedicineFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return medicines;
    return medicines.filter((m) =>
      `${m.name} ${m.brand} ${m.salt} ${m.category} ${m.packUnit}`.toLowerCase().includes(q),
    );
  }, [medicines, search]);

  const openAddForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFeedback(null);
    setShowForm(true);
  };

  const openEditForm = (med: Medicine) => {
    setEditingId(med.id);
    setForm({
      name: med.name,
      brand: med.brand,
      salt: med.salt || '',
      category: med.category || MEDICINE_CATEGORIES[0],
      packUnit: med.packUnit || PACK_UNITS[0],
      mrp: typeof med.mrp === 'number' ? String(med.mrp) : '',
      inStock: med.inStock,
    });
    setFeedback(null);
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const parsedMrp = form.mrp.trim() === '' ? null : Number(form.mrp);
    if (parsedMrp !== null && (!Number.isFinite(parsedMrp) || parsedMrp < 0 || parsedMrp > 1000000)) {
      setFeedback({ type: 'error', text: 'MRP / Rate must be a valid positive number.' });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name,
        brand: form.brand,
        salt: form.salt,
        category: form.category,
        packUnit: form.packUnit,
        mrp: parsedMrp,
        inStock: form.inStock,
      };
      if (editingId) {
        await updateMedicine(editingId, payload);
        setFeedback({ type: 'success', text: `Updated "${form.name.trim()}".` });
      } else {
        await createMedicine(payload);
        setFeedback({ type: 'success', text: `Added "${form.name.trim()}" to catalog.` });
      }
      closeForm();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save medicine.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStock = async (med: Medicine) => {
    setBusyId(med.id);
    setFeedback(null);
    try {
      await toggleMedicineStock(med.id, !med.inStock);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update stock status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (med: Medicine) => {
    setBusyId(med.id);
    setFeedback(null);
    try {
      await deleteMedicine(med.id);
      setConfirmDeleteId(null);
      setFeedback({ type: 'success', text: `Deleted "${med.name}".` });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to delete medicine.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSeedStarter = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      await seedStarterMedicines();
      setFeedback({
        type: 'success',
        text: 'Added 8 starter wholesale medicines. You can edit or delete any item below.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to load starter catalog.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter medicines by name, brand, or salt..."
            aria-label="Filter admin medicines"
            className="w-full h-10 pl-10 pr-4 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {medicines.length === 0 && !loading && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSeedStarter()}
              className="inline-flex items-center gap-2 px-4 h-10 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer"
            >
              <Database className="w-4 h-4 shrink-0" aria-hidden="true" />
              Load 8 Starter Medicines
            </button>
          )}
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-2 px-4 h-10 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            Add Medicine
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`p-3.5 rounded-lg border text-sm flex items-start gap-2.5 ${
            feedback.type === 'success'
              ? 'bg-teal-50 border-teal-200 text-teal-900'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Add / Edit Medicine Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
            <h3 className="text-base font-bold text-slate-900">
              {editingId ? 'Edit Medicine Details' : 'Add New Medicine'}
            </h3>
            <button
              type="button"
              onClick={closeForm}
              aria-label="Close medicine form"
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="med-name" className="block text-xs font-medium text-slate-700 mb-1">
                Medicine Name *
              </label>
              <input
                id="med-name"
                type="text"
                required
                maxLength={FIELD_LIMITS.medicineName}
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g., Dolo 650 Tablet"
                className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
              />
            </div>

            <div>
              <label htmlFor="med-brand" className="block text-xs font-medium text-slate-700 mb-1">
                Brand / Company *
              </label>
              <input
                id="med-brand"
                type="text"
                required
                maxLength={FIELD_LIMITS.brand}
                value={form.brand}
                onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))}
                placeholder="e.g., Micro Labs, Cipla, Alkem"
                className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="med-salt" className="block text-xs font-medium text-slate-700 mb-1">
                Salt / Composition (Optional)
              </label>
              <input
                id="med-salt"
                type="text"
                maxLength={FIELD_LIMITS.salt}
                value={form.salt}
                onChange={(e) => setForm((f) => ({ ...f, salt: e.target.value }))}
                placeholder="e.g., Paracetamol 650mg"
                className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
              />
            </div>

            <div>
              <label
                htmlFor="med-category"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Category *
              </label>
              <input
                id="med-category"
                list="medicine-category-options"
                required
                maxLength={FIELD_LIMITS.category}
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
              />
              <datalist id="medicine-category-options">
                {MEDICINE_CATEGORIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="med-pack" className="block text-xs font-medium text-slate-700 mb-1">
                Pack / Unit *
              </label>
              <input
                id="med-pack"
                list="medicine-pack-options"
                required
                maxLength={FIELD_LIMITS.packUnit}
                value={form.packUnit}
                onChange={(e) => setForm((f) => ({ ...f, packUnit: e.target.value }))}
                placeholder="e.g., Strip (10 Tabs), Box, Bottle, Vial"
                className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
              />
              <datalist id="medicine-pack-options">
                {PACK_UNITS.map((p) => (
                  <option key={p} value={p} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="med-mrp" className="block text-xs font-medium text-slate-700 mb-1">
                MRP / Indicative Rate in ₹ (Optional)
              </label>
              <input
                id="med-mrp"
                type="number"
                step="0.01"
                min="0"
                max="1000000"
                value={form.mrp}
                onChange={(e) => setForm((f) => ({ ...f, mrp: e.target.value }))}
                placeholder="Leave blank if rate on inquiry"
                className="w-full h-10 px-3 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 mb-1">Stock Status</span>
              <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, inStock: true }))}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    form.inStock
                      ? 'bg-white text-teal-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Stock In
                </button>
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, inStock: false }))}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    !form.inStock
                      ? 'bg-white text-rose-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Stock Out
                </button>
              </div>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={closeForm}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Medicine'}
            </button>
          </div>
        </form>
      )}

      {/* Medicines List */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading medicines...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-900 mb-1">
              {medicines.length === 0 ? 'No medicines added yet' : 'No medicines match your search'}
            </p>
            <p className="text-xs text-slate-500">
              {medicines.length === 0
                ? 'Click "Add Medicine" or "Load 8 Starter Medicines" to populate your live catalog.'
                : 'Try clearing the search input.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((med) => {
              const isBusy = busyId === med.id;
              const isConfirming = confirmDeleteId === med.id;
              return (
                <div
                  key={med.id}
                  className="p-4 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/50 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-sm font-semibold text-slate-900">{med.name}</span>
                      <span className="text-xs text-slate-500">· {med.brand}</span>
                      <span className="text-xs text-slate-500">· {med.packUnit}</span>
                      {typeof med.mrp === 'number' && med.mrp > 0 && (
                        <span className="text-xs font-mono tabular-nums text-slate-700">
                          · ₹{med.mrp.toFixed(2)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      <span>{med.category}</span>
                      {med.salt && (
                        <>
                          <span className="mx-1.5 text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span>{med.salt}</span>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleStock(med)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap disabled:opacity-50 cursor-pointer ${
                        med.inStock
                          ? 'bg-teal-50 border-teal-200 text-teal-800 hover:bg-teal-100'
                          : 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                      }`}
                    >
                      {med.inStock ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          Stock In
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          Stock Out
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openEditForm(med)}
                      aria-label={`Edit ${med.name}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                      Edit
                    </button>

                    {isConfirming ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDelete(med)}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-lg cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(med.id)}
                        aria-label={`Delete ${med.name}`}
                        className="w-8 h-8 inline-flex items-center justify-center text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
