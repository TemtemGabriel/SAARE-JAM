import React, { useState } from 'react';
import {
  LayoutDashboard,
  Building2,
  Users,
  ReceiptText,
  Wrench,
  Settings,
  MoreHorizontal,
  Plus,
  X,
  LogOut,
} from 'lucide-react';
import type { NavSection } from '../../types';

interface AppShellProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  agencyName: string;
  city: string;
  userEmail?: string;
  onSignOut?: () => void;
  overdueCount: number;
  openMaintenanceCount: number;
  onQuickPayment: () => void;
  pageTitle: string;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Tableau de bord', shortLabel: 'Accueil', icon: LayoutDashboard },
  { id: 'properties', label: 'Immeubles & Biens', shortLabel: 'Biens', icon: Building2 },
  { id: 'tenants', label: 'Locataires & Baux', shortLabel: 'Locataires', icon: Users },
  { id: 'payments', label: 'Loyers & Quittances', shortLabel: 'Loyers', icon: ReceiptText },
  { id: 'maintenance', label: 'Maintenance & Dépenses', shortLabel: 'Charges', icon: Wrench },
  { id: 'settings', label: 'Diaspora & Rappels', shortLabel: 'Paramètres', icon: Settings },
];

export const BRAND_LOGO_SRC = '/assets/aistudio/9F547044-9A85-49A9-8F0D-BACA1CE40439_c2fa4cef.jpeg';

export const BrandMark: React.FC<{
  className?: string;
  variant?: 'emblem' | 'full';
}> = ({ className = 'w-9 h-9', variant = 'emblem' }) => {
  if (variant === 'full') {
    return (
      <span
        className={`relative block overflow-hidden select-none ${className}`}
        aria-label="Logo Saare Jam"
      >
        <img
          src={BRAND_LOGO_SRC}
          alt="Logo Saare Jam"
          className="absolute max-w-none w-[148%] h-[148%] left-1/2 top-1/2 -translate-x-1/2 -translate-y-[55.5%] brightness-[1.04] contrast-[1.06] mix-blend-multiply pointer-events-none"
          draggable={false}
        />
      </span>
    );
  }

  return (
    <span
      className={`relative block overflow-hidden rounded-xl bg-white ring-1 ring-slate-200/80 select-none ${className}`}
      aria-label="Logo Saare Jam"
    >
      <img
        src={BRAND_LOGO_SRC}
        alt="Logo Saare Jam"
        className="absolute max-w-none w-[180%] h-[180%] left-1/2 top-1/2 -translate-x-1/2 -translate-y-[49.5%] brightness-[1.04] contrast-[1.06] pointer-events-none"
        draggable={false}
      />
    </span>
  );
};

