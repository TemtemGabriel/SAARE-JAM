import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Search,
  ReceiptText,
  MessageCircle,
  Trash2,
  Plus,
} from 'lucide-react';
import { StatusBadge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import type {
  AppState,
  MonthlyTenantObligation,
  Payment,
} from '../../types';
import {
  CURRENT_PERIOD,
  buildWhatsAppUrl,
  formatDateFR,
  formatFCFA,
  formatPeriodLabel,
  interpolateTemplate,
  shiftPeriod,
} from '../../utils/format';

interface PaymentsViewProps {
  state: AppState;
  getMonthlyObligations: (period: string, buildingId?: string) => MonthlyTenantObligation[];
  onRecordPaymentFor: (tenantId?: string, period?: string) => void;
  onOpenReceipt: (payment: Payment) => void;
  onDeletePayment: (paymentId: string) => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export const PaymentsView: React.FC<PaymentsViewProps> = ({
  state,
  getMonthlyObligations,
  onRecordPaymentFor,
  onOpenReceipt,
  onDeletePayment,
  onNotify,
}) => {
  const [tab, setTab] = useState<'roll' | 'history'>('roll');
  const [period, setPeriod] = useState(CURRENT_PERIOD);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'all' | 'Payé' | 'Partiel' | 'En retard'
  >('all');
  const [methodFilter, setMethodFilter] = useState('all');
  const [confirmDelete, setConfirmDelete] = useState<Payment | null>(null);

  const obligations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return getMonthlyObligations(period).filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.tenant.fullName.toLowerCase().includes(q) ||
        o.building.name.toLowerCase().includes(q) ||
        o.unit.doorNumber.toLowerCase().includes(q)
      );
    });
  }, [getMonthlyObligations, period, search, statusFilter]);

  const historyRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.payments
      .filter((p) => {
        if (methodFilter !== 'all' && p.method !== methodFilter) return false;
        if (!q) return true;
        const tenant = state.tenants.find((t) => t.id === p.tenantId);
        const unit = state.units.find((u) => u.id === p.unitId);
        return (
          p.receiptNumber.toLowerCase().includes(q) ||
          p.reference.toLowerCase().includes(q) ||
          (tenant?.fullName.toLowerCase().includes(q) ?? false) ||
          (unit?.doorNumber.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
  }, [state.payments, state.tenants, state.units, search, methodFilter]);

  const summary = useMemo(() => {
    const all = getMonthlyObligations(period);
    return {
      expected: all.reduce((s, o) => s + o.expectedAmount, 0),
      paid: all.reduce((s, o) => s + o.paidAmount, 0),
      remaining: all.reduce((s, o) => s + o.remainingAmount, 0),
    };
  }, [getMonthlyObligations, period]);

  const buildWaReminder = (item: MonthlyTenantObligation) => {
    const template =
      item.status === 'En retard'
        ? state.settings.reminderJPlus5
        : state.settings.reminderDayJ;
    const text = interpolateTemplate(template, {
      nom: item.tenant.fullName,
      logement: `${item.unit.type} ${item.unit.doorNumber}`,
      immeuble: item.building.name,
      montant: formatFCFA(item.remainingAmount),
      periode: formatPeriodLabel(period),
      echeance: `${state.settings.defaultDueDay} ${formatPeriodLabel(period)}`,
      agence: state.settings.agencyName,
    });
    return buildWhatsAppUrl(item.tenant.phone, text);
  };

  return (
    <div className="space-y-5">
      {/* Top Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setTab('roll')}
            className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              tab === 'roll'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            État du mois
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              tab === 'history'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Journal des encaissements ({state.payments.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {tab === 'roll' && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPeriod((p) => shiftPeriod(p, -1))}
                aria-label="Mois précédent"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="px-3.5 h-10 flex items-center justify-center rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-900 min-w-[148px] whitespace-nowrap">
                {formatPeriodLabel(period)}
              </div>
              <button
                type="button"
                onClick={() => setPeriod((p) => shiftPeriod(p, 1))}
                aria-label="Mois suivant"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => onRecordPaymentFor(undefined, period)}
            className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Nouveau paiement
          </button>
        </div>
      </div>

      {/* Period Summary Strip */}
      {tab === 'roll' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-xs text-slate-500">Total attendu</div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
              {formatFCFA(summary.expected)}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-xs text-slate-500">Total encaissé</div>
            <div className="text-lg font-bold font-mono tabular-nums text-[#0F766E] mt-1">
              {formatFCFA(summary.paid)}
            </div>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <div className="text-xs text-slate-500">Reste à recouvrer</div>
            <div
              className={`text-lg font-bold font-mono tabular-nums mt-1 ${
                summary.remaining > 0 ? 'text-rose-700' : 'text-emerald-700'
              }`}
            >
              {formatFCFA(summary.remaining)}
            </div>
          </div>
        </div>
      )}

      {/* Search & Filter Row */}
      <div className="flex flex-col sm:flex-row gap-3 justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              tab === 'roll'
                ? 'Rechercher locataire, immeuble, porte...'
                : 'Rechercher n° quittance, réf. MoMo/OM, nom...'
            }
            className="w-full h-10 pl-10 pr-3 rounded-xl border border-slate-200 bg-white text-sm"
          />
        </div>

        {tab === 'roll' ? (
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto w-fit">
            {(['all', 'Payé', 'Partiel', 'En retard'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st === 'all' ? 'Tous' : st}
              </button>
            ))}
          </div>
        ) : (
          <select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-700"
          >
            <option value="all">Tous les modes</option>
            <option value="MTN MoMo">MTN MoMo</option>
            <option value="Orange Money">Orange Money</option>
            <option value="Espèces">Espèces</option>
            <option value="Virement bancaire">Virement bancaire</option>
          </select>
        )}
      </div>

      {/* Content */}
      {tab === 'roll' ? (
        obligations.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
              <ReceiptText className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-slate-900">
              {state.tenants.length === 0
                ? 'Aucun loyer à suivre'
                : 'Aucun dossier ne correspond aux filtres'}
            </h3>
            <p className="text-sm text-slate-500 mt-1 mb-5 max-w-md mx-auto">
              {state.tenants.length === 0
                ? 'Ajoutez un immeuble, un logement et un locataire pour suivre les paiements mensuels et générer vos quittances.'
                : 'Essayez de modifier votre recherche ou le filtre de statut.'}
            </p>
            <button
              type="button"
              onClick={() => onRecordPaymentFor(undefined, period)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Enregistrer un encaissement
            </button>
          </div>
        ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Locataire & Logement</th>
                    <th className="py-3 px-4 text-right">Loyer attendu</th>
                    <th className="py-3 px-4 text-right">Payé</th>
                    <th className="py-3 px-4 text-right">Reste dû</th>
                    <th className="py-3 px-4">Statut</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {obligations.map((item) => {
                      const lastPayment = item.payments[0];
                      return (
                        <tr
                          key={item.tenant.id}
                          className="hover:bg-slate-50/70 transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900">
                              {item.tenant.fullName}
                            </div>
                            <div className="text-xs text-slate-500">
                              {item.building.name} · Porte {item.unit.doorNumber}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                            {formatFCFA(item.expectedAmount)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-[#0F766E] whitespace-nowrap">
                            {formatFCFA(item.paidAmount)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap">
                            <span
                              className={
                                item.remainingAmount > 0
                                  ? 'text-rose-700'
                                  : 'text-slate-400'
                              }
                            >
                              {formatFCFA(item.remainingAmount)}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <StatusBadge label={item.status} />
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-end gap-1.5">
                              {lastPayment && (
                                <button
                                  type="button"
                                  onClick={() => onOpenReceipt(lastPayment)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100 text-xs font-semibold cursor-pointer whitespace-nowrap"
                                >
                                  <ReceiptText className="w-3.5 h-3.5" />
                                  Quittance
                                </button>
                              )}
                              {item.remainingAmount > 0 && (
                                <>
                                  <a
                                    href={buildWaReminder(item)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="Relancer sur WhatsApp"
                                    className="inline-flex items-center justify-center p-1.5 rounded-lg border border-slate-200 text-teal-700 hover:bg-teal-50"
                                  >
                                    <MessageCircle className="w-4 h-4" />
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onRecordPaymentFor(item.tenant.id, period)
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                                  >
                                    Encaisser
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {obligations.map((item) => {
              const lastPayment = item.payments[0];
              return (
                <div
                  key={item.tenant.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {item.tenant.fullName}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 truncate">
                        {item.building.name} · Porte {item.unit.doorNumber}
                      </div>
                    </div>
                    <StatusBadge label={item.status} />
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs py-2.5 border-y border-slate-100">
                    <div>
                      <div className="text-slate-500">Attendu</div>
                      <div className="font-mono tabular-nums font-medium text-slate-800 mt-0.5">
                        {formatFCFA(item.expectedAmount)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Payé</div>
                      <div className="font-mono tabular-nums font-semibold text-[#0F766E] mt-0.5">
                        {formatFCFA(item.paidAmount)}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-slate-500">Reste</div>
                      <div
                        className={`font-mono tabular-nums font-semibold mt-0.5 ${
                          item.remainingAmount > 0 ? 'text-rose-700' : 'text-slate-400'
                        }`}
                      >
                        {formatFCFA(item.remainingAmount)}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {lastPayment && (
                      <button
                        type="button"
                        onClick={() => onOpenReceipt(lastPayment)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-teal-200 bg-teal-50 text-teal-800 text-xs font-semibold min-h-[40px]"
                      >
                        <ReceiptText className="w-3.5 h-3.5" />
                        Quittance
                      </button>
                    )}
                    {item.remainingAmount > 0 && (
                      <>
                        <a
                          href={buildWaReminder(item)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold min-h-[40px]"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-teal-700" />
                          WhatsApp
                        </a>
                        <button
                          type="button"
                          onClick={() => onRecordPaymentFor(item.tenant.id, period)}
                          className="flex-1 py-2 px-3 rounded-xl bg-[#0F766E] text-white text-xs font-semibold min-h-[40px]"
                        >
                          Encaisser
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
        )
      ) : historyRows.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <ReceiptText className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">
            {state.payments.length === 0
              ? 'Aucun encaissement enregistré'
              : 'Aucun encaissement trouvé'}
          </h3>
          <p className="text-sm text-slate-500 mt-1 mb-5 max-w-md mx-auto">
            {state.payments.length === 0
              ? 'Enregistrez votre premier paiement de loyer pour générer automatiquement une quittance numérique.'
              : 'Modifiez votre recherche ou le filtre de mode de paiement.'}
          </p>
          <button
            type="button"
            onClick={() => onRecordPaymentFor(undefined, period)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Enregistrer un encaissement
          </button>
        </div>
      ) : (
        /* Full Payments History Ledger */
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Quittance</th>
                  <th className="py-3 px-4">Locataire</th>
                  <th className="py-3 px-4">Période</th>
                  <th className="py-3 px-4">Mode & Référence</th>
                  <th className="py-3 px-4 text-right">Montant</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {historyRows.map((p) => {
                  const tenant = state.tenants.find((t) => t.id === p.tenantId);
                  const unit = state.units.find((u) => u.id === p.unitId);
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono text-xs font-semibold text-slate-900">
                          {p.receiptNumber}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {formatDateFR(p.paymentDate)}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-900">
                          {tenant?.fullName ?? 'Locataire supprimé'}
                        </div>
                        <div className="text-xs text-slate-500">
                          Porte {unit?.doorNumber ?? '—'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {formatPeriodLabel(p.period)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="text-xs font-medium text-slate-800">
                          {p.method}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {p.reference}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatFCFA(p.amountPaid)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge label={p.status} />
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenReceipt(p)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100 text-xs font-semibold cursor-pointer whitespace-nowrap"
                          >
                            <ReceiptText className="w-3.5 h-3.5" />
                            Quittance
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(p)}
                            aria-label="Supprimer le paiement"
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Annuler ce paiement ?"
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmDelete(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 cursor-pointer"
            >
              Conserver
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirmDelete) {
                  onDeletePayment(confirmDelete.id);
                  onNotify(`Paiement ${confirmDelete.receiptNumber} supprimé`);
                }
                setConfirmDelete(null);
              }}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
            >
              Supprimer
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          La quittance <strong>{confirmDelete?.receiptNumber}</strong> de{' '}
          <strong className="font-mono">
            {confirmDelete ? formatFCFA(confirmDelete.amountPaid) : ''}
          </strong>{' '}
          sera retirée du journal.
        </p>
      </Modal>
    </div>
  );
};
