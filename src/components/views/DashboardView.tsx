import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  MessageCircle,
  Copy,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Wrench,
  Building2,
  Plus,
} from 'lucide-react';
import { StatusBadge } from '../ui/Badge';
import type {
  AppState,
  MonthlyTenantObligation,
  NavSection,
} from '../../types';
import {
  CURRENT_PERIOD,
  buildWhatsAppUrl,
  copyToClipboard,
  formatCompactFCFA,
  formatFCFA,
  formatPeriodLabel,
  formatShortMonth,
  getRecentPeriods,
  interpolateTemplate,
  shiftPeriod,
} from '../../utils/format';

interface DashboardViewProps {
  state: AppState;
  getMonthlyObligations: (period: string, buildingId?: string) => MonthlyTenantObligation[];
  onRecordPaymentFor: (tenantId: string, period: string) => void;
  onNavigate: (section: NavSection) => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  state,
  getMonthlyObligations,
  onRecordPaymentFor,
  onNavigate,
  onNotify,
}) => {
  const [period, setPeriod] = useState(CURRENT_PERIOD);
  const [buildingFilter, setBuildingFilter] = useState('all');

  const obligations = useMemo(
    () => getMonthlyObligations(period, buildingFilter),
    [getMonthlyObligations, period, buildingFilter]
  );

  const filteredUnits = useMemo(
    () =>
      buildingFilter === 'all'
        ? state.units
        : state.units.filter((u) => u.buildingId === buildingFilter),
    [state.units, buildingFilter]
  );

  const kpis = useMemo(() => {
    const expectedTotal = obligations.reduce((s, o) => s + o.expectedAmount, 0);
    const collectedTotal = obligations.reduce((s, o) => s + o.paidAmount, 0);
    const collectionPct =
      expectedTotal > 0 ? Math.round((collectedTotal / expectedTotal) * 100) : 0;
    const occupiedCount = filteredUnits.filter((u) => u.status === 'Occupé').length;
    const totalUnits = filteredUnits.length;
    const occupancyPct =
      totalUnits > 0 ? Math.round((occupiedCount / totalUnits) * 100) : 0;
    const lateItems = obligations.filter(
      (o) => o.status === 'En retard' || o.status === 'Partiel'
    );
    const overdueOnly = obligations.filter((o) => o.status === 'En retard');
    const overdueAmount = lateItems.reduce((s, o) => s + o.remainingAmount, 0);
    const expensesThisMonth = state.expenses
      .filter(
        (e) =>
          e.period === period &&
          (buildingFilter === 'all' || e.buildingId === buildingFilter)
      )
      .reduce((s, e) => s + e.amount, 0);
    const openTickets = state.maintenance.filter(
      (m) =>
        m.status !== 'Résolu' &&
        (buildingFilter === 'all' || m.buildingId === buildingFilter)
    ).length;

    return {
      expectedTotal,
      collectedTotal,
      collectionPct,
      occupiedCount,
      totalUnits,
      occupancyPct,
      lateItems,
      overdueCount: overdueOnly.length,
      partialCount: lateItems.length - overdueOnly.length,
      overdueAmount,
      expensesThisMonth,
      netEstimate: collectedTotal - expensesThisMonth,
      openTickets,
    };
  }, [obligations, filteredUnits, state.expenses, state.maintenance, period, buildingFilter]);

  const chartData = useMemo(() => {
    const periods = getRecentPeriods(6, period);
    return periods.map((p) => {
      const obs = getMonthlyObligations(p, buildingFilter);
      const attendu = obs.reduce((s, o) => s + o.expectedAmount, 0);
      const encaisse = obs.reduce((s, o) => s + o.paidAmount, 0);
      return {
        period: p,
        label: formatShortMonth(p),
        attendu,
        encaisse,
      };
    });
  }, [period, buildingFilter, getMonthlyObligations]);

  const hasChartData = useMemo(
    () => chartData.some((d) => d.attendu > 0 || d.encaisse > 0),
    [chartData]
  );

  const buildReminderMessage = (item: MonthlyTenantObligation) => {
    return interpolateTemplate(state.settings.reminderJPlus5, {
      nom: item.tenant.fullName,
      logement: `${item.unit.type} ${item.unit.doorNumber}`,
      immeuble: item.building.name,
      montant: formatFCFA(item.remainingAmount),
      periode: formatPeriodLabel(period),
      echeance: `${state.settings.defaultDueDay} ${formatPeriodLabel(period)}`,
      agence: state.settings.agencyName,
    });
  };

  const handleCopyReminder = async (item: MonthlyTenantObligation) => {
    const msg = buildReminderMessage(item);
    const ok = await copyToClipboard(msg);
    if (ok) {
      onNotify(`Message WhatsApp copié pour ${item.tenant.fullName}`);
    } else {
      onNotify('Copie impossible', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar: Period Switcher & Building Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPeriod((p) => shiftPeriod(p, -1))}
            aria-label="Mois précédent"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="px-4 h-10 flex items-center justify-center rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-900 min-w-[160px] whitespace-nowrap">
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

        <select
          value={buildingFilter}
          onChange={(e) => setBuildingFilter(e.target.value)}
          aria-label="Filtrer par immeuble"
          className="h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
        >
          <option value="all">Tous les immeubles ({state.buildings.length})</option>
          {state.buildings.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name} — {b.city}
            </option>
          ))}
        </select>
      </div>

      {/* 4 KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs font-medium text-slate-500">
            Loyers attendus ce mois
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {formatFCFA(kpis.expectedTotal)}
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            {obligations.length} locataire{obligations.length > 1 ? 's' : ''} actif{obligations.length > 1 ? 's' : ''} · échéance le {state.settings.defaultDueDay}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Montant encaissé
            </span>
            <span className="text-xs font-semibold text-[#0F766E] tabular-nums">
              {kpis.collectionPct}%
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-[#0F766E] tabular-nums">
            {formatFCFA(kpis.collectedTotal)}
          </div>
          <div className="mt-3 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#0F766E] transition-all duration-300"
              style={{ width: `${Math.min(100, kpis.collectionPct)}%` }}
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500">
              Taux d’occupation
            </span>
            <span className="text-xs font-semibold text-slate-700 tabular-nums">
              {kpis.occupancyPct}%
            </span>
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {kpis.occupiedCount}/{kpis.totalUnits} logements
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {kpis.totalUnits - kpis.occupiedCount} libre(s) ou en travaux
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="text-xs font-medium text-slate-500">
            Loyers en retard / partiels
          </div>
          <div
            className={`mt-2 text-2xl font-bold tracking-tight tabular-nums ${
              kpis.lateItems.length > 0 ? 'text-rose-700' : 'text-emerald-700'
            }`}
          >
            {kpis.lateItems.length}{' '}
            <span className="text-base font-medium text-slate-500">
              dossier{kpis.lateItems.length > 1 ? 's' : ''}
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500 tabular-nums">
            {kpis.lateItems.length > 0
              ? `Reste à recouvrer : ${formatFCFA(kpis.overdueAmount)}`
              : obligations.length === 0
                ? 'Aucun loyer enregistré'
                : 'Tous les loyers sont à jour'}
          </div>
        </div>
      </div>

      {/* Main Grid: Chart + Urgent Actions */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* 6-month Collection Evolution Chart */}
        <section className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Évolution des encaissements (6 mois)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Comparatif entre loyers attendus et montants réellement encaissés en FCFA
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-slate-200" />
                Attendus
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#0F766E]" />
                Encaissés
              </span>
            </div>
          </div>

          <div className="relative h-64 sm:h-72 w-full mt-auto">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 6, right: 6, left: -8, bottom: 0 }}
                barGap={4}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E2E8F0"
                />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  dy={6}
                />
                <YAxis
                  domain={hasChartData ? [0, 'auto'] : [0, 100000]}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  tickFormatter={(v) => formatCompactFCFA(Number(v))}
                />
                {hasChartData && (
                  <Tooltip
                    cursor={{ fill: '#F1F5F9' }}
                    contentStyle={{
                      borderRadius: 12,
                      border: '1px solid #E2E8F0',
                      boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
                      fontSize: 12,
                    }}
                    formatter={(value: unknown, name: unknown) => [
                      formatFCFA(Number(value ?? 0)),
                      name === 'attendu' ? 'Loyers attendus' : 'Encaissés',
                    ]}
                  />
                )}
                <Bar
                  dataKey="attendu"
                  fill="#CBD5E1"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={32}
                />
                <Bar
                  dataKey="encaisse"
                  fill="#0F766E"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={32}
                />
              </BarChart>
            </ResponsiveContainer>
            {!hasChartData && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none pb-6">
                <div className="rounded-xl bg-white/95 border border-slate-200 px-4 py-2 text-xs font-medium text-slate-500 shadow-xs">
                  Aucune donnée d’encaissement sur ces 6 mois
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Urgent Actions: Late / Partial Rents */}
        <section className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 flex flex-col">
          <div className="px-5 sm:px-6 pt-5 pb-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Actions urgentes
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Loyers en retard ou partiels à relancer sur WhatsApp
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="text-xs font-semibold text-[#0F766E] hover:underline inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              Tout voir
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 divide-y divide-slate-100">
            {kpis.lateItems.length === 0 ? (
              obligations.length === 0 ? (
                <div className="p-8 text-center flex flex-col items-center justify-center h-full">
                  <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900">
                    Aucun loyer en attente
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-xs">
                    Ajoutez votre premier immeuble et vos locataires pour suivre les échéances et relances WhatsApp.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('properties')}
                    className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Ajouter un immeuble
                  </button>
                </div>
              ) : (
                <div className="p-8 text-center">
                  <CheckCircle2 className="w-9 h-9 text-emerald-600 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-900">
                    Aucun retard sur {formatPeriodLabel(period)}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Tous les locataires actifs sont à jour de paiement.
                  </p>
                </div>
              )
            ) : (
              kpis.lateItems.map((item) => {
                const msg = buildReminderMessage(item);
                const waUrl = buildWhatsAppUrl(item.tenant.phone, msg);
                return (
                  <div key={item.tenant.id} className="p-4 sm:px-6 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-slate-900 truncate">
                            {item.tenant.fullName}
                          </span>
                          <StatusBadge label={item.status} />
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 truncate">
                          {item.building.name} · Porte {item.unit.doorNumber} ({item.unit.type})
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-bold font-mono tabular-nums text-rose-700">
                          {formatFCFA(item.remainingAmount)}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {item.paidAmount > 0
                            ? `Reçu : ${formatFCFA(item.paidAmount)}`
                            : 'Non réglé'}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold transition-colors min-h-[38px]"
                      >
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                        Relancer sur WhatsApp
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopyReminder(item)}
                        title="Copier le message pré-rempli"
                        className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 text-xs font-medium min-h-[38px] cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Copier
                      </button>
                      <button
                        type="button"
                        onClick={() => onRecordPaymentFor(item.tenant.id, period)}
                        className="inline-flex items-center justify-center px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-800 hover:bg-slate-50 text-xs font-semibold min-h-[38px] cursor-pointer ml-auto"
                      >
                        Encaisser
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      {/* Bottom Summary Strip: Net Income (Diaspora preview) & Maintenance */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="bg-white rounded-2xl border border-slate-200 p-5 text-left hover:border-teal-300 transition-colors flex items-center justify-between gap-4 cursor-pointer"
        >
          <div>
            <div className="text-xs font-medium text-slate-500">
              Revenu net estimé · Vue Diaspora ({formatPeriodLabel(period)})
            </div>
            <div className="mt-1.5 text-xl font-bold tabular-nums text-slate-900">
              {formatFCFA(kpis.netEstimate)}
            </div>
            <div className="mt-1 text-xs text-slate-500 tabular-nums">
              Encaissé ({formatFCFA(kpis.collectedTotal)}) − Charges ({formatFCFA(kpis.expensesThisMonth)})
            </div>
          </div>
          <ArrowRight className="w-5 h-5 text-slate-400 shrink-0" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('maintenance')}
          className="bg-white rounded-2xl border border-slate-200 p-5 text-left hover:border-teal-300 transition-colors flex items-center justify-between gap-4 cursor-pointer"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <Wrench className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-500">
                Tickets de maintenance ouverts
              </div>
              <div className="mt-1 text-xl font-bold tabular-nums text-slate-900">
                {kpis.openTickets} intervention{kpis.openTickets > 1 ? 's' : ''}
              </div>
              <div className="mt-0.5 text-xs text-slate-500">
                Suivre les pannes et les dépenses d’immeubles
              </div>
            </div>
          </div>
          <ArrowRight className="w-5 h-5 text-slate-400 shrink-0" />
        </button>
      </div>
    </div>
  );
};
