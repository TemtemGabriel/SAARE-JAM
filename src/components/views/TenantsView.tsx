import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  MessageCircle,
  Pencil,
  Trash2,
  Phone,
  Users,
  ReceiptText,
} from 'lucide-react';
import { StatusBadge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import type {
  AppSettings,
  Building,
  CommunicationChannel,
  CommunicationLog,
  Payment,
  Tenant,
  Unit,
} from '../../types';
import {
  CURRENT_DATE,
  CURRENT_PERIOD,
  buildWhatsAppUrl,
  formatDateFR,
  formatFCFA,
  formatPeriodLabel,
  getLeaseEndDate,
} from '../../utils/format';

interface TenantsViewProps {
  buildings: Building[];
  units: Unit[];
  tenants: Tenant[];
  payments: Payment[];
  communications: CommunicationLog[];
  settings: AppSettings;
  onSaveTenant: (data: Omit<Tenant, 'id'> & { id?: string }) => void;
  onDeleteTenant: (id: string) => void;
  onAddCommunication: (data: Omit<CommunicationLog, 'id'>) => void;
  onRecordPaymentFor: (tenantId: string, period: string) => void;
  onOpenReceipt: (payment: Payment) => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export const TenantsView: React.FC<TenantsViewProps> = ({
  buildings,
  units,
  tenants,
  payments,
  communications,
  settings,
  onSaveTenant,
  onDeleteTenant,
  onAddCommunication,
  onRecordPaymentFor,
  onOpenReceipt,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [buildingFilter, setBuildingFilter] = useState('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editingTenant, setEditingTenant] = useState<Tenant | null>(null);
  const [detailTenantId, setDetailTenantId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'info' | 'payments' | 'comms'>('info');
  const [confirmDelete, setConfirmDelete] = useState<Tenant | null>(null);

  // Communication form inside detail modal
  const [commChannel, setCommChannel] = useState<CommunicationChannel>('WhatsApp');
  const [commSummary, setCommSummary] = useState('');

  // Tenant form state
  const [form, setForm] = useState({
    fullName: '',
    phone: '+237 ',
    idType: 'CNI' as 'CNI' | 'Passeport',
    idNumber: '',
    emergencyContactName: '',
    emergencyContactPhone: '+237 ',
    unitId: '',
    leaseStartDate: CURRENT_DATE,
    leaseDurationMonths: '12',
    advanceMonths: '6',
    depositPaid: '0',
    active: true,
    notes: '',
  });

  const filteredTenants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tenants.filter((t) => {
      const unit = units.find((u) => u.id === t.unitId);
      if (buildingFilter !== 'all' && unit?.buildingId !== buildingFilter) {
        return false;
      }
      if (!q) return true;
      return (
        t.fullName.toLowerCase().includes(q) ||
        t.phone.toLowerCase().includes(q) ||
        t.idNumber.toLowerCase().includes(q) ||
        (unit?.doorNumber.toLowerCase().includes(q) ?? false)
      );
    });
  }, [tenants, units, search, buildingFilter]);

  const detailTenant = useMemo(
    () => tenants.find((t) => t.id === detailTenantId) ?? null,
    [tenants, detailTenantId]
  );

  const selectableUnits = useMemo(() => {
    return units.filter(
      (u) =>
        u.status !== 'Occupé' ||
        (editingTenant && u.id === editingTenant.unitId)
    );
  }, [units, editingTenant]);

  const openNewTenant = () => {
    setEditingTenant(null);
    const firstVacant = units.find((u) => u.status === 'Vacant') ?? units[0];
    setForm({
      fullName: '',
      phone: '+237 6',
      idType: 'CNI',
      idNumber: '',
      emergencyContactName: '',
      emergencyContactPhone: '+237 6',
      unitId: firstVacant?.id ?? '',
      leaseStartDate: CURRENT_DATE,
      leaseDurationMonths: '12',
      advanceMonths: '6',
      depositPaid: String(firstVacant?.depositAmount ?? 0),
      active: true,
      notes: '',
    });
    setFormOpen(true);
  };

  const openEditTenant = (tenant: Tenant) => {
    setEditingTenant(tenant);
    setForm({
      fullName: tenant.fullName,
      phone: tenant.phone,
      idType: tenant.idType,
      idNumber: tenant.idNumber,
      emergencyContactName: tenant.emergencyContactName,
      emergencyContactPhone: tenant.emergencyContactPhone,
      unitId: tenant.unitId,
      leaseStartDate: tenant.leaseStartDate,
      leaseDurationMonths: String(tenant.leaseDurationMonths),
      advanceMonths: String(tenant.advanceMonths),
      depositPaid: String(tenant.depositPaid),
      active: tenant.active,
      notes: tenant.notes ?? '',
    });
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.unitId) return;
    onSaveTenant({
      id: editingTenant?.id,
      fullName: form.fullName.trim(),
      phone: form.phone.trim(),
      idType: form.idType,
      idNumber: form.idNumber.trim(),
      emergencyContactName: form.emergencyContactName.trim(),
      emergencyContactPhone: form.emergencyContactPhone.trim(),
      unitId: form.unitId,
      leaseStartDate: form.leaseStartDate,
      leaseDurationMonths: Math.max(1, Number(form.leaseDurationMonths) || 12),
      advanceMonths: Math.max(0, Number(form.advanceMonths) || 0),
      depositPaid: Math.max(0, Math.round(Number(form.depositPaid) || 0)),
      active: form.active,
      notes: form.notes.trim() || undefined,
    });
    onNotify(editingTenant ? 'Fiche locataire mise à jour' : 'Nouveau locataire enregistré');
    setFormOpen(false);
  };

  const handleAddComm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!detailTenant || !commSummary.trim()) return;
    onAddCommunication({
      tenantId: detailTenant.id,
      date: CURRENT_DATE,
      channel: commChannel,
      summary: commSummary.trim(),
    });
    setCommSummary('');
    onNotify('Échange ajouté au journal');
  };

  const getTenantMonthStatus = (tenant: Tenant): 'Payé' | 'Partiel' | 'En retard' | 'Inactif' => {
    if (!tenant.active) return 'Inactif';
    const unit = units.find((u) => u.id === tenant.unitId);
    if (!unit) return 'Inactif';
    const paid = payments
      .filter((p) => p.tenantId === tenant.id && p.period === CURRENT_PERIOD)
      .reduce((s, p) => s + p.amountPaid, 0);
    if (paid >= unit.monthlyRent) return 'Payé';
    if (paid > 0) return 'Partiel';
    return 'En retard';
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher nom, +237, CNI, porte..."
              className="w-full h-10 pl-10 pr-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
            />
          </div>
          <select
            value={buildingFilter}
            onChange={(e) => setBuildingFilter(e.target.value)}
            aria-label="Filtrer par immeuble"
            className="h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-700"
          >
            <option value="all">Tous les immeubles</option>
            {buildings.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={openNewTenant}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Nouveau locataire
        </button>
      </div>

      {/* Empty State */}
      {filteredTenants.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <Users className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">
            {tenants.length === 0
              ? 'Aucun locataire enregistré'
              : 'Aucun locataire trouvé'}
          </h3>
          <p className="text-sm text-slate-500 mt-1 mb-5 max-w-md mx-auto">
            {tenants.length === 0
              ? units.length === 0
                ? 'Créez d’abord un immeuble et un logement, puis ajoutez vos locataires pour suivre leurs loyers et quittances.'
                : 'Ajoutez votre premier locataire pour suivre ses loyers, cautions et quittances numériques.'
              : 'Modifiez votre recherche ou créez une nouvelle fiche locataire.'}
          </p>
          <button
            type="button"
            onClick={openNewTenant}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Ajouter un locataire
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
                    <th className="py-3 px-4">Locataire</th>
                    <th className="py-3 px-4">Logement</th>
                    <th className="py-3 px-4">Téléphone</th>
                    <th className="py-3 px-4 text-right">Loyer</th>
                    <th className="py-3 px-4 text-right">Caution</th>
                    <th className="py-3 px-4">Statut {formatPeriodLabel(CURRENT_PERIOD).split(' ')[0]}</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTenants.map((tenant) => {
                    const unit = units.find((u) => u.id === tenant.unitId);
                    const building = unit
                      ? buildings.find((b) => b.id === unit.buildingId)
                      : undefined;
                    const monthStatus = getTenantMonthStatus(tenant);
                    return (
                      <tr
                        key={tenant.id}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => {
                              setDetailTenantId(tenant.id);
                              setDetailTab('info');
                            }}
                            className="text-left cursor-pointer"
                          >
                            <div className="font-semibold text-slate-900 hover:text-[#0F766E]">
                              {tenant.fullName}
                            </div>
                            <div className="text-xs text-slate-500 font-mono">
                              {tenant.idType} · {tenant.idNumber}
                            </div>
                          </button>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-slate-900 font-medium">
                            {unit ? `Porte ${unit.doorNumber}` : '—'}
                          </div>
                          <div className="text-xs text-slate-500">
                            {building?.name ?? ''}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                          {tenant.phone}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                          {unit ? formatFCFA(unit.monthlyRent) : '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {formatFCFA(tenant.depositPaid)}
                        </td>
                        <td className="py-3 px-4">
                          <StatusBadge label={monthStatus} />
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setDetailTenantId(tenant.id);
                                setDetailTab('payments');
                              }}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              Fiche
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditTenant(tenant)}
                              aria-label={`Modifier ${tenant.fullName}`}
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(tenant)}
                              aria-label={`Supprimer ${tenant.fullName}`}
                              className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-700 hover:bg-rose-50 cursor-pointer"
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

          {/* Mobile Tap Cards */}
          <div className="md:hidden space-y-3">
            {filteredTenants.map((tenant) => {
              const unit = units.find((u) => u.id === tenant.unitId);
              const building = unit
                ? buildings.find((b) => b.id === unit.buildingId)
                : undefined;
              const monthStatus = getTenantMonthStatus(tenant);
              return (
                <button
                  key={tenant.id}
                  type="button"
                  onClick={() => {
                    setDetailTenantId(tenant.id);
                    setDetailTab('info');
                  }}
                  className="w-full bg-white rounded-2xl border border-slate-200 p-4 text-left space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 truncate">
                        {tenant.fullName}
                      </div>
                      <div className="text-xs text-slate-500 truncate mt-0.5">
                        {building?.name} · Porte {unit?.doorNumber ?? '—'}
                      </div>
                    </div>
                    <StatusBadge label={monthStatus} />
                  </div>
                  <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100">
                    <span className="font-mono text-slate-600">{tenant.phone}</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {unit ? formatFCFA(unit.monthlyRent) : '—'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* Tenant Form Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingTenant ? 'Modifier le locataire' : 'Nouveau locataire & bail'}
        size="lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              form="tenant-form"
              disabled={selectableUnits.length === 0}
              className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold cursor-pointer"
            >
              {editingTenant ? 'Enregistrer' : 'Créer le locataire'}
            </button>
          </>
        }
      >
        <form id="tenant-form" onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Nom complet *
              </label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Ex. Marie-Claire Ateba"
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Téléphone (+237) *
              </label>
              <input
                type="text"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+237 6XX XX XX XX"
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Pièce d’identité
              </label>
              <select
                value={form.idType}
                onChange={(e) =>
                  setForm({
                    ...form,
                    idType: e.target.value as 'CNI' | 'Passeport',
                  })
                }
                className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm"
              >
                <option value="CNI">CNI</option>
                <option value="Passeport">Passeport</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Numéro de pièce
              </label>
              <input
                type="text"
                value={form.idNumber}
                onChange={(e) => setForm({ ...form, idNumber: e.target.value })}
                placeholder="Ex. LT019283746"
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Contact d’urgence (Nom & lien)
              </label>
              <input
                type="text"
                value={form.emergencyContactName}
                onChange={(e) =>
                  setForm({ ...form, emergencyContactName: e.target.value })
                }
                placeholder="Ex. Paul Ateba (Frère)"
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tél. contact d’urgence
              </label>
              <input
                type="text"
                value={form.emergencyContactPhone}
                onChange={(e) =>
                  setForm({ ...form, emergencyContactPhone: e.target.value })
                }
                placeholder="+237 6XX XX XX XX"
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm font-mono"
              />
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
            <div className="text-xs font-semibold text-slate-700">
              Informations du bail
            </div>
            <div>
              <label className="block text-xs text-slate-600 mb-1">
                Logement attribué *
              </label>
              <select
                required
                value={form.unitId}
                onChange={(e) => {
                  const chosen = units.find((u) => u.id === e.target.value);
                  setForm({
                    ...form,
                    unitId: e.target.value,
                    depositPaid:
                      !editingTenant && chosen
                        ? String(chosen.depositAmount)
                        : form.depositPaid,
                  });
                }}
                className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
              >
                <option value="">Sélectionner un logement...</option>
                {selectableUnits.map((u) => {
                  const b = buildings.find((x) => x.id === u.buildingId);
                  return (
                    <option key={u.id} value={u.id}>
                      {b?.name} — Porte {u.doorNumber} ({u.type} · {formatFCFA(u.monthlyRent)})
                    </option>
                  );
                })}
              </select>
              {selectableUnits.length === 0 && (
                <p className="text-xs text-amber-700 mt-1.5">
                  Aucun logement disponible. Créez d’abord un immeuble et un logement dans la rubrique « Immeubles & Biens ».
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">
                  Date d’entrée
                </label>
                <input
                  type="date"
                  value={form.leaseStartDate}
                  onChange={(e) =>
                    setForm({ ...form, leaseStartDate: e.target.value })
                  }
                  className="w-full h-10 px-2.5 rounded-lg border border-slate-200 bg-white text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">
                  Durée (mois)
                </label>
                <input
                  type="number"
                  min={1}
                  value={form.leaseDurationMonths}
                  onChange={(e) =>
                    setForm({ ...form, leaseDurationMonths: e.target.value })
                  }
                  className="w-full h-10 px-2.5 rounded-lg border border-slate-200 bg-white text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">
                  Avance (mois)
                </label>
                <input
                  type="number"
                  min={0}
                  value={form.advanceMonths}
                  onChange={(e) =>
                    setForm({ ...form, advanceMonths: e.target.value })
                  }
                  className="w-full h-10 px-2.5 rounded-lg border border-slate-200 bg-white text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">
                  Caution (FCFA)
                </label>
                <input
                  type="number"
                  min={0}
                  step={1000}
                  value={form.depositPaid}
                  onChange={(e) =>
                    setForm({ ...form, depositPaid: e.target.value })
                  }
                  className="w-full h-10 px-2.5 rounded-lg border border-slate-200 bg-white text-sm font-mono"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Notes internes
            </label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full p-3 rounded-xl border border-slate-200 text-sm"
              placeholder="Profession, préférences de contact..."
            />
          </div>
        </form>
      </Modal>

      {/* Tenant Detail Modal */}
      {detailTenant && (() => {
        const unit = units.find((u) => u.id === detailTenant.unitId);
        const building = unit
          ? buildings.find((b) => b.id === unit.buildingId)
          : undefined;
        const tenantPayments = payments
          .filter((p) => p.tenantId === detailTenant.id)
          .sort((a, b) => b.paymentDate.localeCompare(a.paymentDate));
        const tenantComms = communications
          .filter((c) => c.tenantId === detailTenant.id)
          .sort((a, b) => b.date.localeCompare(a.date));
        const monthStatus = getTenantMonthStatus(detailTenant);
        const waGreeting = buildWhatsAppUrl(
          detailTenant.phone,
          `Bonjour ${detailTenant.fullName}, message de ${settings.agencyName} concernant le logement ${unit ? `Porte ${unit.doorNumber}` : ''} (${building?.name ?? ''}).`
        );

        return (
          <Modal
            open={Boolean(detailTenant)}
            onClose={() => setDetailTenantId(null)}
            title={detailTenant.fullName}
            subtitle={
              unit && building
                ? `${building.name} · ${unit.type} Porte ${unit.doorNumber}`
                : 'Fiche locataire'
            }
            size="lg"
            footer={
              <>
                <a
                  href={waGreeting}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100 text-sm font-semibold"
                >
                  <MessageCircle className="w-4 h-4" />
                  WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setDetailTenantId(null);
                    onRecordPaymentFor(detailTenant.id, CURRENT_PERIOD);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold cursor-pointer"
                >
                  Encaisser un loyer
                </button>
              </>
            }
          >
            <div className="space-y-5">
              {/* Segmented Tabs */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-full sm:w-fit">
                {[
                  { id: 'info', label: 'Fiche & Bail' },
                  { id: 'payments', label: `Paiements (${tenantPayments.length})` },
                  { id: 'comms', label: `Échanges (${tenantComms.length})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() =>
                      setDetailTab(tab.id as 'info' | 'payments' | 'comms')
                    }
                    className={`flex-1 sm:flex-initial px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      detailTab === tab.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {detailTab === 'info' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500">
                      Statut {formatPeriodLabel(CURRENT_PERIOD)}
                    </span>
                    <StatusBadge label={monthStatus} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 space-y-2">
                      <div className="text-xs font-semibold text-slate-500">
                        Identité & Coordonnées
                      </div>
                      <div className="flex items-center gap-2 text-slate-900 font-mono text-xs">
                        <Phone className="w-3.5 h-3.5 text-slate-400" />
                        {detailTenant.phone}
                      </div>
                      <div className="text-xs text-slate-700 font-mono">
                        {detailTenant.idType} : {detailTenant.idNumber}
                      </div>
                      <div className="pt-2 border-t border-slate-200 text-xs">
                        <div className="text-slate-500">Contact d’urgence</div>
                        <div className="font-medium text-slate-800 mt-0.5">
                          {detailTenant.emergencyContactName || '—'}
                        </div>
                        <div className="font-mono text-slate-600">
                          {detailTenant.emergencyContactPhone}
                        </div>
                      </div>
                    </div>

                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 space-y-2 text-xs">
                      <div className="text-xs font-semibold text-slate-500">
                        Contrat de bail
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Entrée :</span>
                        <span className="font-medium text-slate-900">
                          {formatDateFR(detailTenant.leaseStartDate)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Échéance bail :</span>
                        <span className="font-medium text-slate-900">
                          {formatDateFR(
                            getLeaseEndDate(
                              detailTenant.leaseStartDate,
                              detailTenant.leaseDurationMonths
                            )
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Durée :</span>
                        <span className="font-medium text-slate-900 tabular-nums">
                          {detailTenant.leaseDurationMonths} mois
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Avance versée :</span>
                        <span className="font-medium text-slate-900 tabular-nums">
                          {detailTenant.advanceMonths} mois
                        </span>
                      </div>
                      <div className="flex justify-between pt-2 border-t border-slate-200">
                        <span className="text-slate-500">Caution :</span>
                        <span className="font-mono font-semibold text-[#0F766E] tabular-nums">
                          {formatFCFA(detailTenant.depositPaid)}
                        </span>
                      </div>
                    </div>
                  </div>
                  {detailTenant.notes && (
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-600">
                      <strong className="text-slate-800">Notes : </strong>
                      {detailTenant.notes}
                    </div>
                  )}
                </div>
              )}

              {detailTab === 'payments' && (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {tenantPayments.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-500">
                      Aucun paiement enregistré pour ce locataire.
                    </div>
                  ) : (
                    tenantPayments.map((p) => (
                      <div
                        key={p.id}
                        className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-semibold text-slate-900">
                              {formatPeriodLabel(p.period)}
                            </span>
                            <StatusBadge label={p.status} />
                          </div>
                          <div className="text-xs text-slate-500 mt-0.5 font-mono">
                            {p.receiptNumber} · {p.method} · {formatDateFR(p.paymentDate)}
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                            {formatFCFA(p.amountPaid)}
                          </span>
                          <button
                            type="button"
                            onClick={() => onOpenReceipt(p)}
                            title="Voir quittance"
                            className="p-2 rounded-lg border border-slate-200 text-teal-700 hover:bg-teal-50 cursor-pointer"
                          >
                            <ReceiptText className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {detailTab === 'comms' && (
                <div className="space-y-4">
                  <form
                    onSubmit={handleAddComm}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                  >
                    <div className="flex flex-wrap gap-2">
                      {(['WhatsApp', 'SMS', 'Appel', 'Visite'] as const).map(
                        (ch) => (
                          <button
                            key={ch}
                            type="button"
                            onClick={() => setCommChannel(ch)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer ${
                              commChannel === ch
                                ? 'bg-white border-[#0F766E] text-[#0F766E]'
                                : 'border-slate-200 text-slate-600'
                            }`}
                          >
                            {ch}
                          </button>
                        )
                      )}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={commSummary}
                        onChange={(e) => setCommSummary(e.target.value)}
                        placeholder="Résumé de l’échange ou promesse de paiement..."
                        className="flex-1 h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm"
                      />
                      <button
                        type="submit"
                        className="px-3.5 h-10 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Ajouter
                      </button>
                    </div>
                  </form>

                  <div className="space-y-2.5">
                    {tenantComms.length === 0 ? (
                      <div className="text-center py-6 text-xs text-slate-500">
                        Aucun échange consigné.
                      </div>
                    ) : (
                      tenantComms.map((log) => (
                        <div
                          key={log.id}
                          className="p-3.5 rounded-xl border border-slate-200 bg-white"
                        >
                          <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                            <span className="font-semibold text-slate-800">
                              {log.channel}
                            </span>
                            <span>{formatDateFR(log.date)}</span>
                          </div>
                          <p className="text-sm text-slate-700">{log.summary}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </Modal>
        );
      })()}

      <Modal
        open={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        title="Supprimer ce locataire ?"
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmDelete(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirmDelete) {
                  onDeleteTenant(confirmDelete.id);
                  onNotify(`${confirmDelete.fullName} supprimé`);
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
          Le logement occupé par <strong>{confirmDelete?.fullName}</strong> repassera automatiquement au statut « Vacant ».
        </p>
      </Modal>
    </div>
  );
};
