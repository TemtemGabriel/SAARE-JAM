import React, { useState, useEffect, useMemo } from 'react';
import { Modal } from './ui/Modal';
import type { Building, Payment, PaymentMethod, Tenant, Unit } from '../types';
import {
  CURRENT_DATE,
  CURRENT_PERIOD,
  formatFCFA,
  formatPeriodLabel,
  getRecentPeriods,
} from '../utils/format';

interface RecordPaymentModalProps {
  open: boolean;
  onClose: () => void;
  tenants: Tenant[];
  units: Unit[];
  buildings: Building[];
  payments: Payment[];
  initialTenantId?: string;
  initialPeriod?: string;
  onSave: (data: {
    tenantId: string;
    period: string;
    amountPaid: number;
    paymentDate: string;
    method: PaymentMethod;
    reference: string;
    notes?: string;
  }) => void;
}

const METHODS: PaymentMethod[] = [
  'MTN MoMo',
  'Orange Money',
  'Espèces',
  'Virement bancaire',
];

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({
  open,
  onClose,
  tenants,
  units,
  buildings,
  payments,
  initialTenantId,
  initialPeriod,
  onSave,
}) => {
  const activeTenants = useMemo(() => tenants.filter((t) => t.active), [tenants]);
  const periodOptions = useMemo(() => getRecentPeriods(12, CURRENT_PERIOD).reverse(), []);

  const [tenantId, setTenantId] = useState('');
  const [period, setPeriod] = useState(CURRENT_PERIOD);
  const [amountPaid, setAmountPaid] = useState('');
  const [paymentDate, setPaymentDate] = useState(CURRENT_DATE);
  const [method, setMethod] = useState<PaymentMethod>('MTN MoMo');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    const chosenTenant = initialTenantId || activeTenants[0]?.id || '';
    const chosenPeriod = initialPeriod || CURRENT_PERIOD;
    setTenantId(chosenTenant);
    setPeriod(chosenPeriod);
    setPaymentDate(CURRENT_DATE);
    setMethod('MTN MoMo');
    setReference('');
    setNotes('');
    setError('');

    const tenant = activeTenants.find((t) => t.id === chosenTenant);
    const unit = tenant ? units.find((u) => u.id === tenant.unitId) : undefined;
    if (unit) {
      const alreadyPaid = payments
        .filter((p) => p.tenantId === chosenTenant && p.period === chosenPeriod)
        .reduce((sum, p) => sum + p.amountPaid, 0);
      const remaining = Math.max(0, unit.monthlyRent - alreadyPaid);
      setAmountPaid(String(remaining > 0 ? remaining : unit.monthlyRent));
    } else {
      setAmountPaid('');
    }
  }, [open, initialTenantId, initialPeriod, activeTenants, units, payments]);

  const selectedContext = useMemo(() => {
    const tenant = activeTenants.find((t) => t.id === tenantId);
    const unit = tenant ? units.find((u) => u.id === tenant.unitId) : undefined;
    const building = unit ? buildings.find((b) => b.id === unit.buildingId) : undefined;
    const alreadyPaid = tenant
      ? payments
          .filter((p) => p.tenantId === tenant.id && p.period === period)
          .reduce((sum, p) => sum + p.amountPaid, 0)
      : 0;
    const expected = unit?.monthlyRent ?? 0;
    const remaining = Math.max(0, expected - alreadyPaid);
    return { tenant, unit, building, alreadyPaid, expected, remaining };
  }, [tenantId, period, activeTenants, units, buildings, payments]);

  const handleTenantOrPeriodChange = (nextTenantId: string, nextPeriod: string) => {
    setTenantId(nextTenantId);
    setPeriod(nextPeriod);
    const tenant = activeTenants.find((t) => t.id === nextTenantId);
    const unit = tenant ? units.find((u) => u.id === tenant.unitId) : undefined;
    if (unit) {
      const alreadyPaid = payments
        .filter((p) => p.tenantId === nextTenantId && p.period === nextPeriod)
        .reduce((sum, p) => sum + p.amountPaid, 0);
      const remaining = Math.max(0, unit.monthlyRent - alreadyPaid);
      setAmountPaid(String(remaining > 0 ? remaining : unit.monthlyRent));
    }
  };

  const parsedAmount = Number(amountPaid);
  const willBePartial =
    selectedContext.expected > 0 &&
    parsedAmount > 0 &&
    selectedContext.alreadyPaid + parsedAmount < selectedContext.expected;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tenantId) {
      setError('Veuillez sélectionner un locataire.');
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Veuillez saisir un montant valide supérieur à 0 FCFA.');
      return;
    }
    setError('');
    onSave({
      tenantId,
      period,
      amountPaid: Math.round(parsedAmount),
      paymentDate,
      method,
      reference,
      notes: notes.trim() || undefined,
    });
  };

  const refPlaceholder =
    method === 'MTN MoMo'
      ? 'Ex. MP261226.1045.A812'
      : method === 'Orange Money'
        ? 'Ex. OM261226.1422.C309'
        : method === 'Virement bancaire'
          ? 'Ex. AFR-2026-90412'
          : 'Ex. CAISSE-DLA-048';

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Enregistrer un encaissement"
      subtitle="La quittance numérique sera générée automatiquement"
      size="md"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-sm font-medium cursor-pointer"
          >
            Annuler
          </button>
          <button
            type="submit"
            form="record-payment-form"
            disabled={activeTenants.length === 0}
            className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold cursor-pointer"
          >
            Valider & générer la quittance
          </button>
        </>
      }
    >
      {activeTenants.length === 0 ? (
        <div className="py-8 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-900">
            Aucun locataire actif pour le moment
          </p>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Commencez par créer un immeuble, un logement et un locataire actif avant d’enregistrer un encaissement.
          </p>
        </div>
      ) : (
      <form id="record-payment-form" onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Locataire
          </label>
          <select
            value={tenantId}
            onChange={(e) => handleTenantOrPeriodChange(e.target.value, period)}
            className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
          >
            {activeTenants.map((t) => {
              const unit = units.find((u) => u.id === t.unitId);
              const building = unit
                ? buildings.find((b) => b.id === unit.buildingId)
                : undefined;
              return (
                <option key={t.id} value={t.id}>
                  {t.fullName} — {unit ? `${unit.doorNumber} (${building?.name ?? ''})` : 'Sans logement'}
                </option>
              );
            })}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Période couverte
            </label>
            <select
              value={period}
              onChange={(e) => handleTenantOrPeriodChange(tenantId, e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
            >
              {periodOptions.map((p) => (
                <option key={p} value={p}>
                  {formatPeriodLabel(p)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Date du paiement
            </label>
            <input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
              required
            />
          </div>
        </div>

        {/* Summary banner for selected tenant */}
        {selectedContext.unit && (
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <span className="text-slate-500">Loyer mensuel : </span>
              <span className="font-semibold font-mono tabular-nums text-slate-900">
                {formatFCFA(selectedContext.expected)}
              </span>
            </div>
            {selectedContext.alreadyPaid > 0 && (
              <div>
                <span className="text-slate-500">Déjà reçu : </span>
                <span className="font-semibold font-mono tabular-nums text-emerald-700">
                  {formatFCFA(selectedContext.alreadyPaid)}
                </span>
              </div>
            )}
            <div>
              <span className="text-slate-500">Reste dû : </span>
              <span
                className={`font-semibold font-mono tabular-nums ${
                  selectedContext.remaining > 0 ? 'text-rose-700' : 'text-emerald-700'
                }`}
              >
                {formatFCFA(selectedContext.remaining)}
              </span>
            </div>
          </div>
        )}

        <div>
          <label htmlFor="payment-amount-paid" className="block text-xs font-semibold text-slate-700 mb-1.5">
            Montant payé (FCFA)
          </label>
          <input
            id="payment-amount-paid"
            type="number"
            min="1"
            step="1"
            inputMode="numeric"
            value={amountPaid}
            onChange={(e) => setAmountPaid(e.target.value)}
            placeholder="Ex. 150000"
            className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
            required
          />
          {willBePartial && (
            <p className="text-xs text-amber-700 mt-1.5">
              Paiement partiel : la quittance portera la mention « Paiement partiel » avec un solde restant de{' '}
              <span className="font-semibold tabular-nums">
                {formatFCFA(
                  selectedContext.expected -
                    (selectedContext.alreadyPaid + parsedAmount)
                )}
              </span>
              .
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Mode de paiement
          </label>
          <div className="grid grid-cols-2 gap-2">
            {METHODS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMethod(m)}
                className={`h-10 px-3 rounded-xl border text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                  method === m
                    ? 'border-[#0F766E] bg-teal-50 text-teal-900'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Référence de transaction
          </label>
          <input
            type="text"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder={refPlaceholder}
            className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Note (optionnel)
          </label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Ex. Reçu en main propre / solde attendu le 30"
            className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
          />
        </div>
      </form>
      )}
    </Modal>
  );
};
