import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  Edit3,
  Plus,
  RotateCcw,
  Save,
  Search,
  Tags,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { Medicine } from '../../types';
import { FIELD_LIMITS, MEDICINE_CATEGORIES, PACK_UNITS } from '../../lib/constants';
import { DEMO_MEDICINES_50, DEMO_MEDICINE_ID_PREFIX } from '../../lib/demoMedicines';
import { sanitizeSearchQuery } from '../../lib/sanitize';
import {
  createMedicine,
  deleteMedicine,
  reassignMedicinesCategory,
  reassignMedicinesPackUnit,
  removeDemoMedicines,
  seedDemoMedicines,
  toggleMedicineStock,
  updateMedicine,
} from '../../lib/storeService';

interface MedicinesManagerProps {
  medicines: Medicine[];
  loading: boolean;
}

const CUSTOM_OPTION_VALUE = '__custom__';
const FALLBACK_OPTION = 'Other';
const ADMIN_DEFAULT_DISPLAY_LIMIT = 10;
const HIDDEN_CATEGORIES_STORAGE_KEY = 'shankar_drugs_hidden_categories_v1';
const HIDDEN_UNITS_STORAGE_KEY = 'shankar_drugs_hidden_pack_units_v1';
const DEFAULT_CATEGORY_SET = new Set<string>(MEDICINE_CATEGORIES);
const DEFAULT_UNIT_SET = new Set<string>(PACK_UNITS);

type AdminStockFilter = 'all' | 'in' | 'out';

interface MedicineFormState {
  name: string;
  brand: string;
  salt: string;
  category: string;
  customCategory: string;
  packUnit: string;
  customPackUnit: string;
  mrp: string;
  inStock: boolean;
}

const EMPTY_FORM: MedicineFormState = {
  name: '',
  brand: '',
  salt: '',
  category: MEDICINE_CATEGORIES[0],
  customCategory: '',
  packUnit: PACK_UNITS[0],
  customPackUnit: '',
  mrp: '',
  inStock: true,
};

function loadHiddenDefaults(storageKey: string, allowedDefaults: Set<string>): string[] {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is string =>
        typeof item === 'string' && allowedDefaults.has(item) && item !== FALLBACK_OPTION,
    );
  } catch {
    return [];
  }
}

