import { useState, useEffect, useCallback } from 'react';
import type {
  AppSettings,
  AppState,
  Building,
  CommunicationLog,
  Expense,
  MaintenanceTicket,
  MonthlyTenantObligation,
  Payment,
  Tenant,
  Unit,
} from '../types';
import { INITIAL_STATE } from '../data/seedData';
import { authFetch } from '../lib/firebase';
import type { SignupProfileDraft } from '../components/auth/AuthScreen';

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await authFetch(url, init);
  if (!res.ok) {
    let message = 'Une erreur réseau est survenue.';
    try {
      const body = (await res.json()) as { error?: string };
      if (body?.error) message = body.error;
    } catch {
      // keep fallback message
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export function useStore(
  userId: string | null,
  signupDraftRef?: React.MutableRefObject<SignupProfileDraft | null>,
  onError?: (message: string) => void
) {
  const [state, setState] = useState<AppState>(INITIAL_STATE);
  const [loading, setLoading] = useState(false);

  const reportError = useCallback(
    (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Erreur de synchronisation serveur.';
      if (onError) onError(msg);
      else console.error(msg);
    },
    [onError]
  );

  const loadBootstrap = useCallback(async () => {
    if (!userId) {
      setState(INITIAL_STATE);
      return;
    }
    setLoading(true);
    try {
      const draft = signupDraftRef?.current;
      if (draft) {
        signupDraftRef.current = null;
        await apiJson<{ settings: AppSettings }>('/api/profile', {
          method: 'PUT',
          body: JSON.stringify({
            managerName: draft.fullName,
            agencyName: draft.agencyName,
            phone: draft.phone,
          }),
        });
      }
      const { state: remoteState } = await apiJson<{ state: AppState }>('/api/bootstrap');
      setState(remoteState);
    } catch (err) {
      reportError(err);
    } finally {
      setLoading(false);
    }
  }, [userId, signupDraftRef, reportError]);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  // --- Buildings ---
  const saveBuilding = useCallback(
    (input: Omit<Building, 'id'> & { id?: string }) => {
      void (async () => {
        try {
          if (input.id) {
            const { property } = await apiJson<{ property: Building }>(
              `/api/properties/${encodeURIComponent(input.id)}`,
              { method: 'PUT', body: JSON.stringify(input) }
            );
            setState((prev) => ({
              ...prev,
              buildings: prev.buildings.map((b) => (b.id === property.id ? property : b)),
            }));
          } else {
            const { property } = await apiJson<{ property: Building }>('/api/properties', {
              method: 'POST',
              body: JSON.stringify(input),
            });
            setState((prev) => ({ ...prev, buildings: [property, ...prev.buildings] }));
          }
        } catch (err) {
          reportError(err);
        }
      })();
    },
    [reportError]
  );

  const deleteBuilding = useCallback(
    (buildingId: string) => {
      void (async () => {
        try {
          await apiJson(`/api/properties/${encodeURIComponent(buildingId)}`, {
            method: 'DELETE',
          });
          await loadBootstrap();
        } catch (err) {
          reportError(err);
        }
      })();
    },
    [loadBootstrap, reportError]
  );

  // --- Units ---
  const saveUnit = useCallback(
    (input: Omit<Unit, 'id'> & { id?: string }) => {
      void (async () => {
        try {
          if (input.id) {
            const { unit } = await apiJson<{ unit: Unit }>(
              `/api/units/${encodeURIComponent(input.id)}`,
              { method: 'PUT', body: JSON.stringify(input) }
            );
            setState((prev) => ({
              ...prev,
              units: prev.units.map((u) => (u.id === unit.id ? unit : u)),
            }));
          } else {
            const { unit } = await apiJson<{ unit: Unit }>('/api/units', {
              method: 'POST',
              body: JSON.stringify(input),
            });
            setState((prev) => ({ ...prev, units: [...prev.units, unit] }));
          }
        } catch (err) {
          reportError(err);
        }
      })();
    },
    [reportError]
  );

  const deleteUnit = useCallback(
    (unitId: string) => {
      void (async () => {
        try {
          await apiJson(`/api/units/${encodeURIComponent(unitId)}`, { method: 'DELETE' });
          await loadBootstrap();
        } catch (err) {
          reportError(err);
        }
      })();
    },
    [loadBootstrap, reportError]
  );

  // --- Tenants ---
  const saveTenant = useCallback(
    (input: Omit<Tenant, 'id'> & { id?: string }) => {
      void (async () => {
        try {
          if (input.id) {
            await apiJson(`/api/tenants/${encodeURIComponent(input.id)}`, {
              method: 'PUT',
              body: JSON.stringify(input),
            });
          } else {
            await apiJson('/api/tenants', {
              method: 'POST',
              body: JSON.stringify(input),
            });
          }
          await loadBootstrap();
        } catch (err) {
          reportError(err);
        }
      })();
    },
    [loadBootstrap, reportError]
  );

  const deleteTenant = useCallback(
    (tenantId: string) => {
      void (async () => {
        try {
          await apiJson(`/api/tenants/${encodeURIComponent(tenantId)}`, {
            method: 'DELETE',
          });
          await loadBootstrap();
        } catch (err) {
          reportError(err);
        }
      })();
    },
    [loadBootstrap, reportError]
  );

  // --- Communications ---
  const addCommunication = useCallback(
    (input: Omit<CommunicationLog, 'id'>) => {
      void (async () => {
        try {
          const { communication } = await apiJson<{ communication: CommunicationLog }>(
            '/api/communications',
            { method: 'POST', body: JSON.stringify(input) }
          );
          setState((prev) => ({
            ...prev,
            communications: [communication, ...prev.communications],
          }));
        } catch (err) {
          reportError(err);
        }
      })();
    },
    [reportError]
  );

  // --- Payments ---
  const recordPayment = useCallback(
    async (input: {
      tenantId: string;
      period: string;
      amountPaid: number;
      paymentDate: string;
      method: Payment['method'];
      reference: string;
      notes?: string;
    }): Promise<Payment | null> => {
      try {
        const { payment } = await apiJson<{ payment: Payment }>('/api/payments', {
          method: 'POST',
          body: JSON.stringify(input),
        });
        setState((prev) => ({
          ...prev,
          payments: [payment, ...prev.payments],
        }));
        return payment;
      } catch (err) {
        reportError(err);
        return null;
      }
    },
    [reportError]
  );

  const deletePayment = useCallback(
    (paymentId: string) => {
      void (async () => {
        try {
          await apiJson(`/api/payments/${encodeURIComponent(paymentId)}`, {
            method: 'DELETE',
          });
          setState((prev) => ({
            ...prev,
            payments: prev.payments.filter((p) => p.id !== paymentId),
          }));
        } catch (err) {
          reportError(err);
        }
      })();
    },
    [reportError]
  );

  // --- Maintenance ---
  const saveMaintenance = useCallback(
    (input: Omit<MaintenanceTicket, 'id'> & { id?: string }) => {
      void (async () => {
        try {
          if (input.id) {
            const { ticket } = await apiJson<{ ticket: MaintenanceTicket }>(
              `/api/maintenance/${encodeURIComponent(input.id)}`,
              { method: 'PUT', body: JSON.stringify(input) }
            );
            setState((prev) => ({
              ...prev,
              maintenance: prev.maintenance.map((m) => (m.id === ticket.id ? ticket : m)),
            }));
          } else {
            const { ticket } = await apiJson<{ ticket: MaintenanceTicket }>('/api/maintenance', {
              method: 'POST',
              body: JSON.stringify(input),
            });
            setState((prev) => ({ ...prev, maintenance: [ticket, ...prev.maintenance] }));
          }
        } catch (err) {
          reportError(err);
        }
      })();
    },
    [reportError]
  );

  const deleteMaintenance = useCallback(
    (ticketId: string) => {
      void (async () => {
        try {
          await apiJson(`/api/maintenance/${encodeURIComponent(ticketId)}`, {
            method: 'DELETE',
          });
          setState((prev) => ({
            ...prev,
            maintenance: prev.maintenance.filter((m) => m.id !== ticketId),
          }));
        } catch (err) {
          reportError(err);
        }
      })();
    },
    [reportError]
  );

  // --- Expenses ---
  const saveExpense = useCallback(
    (input: Omit<Expense, 'id'> & { id?: string }) => {
      void (async () => {
        try {
          if (input.id) {
            const { expense } = await apiJson<{ expense: Expense }>(
              `/api/expenses/${encodeURIComponent(input.id)}`,
              { method: 'PUT', body: JSON.stringify(input) }
            );
            setState((prev) => ({
              ...prev,
              expenses: prev.expenses.map((e) => (e.id === expense.id ? expense : e)),
            }));
          } else {
            const { expense } = await apiJson<{ expense: Expense }>('/api/expenses', {
              method: 'POST',
              body: JSON.stringify(input),
            });
            setState((prev) => ({ ...prev, expenses: [expense, ...prev.expenses] }));
          }
        } catch (err) {
          reportError(err);
        }
      })();
    },
    [reportError]
  );

  const deleteExpense = useCallback(
    (expenseId: string) => {
      void (async () => {
        try {
          await apiJson(`/api/expenses/${encodeURIComponent(expenseId)}`, {
            method: 'DELETE',
          });
          setState((prev) => ({
            ...prev,
            expenses: prev.expenses.filter((e) => e.id !== expenseId),
          }));
        } catch (err) {
          reportError(err);
        }
      })();
    },
    [reportError]
  );

  // --- Settings & Backup ---
  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      void (async () => {
        try {
          const { settings } = await apiJson<{ settings: AppSettings }>('/api/profile', {
            method: 'PUT',
            body: JSON.stringify(patch),
          });
          setState((prev) => ({ ...prev, settings }));
        } catch (err) {
          reportError(err);
        }
      })();
    },
    [reportError]
  );

  const resetAllData = useCallback(() => {
    void (async () => {
      try {
        const { state: remoteState } = await apiJson<{ state: AppState }>('/api/reset', {
          method: 'DELETE',
        });
        setState(remoteState);
      } catch (err) {
        reportError(err);
      }
    })();
  }, [reportError]);

  const importState = useCallback(
    (next: AppState): boolean => {
      if (!next.buildings || !next.units || !next.tenants || !next.settings) {
        return false;
      }
      void (async () => {
        try {
          const { state: remoteState } = await apiJson<{ state: AppState }>('/api/import', {
            method: 'POST',
            body: JSON.stringify(next),
          });
          setState(remoteState);
        } catch (err) {
          reportError(err);
        }
      })();
      return true;
    },
    [reportError]
  );

  // --- Derived helpers ---
  const getMonthlyObligations = useCallback(
    (period: string, buildingId?: string): MonthlyTenantObligation[] => {
      return state.tenants
        .filter((t) => t.active)
        .map((tenant) => {
          const unit = state.units.find((u) => u.id === tenant.unitId);
          if (!unit) return null;
          if (buildingId && buildingId !== 'all' && unit.buildingId !== buildingId) {
            return null;
          }
          const building = state.buildings.find((b) => b.id === unit.buildingId);
          if (!building) return null;

          const tenantPayments = state.payments.filter(
            (p) => p.tenantId === tenant.id && p.period === period
          );
          const paidAmount = tenantPayments.reduce((sum, p) => sum + p.amountPaid, 0);
          const expectedAmount = unit.monthlyRent;
          const remainingAmount = Math.max(0, expectedAmount - paidAmount);
          const status: MonthlyTenantObligation['status'] =
            paidAmount >= expectedAmount
              ? 'Payé'
              : paidAmount > 0
                ? 'Partiel'
                : 'En retard';

          return {
            tenant,
            unit,
            building,
            expectedAmount,
            paidAmount,
            remainingAmount,
            status,
            payments: tenantPayments,
          };
        })
        .filter((x): x is MonthlyTenantObligation => x !== null);
    },
    [state.tenants, state.units, state.buildings, state.payments]
  );

  return {
    state,
    loading,
    reload: loadBootstrap,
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
  };
}
