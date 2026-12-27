import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { AppShell, BrandMark } from './components/layout/AppShell';
import { DashboardView } from './components/views/DashboardView';
import { PropertiesView } from './components/views/PropertiesView';
import { TenantsView } from './components/views/TenantsView';
import { PaymentsView } from './components/views/PaymentsView';
import { MaintenanceExpensesView } from './components/views/MaintenanceExpensesView';
import { SettingsDiasporaView } from './components/views/SettingsDiasporaView';
import { RecordPaymentModal } from './components/RecordPaymentModal';
import { ReceiptModal } from './components/ReceiptModal';
import { ToastContainer, type ToastMessage } from './components/ui/Toast';
import { AuthScreen, type SignupProfileDraft } from './components/auth/AuthScreen';
import { LandingPage } from './components/landing/LandingPage';
import { OfflineIndicator } from './components/PWAInstallButton';
import type { SubscriptionPlan } from './lib/billing';
import { auth, logOut } from './lib/firebase';
import { useStore } from './store/useStore';
import type { NavSection, Payment } from './types';
import { CURRENT_PERIOD, generateId } from './utils/format';
import { formatE164Phone } from './utils/phoneAuth';

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Tableau de bord',
  properties: 'Immeubles & Biens',
  tenants: 'Locataires & Contrats',
  payments: 'Loyers & Quittances',
  maintenance: 'Maintenance & Dépenses',
  settings: 'Diaspora & Rappels',
};

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [publicView, setPublicView] = useState<'landing' | 'auth'>('landing');
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('login');
  const [selectedPlanLabel, setSelectedPlanLabel] = useState<string | null>(null);
  const signupDraftRef = useRef<SignupProfileDraft | null>(null);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [paymentModal, setPaymentModal] = useState<{
    open: boolean;
    tenantId?: string;
    period?: string;
  }>({ open: false });
  const [receiptPayment, setReceiptPayment] = useState<Payment | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const notifyError = useCallback((message: string) => notify(message, 'error'), [notify]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (current) => {
      setUser(current);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  const {
    state,
    loading,
    saveBuilding,
    deleteBuilding,
    saveUnit,
    deleteUnit,
    saveTenant,
    deleteTenant,
    addCommunication,
    recordPayment,
    deletePayment,
    saveMaintenance,
    deleteMaintenance,
    saveExpense,
    deleteExpense,
    updateSettings,
    resetAllData,
    importState,
    getMonthlyObligations,
  } = useStore(user?.uid ?? null, signupDraftRef, notifyError);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const openQuickPayment = useCallback((tenantId?: string, period?: string) => {
    setPaymentModal({ open: true, tenantId, period: period ?? CURRENT_PERIOD });
  }, []);

  const handleSavePayment = useCallback(
    async (data: Parameters<typeof recordPayment>[0]) => {
      const created = await recordPayment(data);
      setPaymentModal({ open: false });
      if (created) {
        notify(`Paiement enregistré · Quittance ${created.receiptNumber}`);
        setReceiptPayment(created);
      }
    },
    [recordPayment, notify]
  );

  const handleSignOut = useCallback(async () => {
    await logOut();
    setActiveSection('dashboard');
    setPaymentModal({ open: false });
    setReceiptPayment(null);
  }, []);

  const overdueCount = useMemo(() => {
    return getMonthlyObligations(CURRENT_PERIOD).filter(
      (o) => o.status === 'En retard' || o.status === 'Partiel'
    ).length;
  }, [getMonthlyObligations]);

  const openMaintenanceCount = useMemo(() => {
    return state.maintenance.filter((m) => m.status !== 'Résolu').length;
  }, [state.maintenance]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center gap-4">
        <BrandMark variant="full" className="w-28 h-28" />
        <Loader2 className="w-5 h-5 animate-spin text-[#0F766E]" />
      </div>
    );
  }

  if (!user) {
    return (
      <>
        {publicView === 'landing' ? (
          <LandingPage
            onOpenAuth={(mode, plan?: SubscriptionPlan) => {
              setAuthInitialMode(mode);
              setSelectedPlanLabel(plan ? plan.name : null);
              setPublicView('auth');
              window.scrollTo({ top: 0 });
            }}
          />
        ) : (
          <AuthScreen
            initialMode={authInitialMode}
            selectedPlanLabel={selectedPlanLabel}
            onBackToLanding={() => {
              setPublicView('landing');
              window.scrollTo({ top: 0 });
            }}
            onSignupProfileReady={(draft) => {
              signupDraftRef.current = draft;
            }}
          />
        )}
        <OfflineIndicator />
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  return (
    <>
      <AppShell
        activeSection={activeSection}
        onNavigate={setActiveSection}
        agencyName={state.settings.agencyName}
        city={state.settings.city}
        userEmail={
          user.email ?? (user.phoneNumber ? formatE164Phone(user.phoneNumber) : undefined)
        }
        onSignOut={handleSignOut}
        overdueCount={overdueCount}
        openMaintenanceCount={openMaintenanceCount}
        onQuickPayment={() => openQuickPayment()}
        pageTitle={SECTION_TITLES[activeSection]}
      >
        {loading && state.buildings.length === 0 && state.tenants.length === 0 ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-[#0F766E]" />
            <p className="text-sm font-medium">Chargement de votre espace…</p>
          </div>
        ) : (
          <>
            {activeSection === 'dashboard' && (
              <DashboardView
                state={state}
                getMonthlyObligations={getMonthlyObligations}
                onRecordPaymentFor={openQuickPayment}
                onNavigate={setActiveSection}
                onNotify={notify}
              />
            )}

            {activeSection === 'properties' && (
              <PropertiesView
                buildings={state.buildings}
                units={state.units}
                tenants={state.tenants}
                onSaveBuilding={saveBuilding}
                onDeleteBuilding={deleteBuilding}
                onSaveUnit={saveUnit}
                onDeleteUnit={deleteUnit}
                onNotify={notify}
              />
            )}

            {activeSection === 'tenants' && (
              <TenantsView
                buildings={state.buildings}
                units={state.units}
                tenants={state.tenants}
                payments={state.payments}
                communications={state.communications}
                settings={state.settings}
                onSaveTenant={saveTenant}
                onDeleteTenant={deleteTenant}
                onAddCommunication={addCommunication}
                onRecordPaymentFor={openQuickPayment}
                onOpenReceipt={setReceiptPayment}
                onNotify={notify}
              />
            )}

            {activeSection === 'payments' && (
              <PaymentsView
                state={state}
                getMonthlyObligations={getMonthlyObligations}
                onRecordPaymentFor={openQuickPayment}
                onOpenReceipt={setReceiptPayment}
                onDeletePayment={deletePayment}
                onNotify={notify}
              />
            )}

            {activeSection === 'maintenance' && (
              <MaintenanceExpensesView
                state={state}
                onSaveMaintenance={saveMaintenance}
                onDeleteMaintenance={deleteMaintenance}
                onSaveExpense={saveExpense}
                onDeleteExpense={deleteExpense}
                onNotify={notify}
              />
            )}

            {activeSection === 'settings' && (
              <SettingsDiasporaView
                state={state}
                userEmail={
                  user.email ?? (user.phoneNumber ? formatE164Phone(user.phoneNumber) : undefined)
                }
                onSignOut={handleSignOut}
                getMonthlyObligations={getMonthlyObligations}
                onUpdateSettings={updateSettings}
                onResetAllData={resetAllData}
                onImportState={importState}
                onNotify={notify}
              />
            )}
          </>
        )}
      </AppShell>

      <RecordPaymentModal
        open={paymentModal.open}
        onClose={() => setPaymentModal({ open: false })}
        tenants={state.tenants}
        units={state.units}
        buildings={state.buildings}
        payments={state.payments}
        initialTenantId={paymentModal.tenantId}
        initialPeriod={paymentModal.period}
        onSave={handleSavePayment}
      />

      <ReceiptModal
        open={Boolean(receiptPayment)}
        onClose={() => setReceiptPayment(null)}
        payment={receiptPayment}
        allPayments={state.payments}
        tenants={state.tenants}
        units={state.units}
        buildings={state.buildings}
        settings={state.settings}
        onNotify={notify}
      />

      <OfflineIndicator />
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
