import React, { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Wrench, Wallet } from 'lucide-react';
import { StatusBadge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import type {
  AppState,
  Expense,
  ExpenseCategory,
  MaintenanceCategory,
  MaintenancePriority,
  MaintenanceStatus,
  MaintenanceTicket,
} from '../../types';
import {
  CURRENT_DATE,
  CURRENT_PERIOD,
  formatDateFR,
  formatFCFA,
  formatPeriodLabel,
} from '../../utils/format';

interface MaintenanceExpensesViewProps {
  state: AppState;
  onSaveMaintenance: (data: Omit<MaintenanceTicket, 'id'> & { id?: string }) => void;
  onDeleteMaintenance: (id: string) => void;
  onSaveExpense: (data: Omit<Expense, 'id'> & { id?: string }) => void;
  onDeleteExpense: (id: string) => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

const MAINT_CATEGORIES: MaintenanceCategory[] = [
  'Plomberie',
  'Électricité',
  'Toiture',
  'Serrurerie',
  'Peinture',
  'Climatisation',
  'Autre',
];

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Gardiennage',
  'Entretien',
  'Impôts',
  'Eneo commun',
  'Camwater commun',
  'Autre',
];

export const MaintenanceExpensesView: React.FC<MaintenanceExpensesViewProps> = ({
  state,
  onSaveMaintenance,
  onDeleteMaintenance,
  onSaveExpense,
  onDeleteExpense,
  onNotify,
}) => {
  const [tab, setTab] = useState<'maintenance' | 'expenses'>('maintenance');
  const [buildingFilter, setBuildingFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | MaintenanceStatus>('all');

  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [editingTicket, setEditingTicket] = useState<MaintenanceTicket | null>(null);

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);

  const [tForm, setTForm] = useState({
    buildingId: state.buildings[0]?.id ?? '',
    unitId: '',
    title: '',
    category: 'Plomberie' as MaintenanceCategory,
    priority: 'Normale' as MaintenancePriority,
    status: 'En attente' as MaintenanceStatus,
    cost: '0',
    reportedDate: CURRENT_DATE,
    vendorName: '',
    notes: '',
  });

  const [eForm, setEForm] = useState({
    buildingId: state.buildings[0]?.id ?? '',
    category: 'Gardiennage' as ExpenseCategory,
    label: '',
    amount: '',
    date: CURRENT_DATE,
    period: CURRENT_PERIOD,
    reference: '',
  });

  const filteredTickets = useMemo(() => {
    return state.maintenance
      .filter((m) => {
        if (buildingFilter !== 'all' && m.buildingId !== buildingFilter) return false;
        if (statusFilter !== 'all' && m.status !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => b.reportedDate.localeCompare(a.reportedDate));
  }, [state.maintenance, buildingFilter, statusFilter]);

  const filteredExpenses = useMemo(() => {
    return state.expenses
      .filter((e) => buildingFilter === 'all' || e.buildingId === buildingFilter)
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.expenses, buildingFilter]);

  const currentMonthSummary = useMemo(() => {
    const gross = state.payments
      .filter(
        (p) =>
          p.period === CURRENT_PERIOD &&
          (buildingFilter === 'all' || p.buildingId === buildingFilter)
      )
      .reduce((s, p) => s + p.amountPaid, 0);
    const expensesSum = state.expenses
      .filter(
        (e) =>
          e.period === CURRENT_PERIOD &&
          (buildingFilter === 'all' || e.buildingId === buildingFilter)
      )
      .reduce((s, e) => s + e.amount, 0);
    const repairsSum = state.maintenance
      .filter(
        (m) =>
          m.reportedDate.startsWith(CURRENT_PERIOD) &&
          (buildingFilter === 'all' || m.buildingId === buildingFilter)
      )
      .reduce((s, m) => s + m.cost, 0);
    return {
      gross,
      expensesSum,
      repairsSum,
      net: gross - expensesSum - repairsSum,
    };
  }, [state.payments, state.expenses, state.maintenance, buildingFilter]);

  const openNewTicket = () => {
    setEditingTicket(null);
    const bId =
      buildingFilter !== 'all' ? buildingFilter : state.buildings[0]?.id ?? '';
    const firstUnit = state.units.find((u) => u.buildingId === bId);
    setTForm({
      buildingId: bId,
      unitId: firstUnit?.id ?? '',
      title: '',
      category: 'Plomberie',
      priority: 'Normale',
      status: 'En attente',
      cost: '0',
      reportedDate: CURRENT_DATE,
      vendorName: '',
      notes: '',
    });
    setTicketModalOpen(true);
  };

  const openEditTicket = (ticket: MaintenanceTicket) => {
    setEditingTicket(ticket);
    setTForm({
      buildingId: ticket.buildingId,
      unitId: ticket.unitId,
      title: ticket.title,
      category: ticket.category,
      priority: ticket.priority,
      status: ticket.status,
      cost: String(ticket.cost),
      reportedDate: ticket.reportedDate,
      vendorName: ticket.vendorName ?? '',
      notes: ticket.notes ?? '',
    });
    setTicketModalOpen(true);
  };

  const submitTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tForm.title.trim() || !tForm.buildingId) return;
    onSaveMaintenance({
      id: editingTicket?.id,
      buildingId: tForm.buildingId,
      unitId: tForm.unitId,
      title: tForm.title.trim(),
      category: tForm.category,
      priority: tForm.priority,
      status: tForm.status,
      cost: Math.max(0, Math.round(Number(tForm.cost) || 0)),
      reportedDate: tForm.reportedDate,
      resolvedDate: tForm.status === 'Résolu' ? CURRENT_DATE : undefined,
      vendorName: tForm.vendorName.trim() || undefined,
      notes: tForm.notes.trim() || undefined,
    });
    onNotify(editingTicket ? 'Ticket mis à jour' : 'Ticket de maintenance créé');
    setTicketModalOpen(false);
  };

  const openNewExpense = () => {
    setEditingExpense(null);
    setEForm({
      buildingId:
        buildingFilter !== 'all' ? buildingFilter : state.buildings[0]?.id ?? '',
      category: 'Gardiennage',
      label: '',
      amount: '',
      date: CURRENT_DATE,
      period: CURRENT_PERIOD,
      reference: '',
    });
    setExpenseModalOpen(true);
  };

  const openEditExpense = (expense: Expense) => {
    setEditingExpense(expense);
    setEForm({
      buildingId: expense.buildingId,
      category: expense.category,
      label: expense.label,
      amount: String(expense.amount),
      date: expense.date,
      period: expense.period,
      reference: expense.reference ?? '',
    });
    setExpenseModalOpen(true);
  };

  const submitExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eForm.label.trim() || !eForm.buildingId) return;
    onSaveExpense({
      id: editingExpense?.id,
      buildingId: eForm.buildingId,
      category: eForm.category,
      label: eForm.label.trim(),
      amount: Math.max(0, Math.round(Number(eForm.amount) || 0)),
      date: eForm.date,
      period: eForm.date.slice(0, 7) || eForm.period,
      reference: eForm.reference.trim() || undefined,
    });
    onNotify(editingExpense ? 'Dépense mise à jour' : 'Dépense enregistrée');
    setExpenseModalOpen(false);
  };

  const unitsForSelectedTicketBuilding = state.units.filter(
    (u) => u.buildingId === tForm.buildingId
  );

  return (
    <div className="space-y-5">
      {/* Net Revenue Quick Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">
            Revenus bruts ({formatPeriodLabel(CURRENT_PERIOD).split(' ')[0]})
          </div>
          <div className="text-lg font-bold font-mono tabular-nums text-slate-900 mt-1">
            {formatFCFA(currentMonthSummary.gross)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Dépenses d’immeuble</div>
          <div className="text-lg font-bold font-mono tabular-nums text-amber-700 mt-1">
            {formatFCFA(currentMonthSummary.expensesSum)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Travaux & pannes du mois</div>
          <div className="text-lg font-bold font-mono tabular-nums text-amber-700 mt-1">
            {formatFCFA(currentMonthSummary.repairsSum)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">Revenu net réel</div>
          <div
            className={`text-lg font-bold font-mono tabular-nums mt-1 ${
              currentMonthSummary.net >= 0 ? 'text-[#0F766E]' : 'text-rose-700'
            }`}
          >
            {formatFCFA(currentMonthSummary.net)}
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setTab('maintenance')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer ${
              tab === 'maintenance'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Wrench className="w-3.5 h-3.5" />
            Maintenance ({filteredTickets.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('expenses')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer ${
              tab === 'expenses'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" />
            Dépenses ({filteredExpenses.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={buildingFilter}
            onChange={(e) => setBuildingFilter(e.target.value)}
            aria-label="Filtrer par immeuble"
            className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-700"
          >
            <option value="all">Tous les immeubles</option>
            {state.buildings.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={tab === 'maintenance' ? openNewTicket : openNewExpense}
            className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            {tab === 'maintenance' ? 'Nouveau ticket' : 'Ajouter dépense'}
          </button>
        </div>
      </div>

      {/* Tab Body */}
      {tab === 'maintenance' ? (
        <div className="space-y-4">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit overflow-x-auto">
            {(['all', 'En attente', 'En cours', 'Résolu'] as const).map((st) => (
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
                {st === 'all' ? 'Tous les statuts' : st}
              </button>
            ))}
          </div>

          {filteredTickets.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                <Wrench className="w-6 h-6" />
              </div>
              <h3 className="text-base font-semibold text-slate-900">
                {state.maintenance.length === 0
                  ? 'Aucun ticket de maintenance'
                  : 'Aucun ticket pour ces filtres'}
              </h3>
              <p className="text-sm text-slate-500 mt-1 mb-5 max-w-md mx-auto">
                {state.maintenance.length === 0
                  ? 'Signalez une panne ou des travaux afin de suivre les interventions et leurs coûts par immeuble.'
                  : 'Modifiez le filtre d’immeuble ou de statut pour afficher d’autres tickets.'}
              </p>
              <button
                type="button"
                onClick={openNewTicket}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Nouveau ticket
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredTickets.map((ticket) => {
                const building = state.buildings.find((b) => b.id === ticket.buildingId);
                const unit = state.units.find((u) => u.id === ticket.unitId);
                return (
                  <div
                    key={ticket.id}
                    className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col gap-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-xs text-slate-500">
                          {ticket.category} · Signalé le {formatDateFR(ticket.reportedDate)}
                        </div>
                        <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
                          {ticket.title}
                        </h3>
                        <div className="text-xs text-slate-600 mt-1">
                          {building?.name} {unit ? `· Porte ${unit.doorNumber}` : ''}
                        </div>
                      </div>
                      <StatusBadge label={ticket.status} />
                    </div>

                    {ticket.notes && (
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {ticket.notes}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 mt-auto">
                      <div className="text-xs">
                        <span className="text-slate-500">Coût : </span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">
                          {formatFCFA(ticket.cost)}
                        </span>
                        {ticket.vendorName && (
                          <span className="text-slate-500"> · {ticket.vendorName}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {ticket.status !== 'Résolu' && (
                          <button
                            type="button"
                            onClick={() => {
                              const next: MaintenanceStatus =
                                ticket.status === 'En attente' ? 'En cours' : 'Résolu';
                              onSaveMaintenance({
                                ...ticket,
                                status: next,
                                resolvedDate: next === 'Résolu' ? CURRENT_DATE : undefined,
                              });
                              onNotify(`Ticket passé à « ${next} »`);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-teal-50 text-teal-800 hover:bg-teal-100 text-xs font-semibold cursor-pointer"
                          >
                            {ticket.status === 'En attente' ? 'Démarrer' : 'Marquer résolu'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEditTicket(ticket)}
                          aria-label="Modifier le ticket"
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteMaintenance(ticket.id);
                            onNotify('Ticket supprimé');
                          }}
                          aria-label="Supprimer le ticket"
                          className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-700 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : filteredExpenses.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <Wallet className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">
            {state.expenses.length === 0
              ? 'Aucune dépense enregistrée'
              : 'Aucune dépense pour cet immeuble'}
          </h3>
          <p className="text-sm text-slate-500 mt-1 mb-5 max-w-md mx-auto">
            {state.expenses.length === 0
              ? 'Ajoutez vos charges (gardiennage, Eneo, Camwater, entretien, impôts) pour suivre votre revenu net réel.'
              : 'Sélectionnez un autre immeuble ou ajoutez une nouvelle dépense.'}
          </p>
          <button
            type="button"
            onClick={openNewExpense}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Ajouter une dépense
          </button>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Immeuble</th>
                  <th className="py-3 px-4">Catégorie</th>
                  <th className="py-3 px-4">Libellé</th>
                  <th className="py-3 px-4 text-right">Montant</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredExpenses.map((exp) => {
                  const building = state.buildings.find((b) => b.id === exp.buildingId);
                  return (
                    <tr key={exp.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateFR(exp.date)}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-slate-900 whitespace-nowrap">
                        {building?.name ?? '—'}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {exp.category}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-sm text-slate-900">{exp.label}</div>
                        {exp.reference && (
                          <div className="text-[11px] font-mono text-slate-400">
                            Réf. {exp.reference}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                        {formatFCFA(exp.amount)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditExpense(exp)}
                            aria-label="Modifier la dépense"
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteExpense(exp.id);
                              onNotify('Dépense supprimée');
                            }}
                            aria-label="Supprimer la dépense"
                            className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-700 cursor-pointer"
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

      {/* Maintenance Modal */}
      <Modal
        open={ticketModalOpen}
        onClose={() => setTicketModalOpen(false)}
        title={editingTicket ? 'Modifier le ticket' : 'Nouveau ticket de maintenance'}
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setTicketModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              form="ticket-form"
              disabled={state.buildings.length === 0}
              className="px-4 py-2 rounded-xl bg-[#0F766E] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold cursor-pointer"
            >
              Enregistrer
            </button>
          </>
        }
      >
        <form id="ticket-form" onSubmit={submitTicket} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Objet de la panne / intervention *
            </label>
            <input
              type="text"
              required
              value={tForm.title}
              onChange={(e) => setTForm({ ...tForm, title: e.target.value })}
              placeholder="Ex. Fuite robinet cuisine, disjoncteur Eneo..."
              className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Immeuble
              </label>
              <select
                value={tForm.buildingId}
                onChange={(e) => {
                  const first = state.units.find(
                    (u) => u.buildingId === e.target.value
                  );
                  setTForm({
                    ...tForm,
                    buildingId: e.target.value,
                    unitId: first?.id ?? '',
                  });
                }}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
              >
                {state.buildings.length === 0 && (
                  <option value="">Aucun immeuble créé</option>
                )}
                {state.buildings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              {state.buildings.length === 0 && (
                <p className="text-xs text-amber-700 mt-1">
                  Ajoutez d’abord un immeuble dans « Immeubles & Biens ».
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Logement concerné
              </label>
              <select
                value={tForm.unitId}
                onChange={(e) => setTForm({ ...tForm, unitId: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
              >
                <option value="">Parties communes</option>
                {unitsForSelectedTicketBuilding.map((u) => (
                  <option key={u.id} value={u.id}>
                    Porte {u.doorNumber} ({u.type})
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Catégorie
              </label>
              <select
                value={tForm.category}
                onChange={(e) =>
                  setTForm({
                    ...tForm,
                    category: e.target.value as MaintenanceCategory,
                  })
                }
                className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
              >
                {MAINT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Statut
              </label>
              <select
                value={tForm.status}
                onChange={(e) =>
                  setTForm({
                    ...tForm,
                    status: e.target.value as MaintenanceStatus,
                  })
                }
                className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
              >
                <option value="En attente">En attente</option>
                <option value="En cours">En cours</option>
                <option value="Résolu">Résolu</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Coût (FCFA)
              </label>
              <input
                type="number"
                min={0}
                step={500}
                value={tForm.cost}
                onChange={(e) => setTForm({ ...tForm, cost: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Prestataire / Technicien
              </label>
              <input
                type="text"
                value={tForm.vendorName}
                onChange={(e) =>
                  setTForm({ ...tForm, vendorName: e.target.value })
                }
                placeholder="Ex. M. Joseph Plombier"
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Date signalement
              </label>
              <input
                type="date"
                value={tForm.reportedDate}
                onChange={(e) =>
                  setTForm({ ...tForm, reportedDate: e.target.value })
                }
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Détails
            </label>
            <textarea
              rows={2}
              value={tForm.notes}
              onChange={(e) => setTForm({ ...tForm, notes: e.target.value })}
              className="w-full p-3 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </form>
      </Modal>

      {/* Expense Modal */}
      <Modal
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        title={editingExpense ? 'Modifier la dépense' : 'Nouvelle dépense d’immeuble'}
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setExpenseModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              form="expense-form"
              disabled={state.buildings.length === 0}
              className="px-4 py-2 rounded-xl bg-[#0F766E] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold cursor-pointer"
            >
              Enregistrer
            </button>
          </>
        }
      >
        <form id="expense-form" onSubmit={submitExpense} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Immeuble
              </label>
              <select
                value={eForm.buildingId}
                onChange={(e) =>
                  setEForm({ ...eForm, buildingId: e.target.value })
                }
                className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
              >
                {state.buildings.length === 0 && (
                  <option value="">Aucun immeuble créé</option>
                )}
                {state.buildings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              {state.buildings.length === 0 && (
                <p className="text-xs text-amber-700 mt-1">
                  Ajoutez d’abord un immeuble dans « Immeubles & Biens ».
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Catégorie
              </label>
              <select
                value={eForm.category}
                onChange={(e) =>
                  setEForm({
                    ...eForm,
                    category: e.target.value as ExpenseCategory,
                  })
                }
                className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Libellé de la dépense *
            </label>
            <input
              type="text"
              required
              value={eForm.label}
              onChange={(e) => setEForm({ ...eForm, label: e.target.value })}
              placeholder="Ex. Salaire gardien, Facture Eneo commun..."
              className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Montant (FCFA) *
              </label>
              <input
                type="number"
                required
                min={0}
                step={500}
                value={eForm.amount}
                onChange={(e) => setEForm({ ...eForm, amount: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Date
              </label>
              <input
                type="date"
                value={eForm.date}
                onChange={(e) => setEForm({ ...eForm, date: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Référence
              </label>
              <input
                type="text"
                value={eForm.reference}
                onChange={(e) =>
                  setEForm({ ...eForm, reference: e.target.value })
                }
                placeholder="ENEO-..."
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm font-mono"
              />
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
};