export function MedicinesManager({ medicines, loading }: MedicinesManagerProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [stockFilter, setStockFilter] = useState<AdminStockFilter>('all');
  const [showAllMedicines, setShowAllMedicines] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [showOptionsManager, setShowOptionsManager] = useState(false);
  const [editingMedicine, setEditingMedicine] = useState<Medicine | null>(null);
  const [form, setForm] = useState<MedicineFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const [hiddenCategoryDefaults, setHiddenCategoryDefaults] = useState<string[]>(() =>
    loadHiddenDefaults(HIDDEN_CATEGORIES_STORAGE_KEY, DEFAULT_CATEGORY_SET),
  );
  const [hiddenUnitDefaults, setHiddenUnitDefaults] = useState<string[]>(() =>
    loadHiddenDefaults(HIDDEN_UNITS_STORAGE_KEY, DEFAULT_UNIT_SET),
  );

  const [confirmDeleteCategory, setConfirmDeleteCategory] = useState<string | null>(null);
  const [deletingCategory, setDeletingCategory] = useState(false);

  const [confirmDeleteUnit, setConfirmDeleteUnit] = useState<string | null>(null);
  const [deletingUnit, setDeletingUnit] = useState(false);

  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDemoAction, setConfirmDemoAction] = useState<'add' | 'remove' | null>(null);
  const [demoBusy, setDemoBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(
        HIDDEN_CATEGORIES_STORAGE_KEY,
        JSON.stringify(hiddenCategoryDefaults),
      );
    } catch {
      // Ignore storage write errors
    }
  }, [hiddenCategoryDefaults]);

  useEffect(() => {
    try {
      window.localStorage.setItem(HIDDEN_UNITS_STORAGE_KEY, JSON.stringify(hiddenUnitDefaults));
    } catch {
      // Ignore storage write errors
    }
  }, [hiddenUnitDefaults]);

  // Close Add/Edit modal cleanly on Escape
  useEffect(() => {
    if (!showForm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        setShowForm(false);
        setEditingMedicine(null);
        setFormError(null);
        setConfirmDeleteCategory(null);
        setConfirmDeleteUnit(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showForm, saving]);

  const demoMedicines = useMemo(
    () =>
      medicines.filter((m) => Boolean(m.isDemo) || m.id.startsWith(DEMO_MEDICINE_ID_PREFIX)),
    [medicines],
  );

  const existingMedicineIds = useMemo(() => new Set(medicines.map((m) => m.id)), [medicines]);

  const missingDemoCount = useMemo(
    () => DEMO_MEDICINES_50.filter((m) => !existingMedicineIds.has(m.id)).length,
    [existingMedicineIds],
  );

  // --- Category Lists & Counts ---
  const activeDefaultCategories = useMemo(() => {
    const hiddenSet = new Set(hiddenCategoryDefaults);
    return MEDICINE_CATEGORIES.filter((cat) => cat === FALLBACK_OPTION || !hiddenSet.has(cat));
  }, [hiddenCategoryDefaults]);

  const customCategories = useMemo(() => {
    const seen = new Set<string>(activeDefaultCategories.map((c) => c.toLowerCase()));
    const list: string[] = [];
    medicines.forEach((m) => {
      const cat = m.category?.trim();
      if (cat && !seen.has(cat.toLowerCase())) {
        seen.add(cat.toLowerCase());
        list.push(cat);
      }
    });
    return list.sort((a, b) => a.localeCompare(b));
  }, [medicines, activeDefaultCategories]);

  const allAvailableCategories = useMemo(
    () => [...activeDefaultCategories, ...customCategories],
    [activeDefaultCategories, customCategories],
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    medicines.forEach((m) => {
      const cat = m.category?.trim();
      if (cat) counts[cat] = (counts[cat] ?? 0) + 1;
    });
    return counts;
  }, [medicines]);

  const activeCategoryFilter =
    categoryFilter === 'All' || allAvailableCategories.includes(categoryFilter)
      ? categoryFilter
      : 'All';

  const normalizedSearch = sanitizeSearchQuery(search).toLowerCase();

  // Search & filter across ALL medicines in Cloud Firestore
  const filtered = useMemo(() => {
    return medicines.filter((m) => {
      if (stockFilter === 'in' && !m.inStock) return false;
      if (stockFilter === 'out' && m.inStock) return false;
      if (
        activeCategoryFilter !== 'All' &&
        (m.category?.trim() || FALLBACK_OPTION).toLowerCase() !==
          activeCategoryFilter.toLowerCase()
      ) {
        return false;
      }
      if (!normalizedSearch) return true;
      return `${m.name} ${m.brand} ${m.salt} ${m.category} ${m.packUnit}`
        .toLowerCase()
        .includes(normalizedSearch);
    });
  }, [medicines, stockFilter, activeCategoryFilter, normalizedSearch]);

  const isDefaultUnfiltered =
    normalizedSearch === '' && activeCategoryFilter === 'All' && stockFilter === 'all';

  const displayedMedicines = useMemo(() => {
    if (!isDefaultUnfiltered || showAllMedicines) {
      return filtered;
    }
    return filtered.slice(0, ADMIN_DEFAULT_DISPLAY_LIMIT);
  }, [filtered, isDefaultUnfiltered, showAllMedicines]);

  const canToggleShowAll = isDefaultUnfiltered && filtered.length > ADMIN_DEFAULT_DISPLAY_LIMIT;

  const adminSummaryText = useMemo(() => {
    if (medicines.length === 0) return '';
    if (!isDefaultUnfiltered) {
      return `Showing ${filtered.length} matching ${
        filtered.length === 1 ? 'medicine' : 'medicines'
      } out of ${medicines.length} total`;
    }
    return `Showing ${displayedMedicines.length} of ${filtered.length} ${
      filtered.length === 1 ? 'medicine' : 'medicines'
    }`;
  }, [medicines.length, isDefaultUnfiltered, filtered.length, displayedMedicines.length]);

  // --- Pack / Unit Lists & Counts ---
  const activeDefaultUnits = useMemo(() => {
    const hiddenSet = new Set(hiddenUnitDefaults);
    return PACK_UNITS.filter((unit) => unit === FALLBACK_OPTION || !hiddenSet.has(unit));
  }, [hiddenUnitDefaults]);

  const customUnits = useMemo(() => {
    const seen = new Set<string>(activeDefaultUnits.map((u) => u.toLowerCase()));
    const list: string[] = [];
    medicines.forEach((m) => {
      const unit = m.packUnit?.trim();
      if (unit && !seen.has(unit.toLowerCase())) {
        seen.add(unit.toLowerCase());
        list.push(unit);
      }
    });
    return list.sort((a, b) => a.localeCompare(b));
  }, [medicines, activeDefaultUnits]);

  const allAvailableUnits = useMemo(
    () => [...activeDefaultUnits, ...customUnits],
    [activeDefaultUnits, customUnits],
  );

  const unitCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    medicines.forEach((m) => {
      const unit = m.packUnit?.trim();
      if (unit) counts[unit] = (counts[unit] ?? 0) + 1;
    });
    return counts;
  }, [medicines]);

  const openAddForm = () => {
    setEditingMedicine(null);
    setForm({
      ...EMPTY_FORM,
      category: activeDefaultCategories[0] || FALLBACK_OPTION,
      packUnit: activeDefaultUnits[0] || FALLBACK_OPTION,
    });
    setFormError(null);
    setConfirmDeleteCategory(null);
    setConfirmDeleteUnit(null);
    setFeedback(null);
    setShowForm(true);
  };

  const openEditForm = (med: Medicine) => {
    setEditingMedicine(med);

    const savedCategory = (med.category || '').trim();
    const isCategoryAvailable = allAvailableCategories.includes(savedCategory);

    const savedUnit = (med.packUnit || '').trim();
    const isUnitAvailable = allAvailableUnits.includes(savedUnit);

    setForm({
      name: med.name || '',
      brand: med.brand || '',
      salt: med.salt || '',
      category: isCategoryAvailable
        ? savedCategory
        : savedCategory
          ? CUSTOM_OPTION_VALUE
          : activeDefaultCategories[0] || FALLBACK_OPTION,
      customCategory: isCategoryAvailable ? '' : savedCategory,
      packUnit: isUnitAvailable
        ? savedUnit
        : savedUnit
          ? CUSTOM_OPTION_VALUE
          : activeDefaultUnits[0] || FALLBACK_OPTION,
      customPackUnit: isUnitAvailable ? '' : savedUnit,
      mrp: typeof med.mrp === 'number' ? String(med.mrp) : '',
      inStock: Boolean(med.inStock),
    });
    setFormError(null);
    setConfirmDeleteCategory(null);
    setConfirmDeleteUnit(null);
    setConfirmDeleteId(null);
    setFeedback(null);
    setShowForm(true);
  };

  const closeForm = () => {
    if (saving) return;
    setShowForm(false);
    setEditingMedicine(null);
    setFormError(null);
    setConfirmDeleteCategory(null);
    setConfirmDeleteUnit(null);
    setForm({
      ...EMPTY_FORM,
      category: activeDefaultCategories[0] || FALLBACK_OPTION,
      packUnit: activeDefaultUnits[0] || FALLBACK_OPTION,
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setFormError(null);
    setFeedback(null);

    const trimmedName = form.name.trim();
    const trimmedBrand = form.brand.trim();
    if (!trimmedName || !trimmedBrand) {
      setFormError('Medicine Name and Brand / Company are required.');
      return;
    }

    const resolvedCategory =
      form.category === CUSTOM_OPTION_VALUE ? form.customCategory.trim() : form.category.trim();
    if (!resolvedCategory) {
      setFormError('Please enter a custom category name.');
      return;
    }

    const resolvedPackUnit =
      form.packUnit === CUSTOM_OPTION_VALUE ? form.customPackUnit.trim() : form.packUnit.trim();
    if (!resolvedPackUnit) {
      setFormError('Please enter a custom pack / unit name.');
      return;
    }

    const parsedMrp = form.mrp.trim() === '' ? null : Number(form.mrp);
    if (
      parsedMrp !== null &&
      (!Number.isFinite(parsedMrp) || parsedMrp < 0 || parsedMrp > 1000000)
    ) {
      setFormError('MRP / Rate must be a valid positive number.');
      return;
    }

    setSaving(true);
    try {
      // Re-enable any hidden default if admin explicitly types it back in
      if (hiddenCategoryDefaults.includes(resolvedCategory)) {
        setHiddenCategoryDefaults((prev) => prev.filter((c) => c !== resolvedCategory));
      }
      if (hiddenUnitDefaults.includes(resolvedPackUnit)) {
        setHiddenUnitDefaults((prev) => prev.filter((u) => u !== resolvedPackUnit));
      }

      const payload = {
        name: trimmedName,
        brand: trimmedBrand,
        salt: form.salt.trim(),
        category: resolvedCategory,
        packUnit: resolvedPackUnit,
        mrp: parsedMrp,
        inStock: form.inStock,
      };

      if (editingMedicine) {
        await updateMedicine(editingMedicine.id, payload);
        setFeedback({ type: 'success', text: `Updated "${trimmedName}" in place.` });
      } else {
        await createMedicine(payload);
        setFeedback({ type: 'success', text: `Added "${trimmedName}" to catalog.` });
      }

      setShowForm(false);
      setEditingMedicine(null);
      setFormError(null);
      setConfirmDeleteCategory(null);
      setConfirmDeleteUnit(null);
      setForm({
        ...EMPTY_FORM,
        category: activeDefaultCategories[0] || FALLBACK_OPTION,
        packUnit: activeDefaultUnits[0] || FALLBACK_OPTION,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save medicine.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeleteCategory = async (categoryName: string) => {
    if (deletingCategory || categoryName === FALLBACK_OPTION) return;
    setDeletingCategory(true);
    setFeedback(null);
    setFormError(null);

    const affectedIds = medicines
      .filter((m) => m.category?.trim().toLowerCase() === categoryName.toLowerCase())
      .map((m) => m.id);

    try {
      if (affectedIds.length > 0) {
        await reassignMedicinesCategory(affectedIds, FALLBACK_OPTION);
      }

      if (DEFAULT_CATEGORY_SET.has(categoryName)) {
        setHiddenCategoryDefaults((prev) =>
          prev.includes(categoryName) ? prev : [...prev, categoryName],
        );
      }

      setForm((prev) => {
        if (prev.category === categoryName) {
          return { ...prev, category: FALLBACK_OPTION };
        }
        if (
          prev.category === CUSTOM_OPTION_VALUE &&
          prev.customCategory.trim().toLowerCase() === categoryName.toLowerCase()
        ) {
          return { ...prev, category: FALLBACK_OPTION, customCategory: '' };
        }
        return prev;
      });

      setConfirmDeleteCategory(null);
      setFeedback({
        type: 'success',
        text:
          affectedIds.length > 0
            ? `Removed category "${categoryName}" and moved ${affectedIds.length} ${
                affectedIds.length === 1 ? 'medicine' : 'medicines'
              } to "${FALLBACK_OPTION}".`
            : `Removed category "${categoryName}".`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete category.';
      if (showForm) setFormError(msg);
      else setFeedback({ type: 'error', text: msg });
    } finally {
      setDeletingCategory(false);
    }
  };

  const handleConfirmDeleteUnit = async (unitName: string) => {
    if (deletingUnit || unitName === FALLBACK_OPTION) return;
    setDeletingUnit(true);
    setFeedback(null);
    setFormError(null);

    const affectedIds = medicines
      .filter((m) => m.packUnit?.trim().toLowerCase() === unitName.toLowerCase())
      .map((m) => m.id);

    try {
      if (affectedIds.length > 0) {
        await reassignMedicinesPackUnit(affectedIds, FALLBACK_OPTION);
      }

      if (DEFAULT_UNIT_SET.has(unitName)) {
        setHiddenUnitDefaults((prev) => (prev.includes(unitName) ? prev : [...prev, unitName]));
      }

      setForm((prev) => {
        if (prev.packUnit === unitName) {
          return { ...prev, packUnit: FALLBACK_OPTION };
        }
        if (
          prev.packUnit === CUSTOM_OPTION_VALUE &&
          prev.customPackUnit.trim().toLowerCase() === unitName.toLowerCase()
        ) {
          return { ...prev, packUnit: FALLBACK_OPTION, customPackUnit: '' };
        }
        return prev;
      });

      setConfirmDeleteUnit(null);
      setFeedback({
        type: 'success',
        text:
          affectedIds.length > 0
            ? `Removed unit "${unitName}" and updated ${affectedIds.length} ${
                affectedIds.length === 1 ? 'medicine' : 'medicines'
              } to "${FALLBACK_OPTION}".`
            : `Removed unit "${unitName}".`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete pack / unit.';
      if (showForm) setFormError(msg);
      else setFeedback({ type: 'error', text: msg });
    } finally {
      setDeletingUnit(false);
    }
  };

  const handleRestoreDefaultCategories = () => {
    setHiddenCategoryDefaults([]);
    setConfirmDeleteCategory(null);
    setFeedback({ type: 'success', text: 'Restored all default medicine categories.' });
  };

  const handleRestoreDefaultUnits = () => {
    setHiddenUnitDefaults([]);
    setConfirmDeleteUnit(null);
    setFeedback({ type: 'success', text: 'Restored all default pack / unit options.' });
  };

  const handleToggleStock = async (med: Medicine) => {
    if (busyId) return;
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
    if (busyId) return;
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

  const handleConfirmAddDemoMedicines = async () => {
    if (demoBusy) return;
    setDemoBusy(true);
    setFeedback(null);
    try {
      const addedCount = await seedDemoMedicines(existingMedicineIds);
      setConfirmDemoAction(null);
      setFeedback({
        type: 'success',
        text:
          addedCount > 0
            ? `Added ${addedCount} sample wholesale ${
                addedCount === 1 ? 'medicine' : 'medicines'
              } to Cloud Firestore. You can test search, filters, stock toggles, and remove all demo items anytime.`
            : 'All 50 sample medicines are already present in your catalog.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to load sample medicines.',
      });
    } finally {
      setDemoBusy(false);
    }
  };

  const handleConfirmRemoveDemoMedicines = async () => {
    if (demoBusy) return;
    const demoIds = demoMedicines.map((m) => m.id);
    if (demoIds.length === 0) {
      setConfirmDemoAction(null);
      return;
    }

    setDemoBusy(true);
    setFeedback(null);
    try {
      const removedCount = await removeDemoMedicines(demoIds);
      if (editingMedicine && demoIds.includes(editingMedicine.id)) {
        setShowForm(false);
        setEditingMedicine(null);
      }
      setConfirmDemoAction(null);
      setFeedback({
        type: 'success',
        text: `Removed ${removedCount} demo ${
          removedCount === 1 ? 'medicine' : 'medicines'
        } from Cloud Firestore. Manually added medicines were left untouched.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to remove demo medicines.',
      });
    } finally {
      setDemoBusy(false);
    }
  };

  const renderDeleteCategoryConfirmation = () => {
    if (!confirmDeleteCategory) return null;
    const count = categoryCounts[confirmDeleteCategory] ?? 0;
    return (
      <div
        role="alert"
        className="p-3.5 bg-rose-50/90 border border-rose-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
      >
        <div className="text-rose-900 leading-relaxed">
          Delete category <span className="font-semibold">"{confirmDeleteCategory}"</span>?{' '}
          {count > 0 ? (
            <span>
              {count} existing {count === 1 ? 'medicine' : 'medicines'} will be safely moved to{' '}
              <span className="font-semibold">"{FALLBACK_OPTION}"</span> in Firestore.
            </span>
          ) : (
            <span>It will be removed from the available category list.</span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={deletingCategory}
            onClick={() => void handleConfirmDeleteCategory(confirmDeleteCategory)}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer"
          >
            {deletingCategory ? 'Removing...' : 'Confirm Delete'}
          </button>
          <button
            type="button"
            disabled={deletingCategory}
            onClick={() => setConfirmDeleteCategory(null)}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  };

  const renderDeleteUnitConfirmation = () => {
    if (!confirmDeleteUnit) return null;
    const count = unitCounts[confirmDeleteUnit] ?? 0;
    return (
      <div
        role="alert"
        className="p-3.5 bg-rose-50/90 border border-rose-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
      >
        <div className="text-rose-900 leading-relaxed">
          Delete pack / unit <span className="font-semibold">"{confirmDeleteUnit}"</span>?{' '}
          {count > 0 ? (
            <span>
              {count} existing {count === 1 ? 'medicine' : 'medicines'} will be safely updated to{' '}
              <span className="font-semibold">"{FALLBACK_OPTION}"</span> in Firestore.
            </span>
          ) : (
            <span>It will be removed from the available unit options.</span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={deletingUnit}
            onClick={() => void handleConfirmDeleteUnit(confirmDeleteUnit)}
            className="px-3 py-1.5 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer"
          >
            {deletingUnit ? 'Removing...' : 'Confirm Delete'}
          </button>
          <button
            type="button"
            disabled={deletingUnit}
            onClick={() => setConfirmDeleteUnit(null)}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            maxLength={120}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search all ${medicines.length > 0 ? medicines.length : ''} medicines by name, brand, salt, or category...`}
            aria-label="Filter admin medicines"
            className="w-full h-10 pl-10 pr-9 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear admin search"
              className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!loading && (
            <button
              type="button"
              disabled={demoBusy || missingDemoCount === 0}
              onClick={() => {
                setConfirmDeleteId(null);
                setConfirmDemoAction((prev) => (prev === 'add' ? null : 'add'));
              }}
              title={
                missingDemoCount === 0
                  ? 'All 50 sample medicines are already loaded'
                  : `Add ${missingDemoCount} sample medicines across all categories`
              }
              className="inline-flex items-center gap-2 px-3.5 h-10 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors whitespace-nowrap disabled:opacity-55 disabled:cursor-not-allowed cursor-pointer"
            >
              <Database className="w-4 h-4 shrink-0" aria-hidden="true" />
              {missingDemoCount === 0
                ? '50 Sample Medicines Loaded'
                : missingDemoCount === DEMO_MEDICINES_50.length
                  ? 'Add 50 Sample Medicines'
                  : `Add 50 Sample Medicines (+${missingDemoCount})`}
            </button>
          )}
          {!loading && demoMedicines.length > 0 && (
            <button
              type="button"
              disabled={demoBusy}
              onClick={() => {
                setConfirmDeleteId(null);
                setConfirmDemoAction((prev) => (prev === 'remove' ? null : 'remove'));
              }}
              className="inline-flex items-center gap-2 px-3.5 h-10 text-sm font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer"
            >
              <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              Remove Demo Medicines ({demoMedicines.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setShowOptionsManager((prev) => !prev);
              setConfirmDeleteCategory(null);
              setConfirmDeleteUnit(null);
            }}
            className={`inline-flex items-center gap-2 px-3.5 h-10 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              showOptionsManager
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Tags className="w-4 h-4 shrink-0" aria-hidden="true" />
            Manage Categories & Units
          </button>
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

      {/* Inline confirmation for adding or removing 50 sample demo medicines */}
      {confirmDemoAction === 'add' && (
        <div
          role="alert"
          className="p-4 bg-teal-50/80 border border-teal-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
        >
          <div className="text-slate-800 leading-relaxed">
            <span className="font-semibold text-slate-900">
              Load {missingDemoCount} sample wholesale{' '}
              {missingDemoCount === 1 ? 'medicine' : 'medicines'}?
            </span>{' '}
            This adds realistic medicines across all 7 categories (with brands, salts, pack units,
            MRPs, and mixed Stock In / Stock Out statuses) tagged as demo items so you can remove
            them in one click later.
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={demoBusy}
              onClick={() => void handleConfirmAddDemoMedicines()}
              className="px-4 h-9 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer"
            >
              {demoBusy ? 'Adding Sample Medicines...' : `Confirm & Add (${missingDemoCount})`}
            </button>
            <button
              type="button"
              disabled={demoBusy}
              onClick={() => setConfirmDemoAction(null)}
              className="px-3 h-9 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {confirmDemoAction === 'remove' && (
        <div
          role="alert"
          className="p-4 bg-rose-50/90 border border-rose-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
        >
          <div className="text-rose-950 leading-relaxed">
            <span className="font-semibold">
              Remove all {demoMedicines.length} demo{' '}
              {demoMedicines.length === 1 ? 'medicine' : 'medicines'}?
            </span>{' '}
            Only tagged sample medicines will be deleted from Cloud Firestore. Every medicine you
            added manually will stay untouched.
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={demoBusy}
              onClick={() => void handleConfirmRemoveDemoMedicines()}
              className="px-4 h-9 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-lg transition-colors whitespace-nowrap disabled:opacity-60 cursor-pointer"
            >
              {demoBusy ? 'Removing Demo Items...' : `Confirm Remove (${demoMedicines.length})`}
            </button>
            <button
              type="button"
              disabled={demoBusy}
              onClick={() => setConfirmDemoAction(null)}
              className="px-3 h-9 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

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

      {/* Dedicated Categories & Pack/Units Manager Panel */}
      {showOptionsManager && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-6">
          <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Manage Categories & Pack / Units
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Delete unwanted custom or default names. Any medicines using a deleted option are
                safely reassigned to "{FALLBACK_OPTION}" in Cloud Firestore.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowOptionsManager(false);
                setConfirmDeleteCategory(null);
                setConfirmDeleteUnit(null);
              }}
              aria-label="Close options manager"
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Categories Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-semibold text-slate-700">Medicine Categories</h4>
              {hiddenCategoryDefaults.length > 0 && (
                <button
                  type="button"
                  onClick={handleRestoreDefaultCategories}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Restore Default Categories
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {allAvailableCategories.map((cat) => {
                const count = categoryCounts[cat] ?? 0;
                const isFallback = cat === FALLBACK_OPTION;
                const isCustom = !DEFAULT_CATEGORY_SET.has(cat);
                return (
                  <div
                    key={cat}
                    className="inline-flex items-center border border-slate-200 bg-slate-50/70 rounded-lg overflow-hidden text-xs"
                  >
                    <span className="px-3 py-2 text-slate-800 font-medium">
                      {cat}
                      {isCustom && <span className="ml-1.5 text-teal-700">(Custom)</span>}
                      <span className="ml-1.5 font-mono text-slate-400">({count})</span>
                    </span>
                    {!isFallback && (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteUnit(null);
                          setConfirmDeleteCategory(cat);
                        }}
                        aria-label={`Delete category ${cat}`}
                        title={`Delete "${cat}"`}
                        className="px-2.5 py-2 border-l border-slate-200 text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {!showForm && renderDeleteCategoryConfirmation()}
          </div>

          {/* Pack / Units Section */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-semibold text-slate-700">Pack / Unit Options</h4>
              {hiddenUnitDefaults.length > 0 && (
                <button
                  type="button"
                  onClick={handleRestoreDefaultUnits}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Restore Default Units
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {allAvailableUnits.map((unit) => {
                const count = unitCounts[unit] ?? 0;
                const isFallback = unit === FALLBACK_OPTION;
                const isCustom = !DEFAULT_UNIT_SET.has(unit);
                return (
                  <div
                    key={unit}
                    className="inline-flex items-center border border-slate-200 bg-slate-50/70 rounded-lg overflow-hidden text-xs"
                  >
                    <span className="px-3 py-2 text-slate-800 font-medium">
                      {unit}
                      {isCustom && <span className="ml-1.5 text-teal-700">(Custom)</span>}
                      <span className="ml-1.5 font-mono text-slate-400">({count})</span>
                    </span>
                    {!isFallback && (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDeleteCategory(null);
                          setConfirmDeleteUnit(unit);
                        }}
                        aria-label={`Delete unit ${unit}`}
                        title={`Delete "${unit}"`}
                        className="px-2.5 py-2 border-l border-slate-200 text-slate-400 hover:text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {!showForm && renderDeleteUnitConfirmation()}
          </div>
        </div>
      )}

      {/* Medicines List / Table */}
      <div className="bg-white border border-slate-200/80 rounded-xl overflow-hidden">
        {/* Compact Filter Bar & Summary */}
        {!loading && medicines.length > 0 && (
          <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200/80 bg-slate-50/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={activeCategoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter medicines by category"
                className="h-9 px-3 text-xs sm:text-sm text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 cursor-pointer"
              >
                <option value="All">All Categories ({medicines.length})</option>
                {allAvailableCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat} ({categoryCounts[cat] ?? 0})
                  </option>
                ))}
              </select>

              <div
                role="group"
                aria-label="Filter medicines by stock status"
                className="inline-flex items-center p-0.5 bg-white border border-slate-200 rounded-lg"
              >
                {(
                  [
                    { id: 'all', label: 'All Stock' },
                    { id: 'in', label: 'Stock In' },
                    { id: 'out', label: 'Stock Out' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStockFilter(opt.id)}
                    className={`px-3 h-8 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      stockFilter === opt.id
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {!isDefaultUnfiltered && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setCategoryFilter('All');
                    setStockFilter('all');
                  }}
                  className="px-2.5 h-9 text-xs font-medium text-teal-800 hover:bg-teal-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  Clear Filters
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 text-xs text-slate-600">
              <span className="tabular-nums">{adminSummaryText}</span>
              {canToggleShowAll && (
                <button
                  type="button"
                  onClick={() => setShowAllMedicines((prev) => !prev)}
                  className="inline-flex items-center gap-1 px-3 h-8 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200/80 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  {showAllMedicines ? (
                    <>
                      <ChevronUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Show Less
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Show All ({filtered.length})
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        )}

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading medicines...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-semibold text-slate-900 mb-1">
              {medicines.length === 0
                ? 'No medicines added yet'
                : 'No medicines match your search or filters'}
            </p>
            <p className="text-xs text-slate-500">
              {medicines.length === 0
                ? 'Click "Add Medicine" or "Add 50 Sample Medicines" to populate your live catalog.'
                : 'Try clearing the search input or resetting your category and stock filters.'}
            </p>
            {medicines.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategoryFilter('All');
                  setStockFilter('all');
                }}
                className="mt-4 px-4 py-2 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-lg transition-colors cursor-pointer"
              >
                Reset Filters
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="divide-y divide-slate-100">
              {displayedMedicines.map((med) => {
                const isBusy = busyId === med.id;
                const isConfirming = confirmDeleteId === med.id;
              const isEditingThis = editingMedicine?.id === med.id && showForm;
              const isDemoItem = Boolean(med.isDemo) || med.id.startsWith(DEMO_MEDICINE_ID_PREFIX);
              return (
                <div
                  key={med.id}
                  className={`p-4 sm:px-6 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
                    isEditingThis ? 'bg-teal-50/40' : 'hover:bg-slate-50/50'
                  }`}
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
                      {isDemoItem && (
                        <span className="text-xs font-medium text-teal-700">· Demo</span>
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
                      className={`inline-flex items-center gap-1.5 px-3 h-9 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap disabled:opacity-50 cursor-pointer ${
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
                      className="inline-flex items-center gap-1.5 px-3.5 h-9 text-xs font-semibold text-slate-800 bg-white border border-slate-300 hover:border-teal-600 hover:text-teal-800 hover:bg-teal-50/50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      Edit
                    </button>

                    {isConfirming ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDelete(med)}
                          className="px-3 h-9 text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 rounded-lg cursor-pointer"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 h-9 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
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
                        title={`Delete ${med.name}`}
                        className="w-9 h-9 inline-flex items-center justify-center text-slate-400 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            </div>

            {canToggleShowAll && (
              <div className="px-4 sm:px-6 py-3.5 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-slate-600 tabular-nums">{adminSummaryText}</p>
                <button
                  type="button"
                  onClick={() => setShowAllMedicines((prev) => !prev)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 h-9 text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200/80 rounded-lg transition-colors whitespace-nowrap cursor-pointer self-start sm:self-auto"
                >
                  {showAllMedicines ? (
                    <>
                      <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
                      Show Less (First {ADMIN_DEFAULT_DISPLAY_LIMIT})
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                      Show All ({filtered.length} Medicines)
                    </>
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Responsive Add / Edit Medicine Modal */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="medicine-modal-title"
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-900/45 backdrop-blur-[1px]"
            onClick={closeForm}
            aria-hidden="true"
          />

          <form
            onSubmit={handleSubmit}
            className="relative z-10 w-full max-w-2xl max-h-[92vh] bg-white border border-slate-200 rounded-xl shadow-xl flex flex-col overflow-hidden"
          >
            {/* Sticky Modal Header */}
            <div className="px-5 py-4 sm:px-6 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
              <div className="min-w-0">
                <h3
                  id="medicine-modal-title"
                  className="text-lg font-bold text-slate-900 leading-tight"
                >
                  {editingMedicine ? 'Edit Medicine' : 'Add New Medicine'}
                </h3>
                {editingMedicine && (
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    Updating existing record: {editingMedicine.name} ({editingMedicine.brand})
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={closeForm}
                aria-label="Close medicine form"
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Scrollable Form Fields */}
            <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6 space-y-5">
              {formError && (
                <div
                  role="alert"
                  className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800 flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="med-name"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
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
                  <label
                    htmlFor="med-brand"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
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

                <div className="sm:col-span-2">
                  <label
                    htmlFor="med-salt"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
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

                {/* Category Dropdown + Custom Category Input + Quick-Select Buttons with Delete */}
                <div className="sm:col-span-2 space-y-2.5 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="med-category"
                        className="block text-xs font-medium text-slate-700 mb-1"
                      >
                        Category *
                      </label>
                      <select
                        id="med-category"
                        value={form.category}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            category: e.target.value,
                          }))
                        }
                        className="w-full h-10 px-3 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600 cursor-pointer"
                      >
                        <optgroup label="Default Categories">
                          {activeDefaultCategories.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </optgroup>
                        {customCategories.length > 0 && (
                          <optgroup label="Custom Categories">
                            {customCategories.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        <option value={CUSTOM_OPTION_VALUE}>Custom Category...</option>
                      </select>
                    </div>

                    {form.category === CUSTOM_OPTION_VALUE && (
                      <div>
                        <label
                          htmlFor="med-custom-category"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Custom Category Name *
                        </label>
                        <input
                          id="med-custom-category"
                          type="text"
                          required
                          autoFocus
                          list="existing-custom-categories"
                          maxLength={FIELD_LIMITS.category}
                          value={form.customCategory}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, customCategory: e.target.value }))
                          }
                          placeholder="e.g., Antibiotics, Cardiac, Ayurvedic..."
                          className="w-full h-10 px-3 text-sm text-slate-900 bg-white border border-teal-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                        />
                        {customCategories.length > 0 && (
                          <datalist id="existing-custom-categories">
                            {customCategories.map((cat) => (
                              <option key={cat} value={cat} />
                            ))}
                          </datalist>
                        )}
                      </div>
                    )}
                  </div>

                  <div
                    role="group"
                    aria-label="Quick select or remove medicine category"
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    {allAvailableCategories.map((c) => {
                      const selected = form.category === c;
                      const canDelete = c !== FALLBACK_OPTION;
                      return (
                        <div
                          key={c}
                          className={`inline-flex items-center rounded-lg border overflow-hidden transition-colors ${
                            selected
                              ? 'bg-teal-700 text-white border-teal-700'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setForm((f) => ({ ...f, category: c }))}
                            className="px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer"
                          >
                            {c}
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteUnit(null);
                                setConfirmDeleteCategory(c);
                              }}
                              aria-label={`Delete category ${c}`}
                              title={`Delete "${c}"`}
                              className={`pr-2 pl-1 py-1.5 transition-colors cursor-pointer ${
                                selected
                                  ? 'text-teal-100 hover:text-white'
                                  : 'text-slate-400 hover:text-rose-700'
                              }`}
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, category: CUSTOM_OPTION_VALUE }))}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        form.category === CUSTOM_OPTION_VALUE
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-dashed border-slate-300 hover:border-slate-400 hover:bg-slate-100'
                      }`}
                    >
                      + Custom Category
                    </button>

                    {hiddenCategoryDefaults.length > 0 && (
                      <button
                        type="button"
                        onClick={handleRestoreDefaultCategories}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-800 hover:underline whitespace-nowrap cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        Restore defaults
                      </button>
                    )}
                  </div>

                  {renderDeleteCategoryConfirmation()}
                </div>

                {/* Pack / Unit Dropdown + Custom Unit Input + Quick-Select Buttons with Delete */}
                <div className="sm:col-span-2 space-y-2.5 pt-2 border-t border-slate-100">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="med-pack"
                        className="block text-xs font-medium text-slate-700 mb-1"
                      >
                        Pack / Unit *
                      </label>
                      <select
                        id="med-pack"
                        value={form.packUnit}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            packUnit: e.target.value,
                          }))
                        }
                        className="w-full h-10 px-3 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600 cursor-pointer"
                      >
                        <optgroup label="Default Pack / Units">
                          {activeDefaultUnits.map((u) => (
                            <option key={u} value={u}>
                              {u}
                            </option>
                          ))}
                        </optgroup>
                        {customUnits.length > 0 && (
                          <optgroup label="Custom Units">
                            {customUnits.map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        <option value={CUSTOM_OPTION_VALUE}>Custom Unit...</option>
                      </select>
                    </div>

                    {form.packUnit === CUSTOM_OPTION_VALUE && (
                      <div>
                        <label
                          htmlFor="med-custom-pack"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Custom Unit Name *
                        </label>
                        <input
                          id="med-custom-pack"
                          type="text"
                          required
                          autoFocus
                          list="existing-custom-units"
                          maxLength={FIELD_LIMITS.packUnit}
                          value={form.customPackUnit}
                          onChange={(e) =>
                            setForm((f) => ({ ...f, customPackUnit: e.target.value }))
                          }
                          placeholder="e.g., 100 ml Bottle, 1x10 Box, 200 gm Jar"
                          className="w-full h-10 px-3 text-sm text-slate-900 bg-white border border-teal-500 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                        />
                        {customUnits.length > 0 && (
                          <datalist id="existing-custom-units">
                            {customUnits.map((unit) => (
                              <option key={unit} value={unit} />
                            ))}
                          </datalist>
                        )}
                      </div>
                    )}
                  </div>

                  <div
                    role="group"
                    aria-label="Quick select or remove pack unit"
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    {allAvailableUnits.map((u) => {
                      const selected = form.packUnit === u;
                      const canDelete = u !== FALLBACK_OPTION;
                      return (
                        <div
                          key={u}
                          className={`inline-flex items-center rounded-lg border overflow-hidden transition-colors ${
                            selected
                              ? 'bg-teal-700 text-white border-teal-700'
                              : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setForm((f) => ({ ...f, packUnit: u }))}
                            className="px-3 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer"
                          >
                            {u}
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeleteCategory(null);
                                setConfirmDeleteUnit(u);
                              }}
                              aria-label={`Delete unit ${u}`}
                              title={`Delete "${u}"`}
                              className={`pr-2 pl-1 py-1.5 transition-colors cursor-pointer ${
                                selected
                                  ? 'text-teal-100 hover:text-white'
                                  : 'text-slate-400 hover:text-rose-700'
                              }`}
                            >
                              <X className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, packUnit: CUSTOM_OPTION_VALUE }))}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        form.packUnit === CUSTOM_OPTION_VALUE
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-700 border-dashed border-slate-300 hover:border-slate-400 hover:bg-slate-100'
                      }`}
                    >
                      + Custom Unit
                    </button>

                    {hiddenUnitDefaults.length > 0 && (
                      <button
                        type="button"
                        onClick={handleRestoreDefaultUnits}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-800 hover:underline whitespace-nowrap cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" aria-hidden="true" />
                        Restore defaults
                      </button>
                    )}
                  </div>

                  {renderDeleteUnitConfirmation()}
                </div>

                <div>
                  <label
                    htmlFor="med-mrp"
                    className="block text-xs font-medium text-slate-700 mb-1"
                  >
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
                  <span className="block text-xs font-medium text-slate-700 mb-1">
                    Stock Status
                  </span>
                  <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, inStock: true }))}
                      className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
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
                      className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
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
            </div>

            {/* Sticky Modal Footer */}
            <div className="px-5 py-4 sm:px-6 border-t border-slate-200 bg-slate-50/70 flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                disabled={saving}
                onClick={closeForm}
                className="px-4 h-10 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 h-10 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors disabled:opacity-60 whitespace-nowrap cursor-pointer"
              >
                <Save className="w-4 h-4 shrink-0" aria-hidden="true" />
                {saving
                  ? 'Saving...'
                  : editingMedicine
                    ? 'Update Medicine'
                    : 'Add Medicine'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
