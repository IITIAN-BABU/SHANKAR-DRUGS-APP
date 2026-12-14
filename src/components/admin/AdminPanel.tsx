import { signOut, type User } from 'firebase/auth';
import { Image, LogOut, Pill, Settings } from 'lucide-react';
import { useState } from 'react';
import type { AdminTab, Banner, Medicine, StoreSettings } from '../../types';
import { MAX_BANNERS } from '../../lib/constants';
import { auth } from '../../lib/firebase';
import { AdminAuthGate } from './AdminAuthGate';
import { BannersManager } from './BannersManager';
import { MedicinesManager } from './MedicinesManager';
import { StoreSettingsManager } from './StoreSettingsManager';

interface AdminPanelProps {
  user: User | null;
  authReady: boolean;
  settings: StoreSettings;
  medicines: Medicine[];
  banners: Banner[];
  loadingMedicines: boolean;
  loadingBanners: boolean;
}

export function AdminPanel({
  user,
  authReady,
  settings,
  medicines,
  banners,
  loadingMedicines,
  loadingBanners,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('medicines');
  const [signingOut, setSigningOut] = useState(false);

  const hasValidAdminSession = Boolean(
    user && auth.currentUser && !auth.currentUser.isAnonymous,
  );

  if (!authReady || !hasValidAdminSession || !user) {
    return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <AdminAuthGate authReady={authReady} businessName={settings.businessName} />
      </main>
    );
  }

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut(auth);
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Admin Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200/80">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Owner Admin Panel
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            <span>{settings.businessName}</span>
            <span className="mx-2 text-slate-300" aria-hidden="true">
              ·
            </span>
            <span>Signed in as {user.email}</span>
          </p>
        </div>

        <button
          type="button"
          disabled={signingOut}
          onClick={() => void handleSignOut()}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors self-start sm:self-auto whitespace-nowrap disabled:opacity-60 cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
          {signingOut ? 'Signing Out...' : 'Sign Out'}
        </button>
      </div>

      {/* Section Tabs */}
      <div
        role="tablist"
        aria-label="Admin sections"
        className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl overflow-x-auto max-w-fit"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'medicines'}
          onClick={() => setActiveTab('medicines')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'medicines'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Pill className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Medicines</span>
          <span className="font-mono text-xs text-slate-400">({medicines.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'banners'}
          onClick={() => setActiveTab('banners')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'banners'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Image className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Banners</span>
          <span className="font-mono text-xs text-slate-400">
            ({banners.length}/{MAX_BANNERS})
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'settings'}
          onClick={() => setActiveTab('settings')}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'settings'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Store & Owner Settings</span>
        </button>
      </div>

      {/* Active Tab View */}
      <div>
        {activeTab === 'medicines' && (
          <MedicinesManager medicines={medicines} loading={loadingMedicines} />
        )}
        {activeTab === 'banners' && (
          <BannersManager banners={banners} loading={loadingBanners} settings={settings} />
        )}
        {activeTab === 'settings' && <StoreSettingsManager settings={settings} />}
      </div>
    </main>
  );
}