export const AppShell: React.FC<AppShellProps> = ({
  activeSection,
  onNavigate,
  agencyName,
  city,
  userEmail,
  onSignOut,
  overdueCount,
  openMaintenanceCount,
  onQuickPayment,
  pageTitle,
  headerAction,
  children,
}) => {
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);

  const mobilePrimary: NavSection[] = ['dashboard', 'properties', 'tenants', 'payments'];

  const handleMobileNav = (section: NavSection) => {
    setMoreSheetOpen(false);
    onNavigate(section);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-white border-r border-slate-200 z-30 no-print">
        <div className="px-5 py-4 flex flex-col items-center border-b border-slate-100 shrink-0 bg-white">
          <BrandMark variant="full" className="w-[116px] h-[116px] shrink-0" />
          <div className="text-[11px] font-medium text-slate-500 mt-1 truncate">{city} · FCFA</div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Navigation principale">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            const count =
              item.id === 'payments'
                ? overdueCount
                : item.id === 'maintenance'
                  ? openMaintenanceCount
                  : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    active ? 'text-teal-700' : 'text-slate-400'
                  }`}
                />
                <span className="truncate flex-1 text-left">{item.label}</span>
                {count > 0 && (
                  <span
                    className={`text-[11px] font-semibold tabular-nums px-1.5 py-0.5 rounded-md ${
                      item.id === 'payments'
                        ? 'bg-rose-50 text-rose-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-100 shrink-0 space-y-3">
          <button
            type="button"
            onClick={onQuickPayment}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4 shrink-0" />
            Encaisser un loyer
          </button>
          <div className="px-1 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-800 truncate">
                {agencyName}
              </div>
              {userEmail && (
                <div className="text-[11px] text-slate-500 mt-0.5 truncate" title={userEmail}>
                  {userEmail}
                </div>
              )}
            </div>
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                title="Se déconnecter"
                aria-label="Se déconnecter"
                className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Top bar (compact on mobile to respect sticky cap) */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200 h-14 lg:h-16 px-4 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark variant="emblem" className="w-9 h-9 lg:hidden shrink-0" />
            <h1 className="text-base lg:text-lg font-semibold text-slate-900 tracking-tight truncate">
              {pageTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {headerAction ?? (
              <button
                type="button"
                onClick={onQuickPayment}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0F766E] hover:bg-[#115E59] text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[38px]"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Enregistrer un paiement</span>
                <span className="sm:hidden">Encaisser</span>
              </button>
            )}
          </div>
        </header>

        {/* Scrollable page body */}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 lg:px-8 py-5 lg:py-7 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe no-print"
        aria-label="Navigation mobile"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {mobilePrimary.map((id) => {
            const item = NAV_ITEMS.find((n) => n.id === id)!;
            const Icon = item.icon;
            const active = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleMobileNav(id)}
                className={`relative flex flex-col items-center justify-center h-full min-h-[44px] transition-colors cursor-pointer ${
                  active ? 'text-[#0F766E]' : 'text-slate-500'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] font-medium mt-1 whitespace-nowrap">
                  {item.shortLabel}
                </span>
                {id === 'payments' && overdueCount > 0 && (
                  <span className="absolute top-1.5 right-3 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                    {overdueCount}
                  </span>
                )}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreSheetOpen(true)}
            className={`flex flex-col items-center justify-center h-full min-h-[44px] transition-colors cursor-pointer ${
              activeSection === 'maintenance' || activeSection === 'settings'
                ? 'text-[#0F766E]'
                : 'text-slate-500'
            }`}
          >
            <MoreHorizontal className="w-5 h-5" />
            <span className="text-[10px] font-medium mt-1 whitespace-nowrap">Plus</span>
          </button>
        </div>
      </nav>

      {/* Mobile "Plus" Bottom Sheet */}
      {moreSheetOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end animate-fade-in no-print"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-[2px]"
            onClick={() => setMoreSheetOpen(false)}
          />
          <div className="relative w-full bg-white rounded-t-3xl border-t border-slate-200 p-5 pb-safe animate-slide-up">
            <div className="w-10 h-1 bg-slate-300 rounded-full mx-auto mb-4" />
            <div className="flex items-center justify-between mb-3">
              <span className="text-base font-semibold text-slate-900">
                Autres modules
              </span>
              <button
                type="button"
                onClick={() => setMoreSheetOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-500"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-2 pb-3">
              <button
                type="button"
                onClick={() => handleMobileNav('maintenance')}
                className="w-full flex items-center gap-3 p-3.5 rounded-2xl border border-slate-200 hover:bg-slate-50 text-left"
              >
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                  <Wrench className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-slate-900">
                    Maintenance & Dépenses
                  </div>
                  <div className="text-xs text-slate-500">
                    Tickets pannes, Eneo/Camwater commun, gardiennage
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => handleMobileNav('settings')}
                className="w-full flex items-center gap-3 p-3.5 rounded-2xl border border-slate-200 hover:bg-slate-50 text-left"
              >
                <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                  <Settings className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold text-slate-900">
                    Diaspora & Rappels
                  </div>
                  <div className="text-xs text-slate-500">
                    Rapport financier mensuel, modèles WhatsApp, profil
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
