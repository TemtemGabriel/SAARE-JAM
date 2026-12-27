import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  FileDown,
  Printer,
  MessageCircle,
  Save,
  RotateCcw,
  Download,
  Upload,
  ChevronLeft,
  ChevronRight,
  LogOut,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { PWAInstallButton } from '../PWAInstallButton';
import type {
  AppSettings,
  AppState,
  MonthlyTenantObligation,
} from '../../types';
import {
  CURRENT_PERIOD,
  buildWhatsAppUrl,
  formatCompactFCFA,
  formatFCFA,
  formatPeriodLabel,
  formatShortMonth,
  getRecentPeriods,
  interpolateTemplate,
  shiftPeriod,
} from '../../utils/format';
import { downloadDiasporaReportPDF } from '../../utils/pdf';

interface SettingsDiasporaViewProps {
  state: AppState;
  userEmail?: string;
  onSignOut?: () => void;
  getMonthlyObligations: (period: string, buildingId?: string) => MonthlyTenantObligation[];
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetAllData: () => void;
  onImportState: (next: AppState) => boolean;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

const TEMPLATE_VARS = [
  '{nom}',
  '{logement}',
  '{immeuble}',
  '{montant}',
  '{periode}',
  '{echeance}',
  '{agence}',
];

export const SettingsDiasporaView: React.FC<SettingsDiasporaViewProps> = ({
  state,
  userEmail,
  onSignOut,
  getMonthlyObligations,
  onUpdateSettings,
  onResetAllData,
  onImportState,
  onNotify,
}) => {
  const [tab, setTab] = useState<'diaspora' | 'settings'>('diaspora');
  const [period, setPeriod] = useState(CURRENT_PERIOD);
  const [buildingFilter, setBuildingFilter] = useState('all');
  const [draft, setDraft] = useState<AppSettings>(state.settings);
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraft(state.settings);
  }, [state.settings]);

  const report = useMemo(() => {
    const obs = getMonthlyObligations(period, buildingFilter);
    const expectedTotal = obs.reduce((s, o) => s + o.expectedAmount, 0);
    const collectedTotal = obs.reduce((s, o) => s + o.paidAmount, 0);
    const expensesTotal = state.expenses
      .filter(
        (e) =>
          e.period === period &&
          (buildingFilter === 'all' || e.buildingId === buildingFilter)
      )
      .reduce((s, e) => s + e.amount, 0);
    const maintenanceCostTotal = state.maintenance
      .filter(
        (m) =>
          m.reportedDate.startsWith(period) &&
          (buildingFilter === 'all' || m.buildingId === buildingFilter)
      )
      .reduce((s, m) => s + m.cost, 0);
    const netIncome = collectedTotal - expensesTotal - maintenanceCostTotal;

    const targetUnits = state.units.filter(
      (u) => buildingFilter === 'all' || u.buildingId === buildingFilter
    );
    const occupied = targetUnits.filter((u) => u.status === 'Occupé').length;
    const occupancyText = `${occupied}/${targetUnits.length} logements`;

    const buildingsScope = state.buildings.filter(
      (b) => buildingFilter === 'all' || b.id === buildingFilter
    );

    const buildingRows = buildingsScope.map((b) => {
      const bCollected = state.payments
        .filter((p) => p.buildingId === b.id && p.period === period)
        .reduce((s, p) => s + p.amountPaid, 0);
      const bExpenses =
        state.expenses
          .filter((e) => e.buildingId === b.id && e.period === period)
          .reduce((s, e) => s + e.amount, 0) +
        state.maintenance
          .filter((m) => m.buildingId === b.id && m.reportedDate.startsWith(period))
          .reduce((s, m) => s + m.cost, 0);
      return {
        id: b.id,
        name: b.name,
        city: b.city,
        ownerName: b.ownerName,
        ownerPhone: b.ownerPhone,
        collected: bCollected,
        expenses: bExpenses,
        net: bCollected - bExpenses,
      };
    });

    const overdueRows = obs
      .filter((o) => o.remainingAmount > 0)
      .map((o) => ({
        tenantName: o.tenant.fullName,
        unitLabel: `${o.building.name} · Porte ${o.unit.doorNumber}`,
        remaining: o.remainingAmount,
      }));

    // Category breakdown
    const catMap: Record<string, number> = {};
    state.expenses
      .filter(
        (e) =>
          e.period === period &&
          (buildingFilter === 'all' || e.buildingId === buildingFilter)
      )
      .forEach((e) => {
        catMap[e.category] = (catMap[e.category] ?? 0) + e.amount;
      });
    if (maintenanceCostTotal > 0) {
      catMap['Maintenance & travaux'] = maintenanceCostTotal;
    }

    const chartData = getRecentPeriods(6, period).map((p) => {
      const inc = state.payments
        .filter(
          (pay) =>
            pay.period === p &&
            (buildingFilter === 'all' || pay.buildingId === buildingFilter)
        )
        .reduce((s, pay) => s + pay.amountPaid, 0);
      const exp =
        state.expenses
          .filter(
            (e) =>
              e.period === p &&
              (buildingFilter === 'all' || e.buildingId === buildingFilter)
          )
          .reduce((s, e) => s + e.amount, 0) +
        state.maintenance
          .filter(
            (m) =>
              m.reportedDate.startsWith(p) &&
              (buildingFilter === 'all' || m.buildingId === buildingFilter)
          )
          .reduce((s, m) => s + m.cost, 0);
      return {
        label: formatShortMonth(p),
        brut: inc,
        depenses: exp,
        net: Math.max(0, inc - exp),
      };
    });

    return {
      expectedTotal,
      collectedTotal,
      expensesTotal,
      maintenanceCostTotal,
      netIncome,
      occupancyText,
      buildingRows,
      overdueRows,
      catBreakdown: Object.entries(catMap).sort((a, b) => b[1] - a[1]),
      chartData,
    };
  }, [state, period, buildingFilter, getMonthlyObligations]);

  const selectedBuildingName =
    buildingFilter === 'all'
      ? 'Tous les immeubles'
      : state.buildings.find((b) => b.id === buildingFilter)?.name ?? '';

  const diasporaSummaryText = `Rapport mensuel ${formatPeriodLabel(period)} — ${selectedBuildingName}\n• Loyers encaissés : ${formatFCFA(report.collectedTotal)}\n• Charges & travaux : ${formatFCFA(report.expensesTotal + report.maintenanceCostTotal)}\n• Revenu net réel : ${formatFCFA(report.netIncome)}\n• Occupation : ${report.occupancyText}\n• Impayés restants : ${report.overdueRows.length}\n— ${state.settings.agencyName}`;

  const ownerPhoneForShare =
    buildingFilter !== 'all'
      ? state.buildings.find((b) => b.id === buildingFilter)?.ownerPhone ??
        state.settings.phone
      : state.settings.phone;

  const handleExportPDF = async () => {
    try {
      await downloadDiasporaReportPDF({
        period,
        buildingFilterLabel: selectedBuildingName,
        settings: state.settings,
        expectedTotal: report.expectedTotal,
        collectedTotal: report.collectedTotal,
        expensesTotal: report.expensesTotal,
        maintenanceCostTotal: report.maintenanceCostTotal,
        netIncome: report.netIncome,
        occupancyText: report.occupancyText,
        buildingRows: report.buildingRows,
        overdueRows: report.overdueRows,
      });
      onNotify(`Rapport Diaspora ${formatPeriodLabel(period)} exporté en PDF`);
    } catch {
      onNotify('Erreur lors de la génération du PDF', 'error');
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings(draft);
    onNotify('Paramètres et modèles de rappel enregistrés');
  };

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mboaimmo_sauvegarde_${period}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Sauvegarde JSON téléchargée');
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppState;
        const ok = onImportState(parsed);
        if (ok) {
          setDraft(parsed.settings);
          onNotify('Données restaurées avec succès');
        } else {
          onNotify('Fichier de sauvegarde invalide', 'error');
        }
      } catch {
        onNotify('Impossible de lire le fichier JSON', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const hasDiasporaChartData = report.chartData.some(
    (d) => d.brut > 0 || d.depenses > 0 || d.net > 0
  );

  const previewSample = {
    nom: 'Nom du locataire',
    logement: 'Appartement A1',
    immeuble: 'Votre immeuble',
    montant: formatFCFA(100000),
    periode: formatPeriodLabel(period),
    echeance: `${draft.defaultDueDay} ${formatPeriodLabel(period)}`,
    agence: draft.agencyName || 'MboaImmo',
  };

  return (
    <div className="space-y-5">
      {/* Segmented Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
          <button
            type="button"
            onClick={() => setTab('diaspora')}
            className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer ${
              tab === 'diaspora'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Rapport mensuel Diaspora
          </button>
          <button
            type="button"
            onClick={() => setTab('settings')}
            className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer ${
              tab === 'settings'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Paramètres & Rappels
          </button>
        </div>

        {tab === 'diaspora' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPeriod((p) => shiftPeriod(p, -1))}
                aria-label="Mois précédent"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="px-3 h-[38px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-xs sm:text-sm font-semibold text-slate-900 whitespace-nowrap">
                {formatPeriodLabel(period)}
              </div>
              <button
                type="button"
                onClick={() => setPeriod((p) => shiftPeriod(p, 1))}
                aria-label="Mois suivant"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <select
              value={buildingFilter}
              onChange={(e) => setBuildingFilter(e.target.value)}
              className="h-[38px] px-3 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm text-slate-700"
            >
              <option value="all">Tous les immeubles</option>
              {state.buildings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {tab === 'diaspora' ? (
        <div className="space-y-5 print-sheet">
          {/* Executive Banner */}
          <div className="bg-slate-900 text-white rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div>
              <div className="text-xs font-medium text-teal-300">
                Synthèse propriétaire · Vue Diaspora
              </div>
              <h2 className="text-xl sm:text-2xl font-bold mt-1 tracking-tight">
                {formatPeriodLabel(period)} — {selectedBuildingName}
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-1.5 tabular-nums">
                Occupation : {report.occupancyText} ·{' '}
                {report.expectedTotal > 0
                  ? `${Math.round((report.collectedTotal / report.expectedTotal) * 100)}% des loyers encaissés`
                  : 'Aucun loyer attendu'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Imprimer
              </button>
              <button
                type="button"
                onClick={handleExportPDF}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-slate-900 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                Exporter PDF
              </button>
              <a
                href={buildWhatsAppUrl(ownerPhoneForShare, diasporaSummaryText)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold"
              >
                <MessageCircle className="w-4 h-4" />
                Envoyer WhatsApp
              </a>
            </div>
          </div>

          {/* Financial Formula Row: Revenus bruts - Dépenses = Net */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-medium text-slate-500">
                Revenus bruts encaissés
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1.5">
                {formatFCFA(report.collectedTotal)}
              </div>
              <div className="text-xs text-slate-500 mt-1 tabular-nums">
                Sur {formatFCFA(report.expectedTotal)} attendus
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-medium text-slate-500">
                Dépenses & travaux du mois
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-amber-700 mt-1.5">
                − {formatFCFA(report.expensesTotal + report.maintenanceCostTotal)}
              </div>
              <div className="text-xs text-slate-500 mt-1 tabular-nums">
                Charges : {formatFCFA(report.expensesTotal)} · Travaux :{' '}
                {formatFCFA(report.maintenanceCostTotal)}
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-teal-200 bg-teal-50/40 p-5">
              <div className="text-xs font-semibold text-teal-800">
                Revenu net réel propriétaire
              </div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#0F766E] mt-1.5">
                {formatFCFA(report.netIncome)}
              </div>
              <div className="text-xs text-teal-700 mt-1">
                Montant net disponible à reverser
              </div>
            </div>
          </div>

          {/* Chart & Breakdown */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
              <h3 className="text-base font-semibold text-slate-900 mb-1">
                Revenus bruts, charges et net (6 mois)
              </h3>
              <p className="text-xs text-slate-500 mb-4">
                Évolution de la rentabilité nette en FCFA
              </p>
              <div className="relative h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={report.chartData}
                    margin={{ top: 4, right: 6, left: -10, bottom: 0 }}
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
                    />
                    <YAxis
                      domain={hasDiasporaChartData ? [0, 'auto'] : [0, 100000]}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#64748B', fontSize: 11 }}
                      tickFormatter={(v) => formatCompactFCFA(Number(v))}
                    />
                    {hasDiasporaChartData && (
                      <Tooltip
                        contentStyle={{
                          borderRadius: 12,
                          border: '1px solid #E2E8F0',
                          fontSize: 12,
                        }}
                        formatter={(val: unknown, name: unknown) => [
                          formatFCFA(Number(val ?? 0)),
                          name === 'brut'
                            ? 'Brut encaissé'
                            : name === 'depenses'
                              ? 'Charges & travaux'
                              : 'Net réel',
                        ]}
                      />
                    )}
                    <Bar dataKey="brut" fill="#CBD5E1" radius={[5, 5, 0, 0]} maxBarSize={22} />
                    <Bar dataKey="depenses" fill="#F59E0B" radius={[5, 5, 0, 0]} maxBarSize={22} />
                    <Bar dataKey="net" fill="#0F766E" radius={[5, 5, 0, 0]} maxBarSize={22} />
                  </BarChart>
                </ResponsiveContainer>
                {!hasDiasporaChartData && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none pb-6">
                    <div className="rounded-xl bg-white/95 border border-slate-200 px-4 py-2 text-xs font-medium text-slate-500 shadow-xs">
                      Aucune donnée financière sur ces 6 mois
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
              <h3 className="text-base font-semibold text-slate-900 mb-3">
                Répartition des charges du mois
              </h3>
              {report.catBreakdown.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">
                  Aucune dépense enregistrée sur {formatPeriodLabel(period)}.
                </p>
              ) : (
                <div className="space-y-3">
                  {report.catBreakdown.map(([cat, amount]) => {
                    const total = report.expensesTotal + report.maintenanceCostTotal;
                    const pct = total > 0 ? Math.round((amount / total) * 100) : 0;
                    return (
                      <div key={cat} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-700">{cat}</span>
                          <span className="font-mono tabular-nums font-semibold text-slate-900">
                            {formatFCFA(amount)} ({pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full bg-amber-500 rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Per Building Financial Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="text-base font-semibold text-slate-900">
                Ventilation par immeuble et propriétaire
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Immeuble</th>
                    <th className="py-3 px-4">Propriétaire</th>
                    <th className="py-3 px-4 text-right">Encaissé</th>
                    <th className="py-3 px-4 text-right">Charges & travaux</th>
                    <th className="py-3 px-4 text-right">Revenu net</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {report.buildingRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-10 text-center text-xs text-slate-500"
                      >
                        Aucun immeuble enregistré pour le moment.
                      </td>
                    </tr>
                  ) : (
                    report.buildingRows.map((row) => (
                      <tr key={row.id}>
                        <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                          {row.name} ({row.city})
                        </td>
                        <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                          {row.ownerName}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                          {formatFCFA(row.collected)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700 whitespace-nowrap">
                          {formatFCFA(row.expenses)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[#0F766E] whitespace-nowrap">
                          {formatFCFA(row.net)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* Paramètres & Rappels */
        <form onSubmit={handleSaveSettings} className="space-y-6">
          {/* Agency / Landlord Profile */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Profil de l’agence ou du bailleur
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Ces informations figurent en en-tête de vos quittances PDF et rapports Diaspora.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nom commercial / Bailleur
                </label>
                <input
                  type="text"
                  value={draft.agencyName}
                  onChange={(e) =>
                    setDraft({ ...draft, agencyName: e.target.value })
                  }
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Responsable / Signataire
                </label>
                <input
                  type="text"
                  value={draft.managerName}
                  onChange={(e) =>
                    setDraft({ ...draft, managerName: e.target.value })
                  }
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Téléphone (+237)
                </label>
                <input
                  type="text"
                  value={draft.phone}
                  onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email
                </label>
                <input
                  type="email"
                  value={draft.email}
                  onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Adresse
                </label>
                <input
                  type="text"
                  value={draft.address}
                  onChange={(e) =>
                    setDraft({ ...draft, address: e.target.value })
                  }
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Ville
                  </label>
                  <input
                    type="text"
                    value={draft.city}
                    onChange={(e) =>
                      setDraft({ ...draft, city: e.target.value })
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Jour d’échéance
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={28}
                    value={draft.defaultDueDay}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        defaultDueDay: Math.max(
                          1,
                          Math.min(28, Number(e.target.value) || 5)
                        ),
                      })
                    }
                    className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm font-mono"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Reminder Message Templates */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Modèles de rappels automatiques (WhatsApp / SMS)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Personnalisez les messages envoyés avant l’échéance (J-3), le jour J et en cas de retard (J+5).
              </p>
              <div className="flex flex-wrap gap-1.5 mt-3">
                {TEMPLATE_VARS.map((v) => (
                  <code
                    key={v}
                    className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-mono"
                  >
                    {v}
                  </code>
                ))}
              </div>
            </div>

            {[
              {
                key: 'reminderJMinus3' as const,
                title: 'Rappel J-3 (3 jours avant l’échéance)',
                value: draft.reminderJMinus3,
              },
              {
                key: 'reminderDayJ' as const,
                title: 'Rappel Jour J (le jour de l’échéance)',
                value: draft.reminderDayJ,
              },
              {
                key: 'reminderJPlus5' as const,
                title: 'Relance J+5 (en cas de retard de paiement)',
                value: draft.reminderJPlus5,
              },
            ].map((tpl) => (
              <div
                key={tpl.key}
                className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5"
              >
                <label className="block text-xs font-semibold text-slate-800">
                  {tpl.title}
                </label>
                <textarea
                  rows={3}
                  value={tpl.value}
                  onChange={(e) =>
                    setDraft({ ...draft, [tpl.key]: e.target.value })
                  }
                  className="w-full p-3 rounded-lg border border-slate-200 bg-white text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-teal-600/30"
                />
                <div className="text-[11px] text-slate-600 bg-white rounded-lg p-2.5 border border-slate-100">
                  <span className="font-semibold text-slate-500">Aperçu : </span>
                  {interpolateTemplate(tpl.value, previewSample)}
                </div>
              </div>
            ))}

            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold cursor-pointer"
              >
                <Save className="w-4 h-4" />
                Enregistrer les paramètres
              </button>
            </div>
          </section>

          {/* Application mobile (PWA) & Compte */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Application mobile & compte
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {userEmail
                  ? `Connecté avec ${userEmail}. Installez SAARE JAM sur votre écran d’accueil pour un accès rapide.`
                  : 'Installez SAARE JAM sur votre écran d’accueil pour un accès rapide sur Android et iPhone.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <PWAInstallButton onNotify={onNotify} />
              {onSignOut && (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Déconnexion
                </button>
              )}
            </div>
          </section>

          {/* Export JSON & Reset */}
          <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Export & sauvegarde des données
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Vos données sont synchronisées avec votre compte privé. Vous pouvez exporter ou restaurer une archive JSON à tout moment.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                onClick={handleExportJSON}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Exporter JSON
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Importer JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={handleImportJSON}
              />
              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Effacer les données
              </button>
            </div>
          </section>
        </form>
      )}

      <Modal
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title="Effacer toutes les données ?"
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmClearOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => {
                onResetAllData();
                setConfirmClearOpen(false);
                onNotify('Toutes les données locales ont été effacées');
              }}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
            >
              Tout effacer
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Tous vos immeubles, logements, locataires, encaissements, dépenses et tickets enregistrés dans ce navigateur seront supprimés définitivement.
        </p>
      </Modal>
    </div>
  );
};
