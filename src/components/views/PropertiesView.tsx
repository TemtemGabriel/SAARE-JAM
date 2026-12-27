import React, { useState, useMemo } from 'react';
import {
  Building2,
  Plus,
  Pencil,
  Trash2,
  Zap,
  Droplets,
  MapPin,
  ArrowLeft,
  User,
} from 'lucide-react';
import { StatusBadge } from '../ui/Badge';
import { Modal } from '../ui/Modal';
import type {
  Building,
  MeterType,
  Tenant,
  Unit,
  UnitStatus,
  UnitType,
} from '../../types';
import { formatFCFA } from '../../utils/format';

interface PropertiesViewProps {
  buildings: Building[];
  units: Unit[];
  tenants: Tenant[];
  onSaveBuilding: (data: Omit<Building, 'id'> & { id?: string }) => void;
  onDeleteBuilding: (id: string) => void;
  onSaveUnit: (data: Omit<Unit, 'id'> & { id?: string }) => void;
  onDeleteUnit: (id: string) => void;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

const UNIT_TYPES: UnitType[] = ['Appartement', 'Studio', 'Boutique', 'Chambre'];
const UNIT_STATUSES: UnitStatus[] = ['Occupé', 'Vacant', 'En travaux'];
const METER_TYPES: MeterType[] = ['Prépayé', 'Postpayé'];

export const PropertiesView: React.FC<PropertiesViewProps> = ({
  buildings,
  units,
  tenants,
  onSaveBuilding,
  onDeleteBuilding,
  onSaveUnit,
  onDeleteUnit,
  onNotify,
}) => {
  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>(
    null
  );
  const [buildingModalOpen, setBuildingModalOpen] = useState(false);
  const [editingBuilding, setEditingBuilding] = useState<Building | null>(null);
  const [unitModalOpen, setUnitModalOpen] = useState(false);
  const [editingUnit, setEditingUnit] = useState<Unit | null>(null);
  const [confirmDeleteBuilding, setConfirmDeleteBuilding] =
    useState<Building | null>(null);
  const [confirmDeleteUnit, setConfirmDeleteUnit] = useState<Unit | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | UnitStatus>('all');
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});

  // Building form state
  const [bForm, setBForm] = useState({
    name: '',
    neighborhood: '',
    city: 'Douala',
    address: '',
    ownerName: '',
    ownerPhone: '',
    ownerLocation: '',
    notes: '',
  });

  // Unit form state
  const [uForm, setUForm] = useState({
    buildingId: '',
    doorNumber: '',
    type: 'Appartement' as UnitType,
    monthlyRent: '150000',
    depositAmount: '300000',
    status: 'Vacant' as UnitStatus,
    eneoMeterNumber: '',
    eneoMeterType: 'Prépayé' as MeterType,
    camwaterMeterNumber: '',
    camwaterMeterType: 'Postpayé' as MeterType,
    notes: '',
  });

  const selectedBuilding = useMemo(
    () => buildings.find((b) => b.id === selectedBuildingId) ?? null,
    [buildings, selectedBuildingId]
  );

  const selectedUnits = useMemo(() => {
    if (!selectedBuilding) return [];
    return units.filter(
      (u) =>
        u.buildingId === selectedBuilding.id &&
        (statusFilter === 'all' || u.status === statusFilter)
    );
  }, [units, selectedBuilding, statusFilter]);

  const openNewBuilding = () => {
    setEditingBuilding(null);
    setBForm({
      name: '',
      neighborhood: '',
      city: 'Douala',
      address: '',
      ownerName: '',
      ownerPhone: '',
      ownerLocation: '',
      notes: '',
    });
    setBuildingModalOpen(true);
  };

  const openEditBuilding = (building: Building) => {
    setEditingBuilding(building);
    setBForm({
      name: building.name,
      neighborhood: building.neighborhood,
      city: building.city,
      address: building.address,
      ownerName: building.ownerName,
      ownerPhone: building.ownerPhone ?? '',
      ownerLocation: building.ownerLocation ?? '',
      notes: building.notes ?? '',
    });
    setBuildingModalOpen(true);
  };

  const submitBuilding = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bForm.name.trim() || !bForm.neighborhood.trim()) return;
    onSaveBuilding({
      id: editingBuilding?.id,
      name: bForm.name.trim(),
      neighborhood: bForm.neighborhood.trim(),
      city: bForm.city.trim(),
      address: bForm.address.trim(),
      ownerName: bForm.ownerName.trim() || 'Propriétaire',
      ownerPhone: bForm.ownerPhone.trim() || undefined,
      ownerLocation: bForm.ownerLocation.trim() || undefined,
      notes: bForm.notes.trim() || undefined,
      imageUrl: editingBuilding?.imageUrl,
    });
    onNotify(
      editingBuilding ? 'Immeuble mis à jour' : 'Nouvel immeuble ajouté'
    );
    setBuildingModalOpen(false);
  };

  const openNewUnit = (buildingId: string) => {
    setEditingUnit(null);
    setUForm({
      buildingId,
      doorNumber: '',
      type: 'Appartement',
      monthlyRent: '150000',
      depositAmount: '300000',
      status: 'Vacant',
      eneoMeterNumber: '',
      eneoMeterType: 'Prépayé',
      camwaterMeterNumber: '',
      camwaterMeterType: 'Postpayé',
      notes: '',
    });
    setUnitModalOpen(true);
  };

  const openEditUnit = (unit: Unit) => {
    setEditingUnit(unit);
    setUForm({
      buildingId: unit.buildingId,
      doorNumber: unit.doorNumber,
      type: unit.type,
      monthlyRent: String(unit.monthlyRent),
      depositAmount: String(unit.depositAmount),
      status: unit.status,
      eneoMeterNumber: unit.eneoMeterNumber,
      eneoMeterType: unit.eneoMeterType,
      camwaterMeterNumber: unit.camwaterMeterNumber,
      camwaterMeterType: unit.camwaterMeterType,
      notes: unit.notes ?? '',
    });
    setUnitModalOpen(true);
  };

  const submitUnit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!uForm.doorNumber.trim() || !uForm.buildingId) return;
    onSaveUnit({
      id: editingUnit?.id,
      buildingId: uForm.buildingId,
      doorNumber: uForm.doorNumber.trim(),
      type: uForm.type,
      monthlyRent: Math.max(0, Math.round(Number(uForm.monthlyRent) || 0)),
      depositAmount: Math.max(0, Math.round(Number(uForm.depositAmount) || 0)),
      status: uForm.status,
      eneoMeterNumber: uForm.eneoMeterNumber.trim() || 'Non renseigné',
      eneoMeterType: uForm.eneoMeterType,
      camwaterMeterNumber: uForm.camwaterMeterNumber.trim() || 'Non renseigné',
      camwaterMeterType: uForm.camwaterMeterType,
      notes: uForm.notes.trim() || undefined,
    });
    onNotify(editingUnit ? 'Logement mis à jour' : 'Logement ajouté');
    setUnitModalOpen(false);
  };

  // Building Detail View (Units list & meters)
  if (selectedBuilding) {
    const allUnitsForBuilding = units.filter(
      (u) => u.buildingId === selectedBuilding.id
    );
    const occupied = allUnitsForBuilding.filter(
      (u) => u.status === 'Occupé'
    ).length;
    const totalRentPotential = allUnitsForBuilding.reduce(
      (s, u) => s + u.monthlyRent,
      0
    );

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              setSelectedBuildingId(null);
              setStatusFilter('all');
            }}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer min-h-[40px]"
          >
            <ArrowLeft className="w-4 h-4" />
            Retour aux immeubles
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openEditBuilding(selectedBuilding)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-medium cursor-pointer"
            >
              <Pencil className="w-4 h-4" />
              Modifier
            </button>
            <button
              type="button"
              onClick={() => openNewUnit(selectedBuilding.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Ajouter un logement
            </button>
          </div>
        </div>

        {/* Building summary card */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-4 relative min-h-[180px] bg-slate-100">
            {selectedBuilding.imageUrl && !imgErrors[selectedBuilding.id] ? (
              <img
                src={selectedBuilding.imageUrl}
                alt={selectedBuilding.name}
                referrerPolicy="no-referrer"
                onError={() =>
                  setImgErrors((p) => ({ ...p, [selectedBuilding.id]: true }))
                }
                className="w-full h-full object-cover absolute inset-0"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-teal-800 to-slate-900 text-white p-6">
                <Building2 className="w-10 h-10 opacity-80" />
              </div>
            )}
          </div>
          <div className="lg:col-span-8 p-5 sm:p-6 flex flex-col justify-between gap-4">
            <div>
              <div className="text-xs font-medium text-[#0F766E]">
                {selectedBuilding.neighborhood} · {selectedBuilding.city}
              </div>
              <h2 className="text-xl font-bold text-slate-900 mt-1">
                {selectedBuilding.name}
              </h2>
              <p className="text-sm text-slate-500 mt-1 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                {selectedBuilding.address}
              </p>
              {selectedBuilding.notes && (
                <p className="text-xs text-slate-600 mt-3 leading-relaxed">
                  {selectedBuilding.notes}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100">
              <div>
                <div className="text-xs text-slate-500">Propriétaire</div>
                <div className="text-sm font-semibold text-slate-900 mt-0.5 truncate">
                  {selectedBuilding.ownerName}
                </div>
                {selectedBuilding.ownerLocation && (
                  <div className="text-xs text-slate-500">
                    {selectedBuilding.ownerLocation}
                  </div>
                )}
              </div>
              <div>
                <div className="text-xs text-slate-500">Occupation</div>
                <div className="text-sm font-semibold text-slate-900 mt-0.5 tabular-nums">
                  {occupied}/{allUnitsForBuilding.length} logements
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Potentiel mensuel</div>
                <div className="text-sm font-semibold text-[#0F766E] mt-0.5 tabular-nums font-mono">
                  {formatFCFA(totalRentPotential)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Filter bar for units */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-slate-900">
            Unités / Logements ({selectedUnits.length})
          </h3>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto">
            {(['all', ...UNIT_STATUSES] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st === 'all' ? 'Tous' : st}
              </button>
            ))}
          </div>
        </div>

        {/* Units Grid */}
        {selectedUnits.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
            <Building2 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-900">
              Aucun logement enregistré
            </p>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Ajoutez des appartements, studios, boutiques ou chambres pour cet immeuble.
            </p>
            <button
              type="button"
              onClick={() => openNewUnit(selectedBuilding.id)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Ajouter un logement
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {selectedUnits.map((unit) => {
              const tenant = tenants.find(
                (t) => t.unitId === unit.id && t.active
              );
              return (
                <div
                  key={unit.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col gap-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs text-slate-500">{unit.type}</div>
                      <div className="text-lg font-bold text-slate-900">
                        Porte {unit.doorNumber}
                      </div>
                    </div>
                    <StatusBadge label={unit.status} />
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs border-y border-slate-100 py-3">
                    <div>
                      <div className="text-slate-500">Loyer mensuel</div>
                      <div className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                        {formatFCFA(unit.monthlyRent)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Caution</div>
                      <div className="font-mono font-medium text-slate-700 tabular-nums mt-0.5">
                        {formatFCFA(unit.depositAmount)}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-slate-500">
                        <Zap className="w-3.5 h-3.5 text-amber-600" />
                        Eneo ({unit.eneoMeterType})
                      </span>
                      <span className="font-mono text-slate-800">
                        {unit.eneoMeterNumber}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-slate-500">
                        <Droplets className="w-3.5 h-3.5 text-sky-600" />
                        Camwater ({unit.camwaterMeterType})
                      </span>
                      <span className="font-mono text-slate-800">
                        {unit.camwaterMeterNumber}
                      </span>
                    </div>
                    {tenant && (
                      <div className="flex items-center gap-1.5 text-slate-700 pt-1">
                        <User className="w-3.5 h-3.5 text-[#0F766E]" />
                        <span className="truncate font-medium">
                          {tenant.fullName}
                        </span>
                      </div>
                    )}
                    {unit.notes && (
                      <p className="text-slate-500 italic pt-1">{unit.notes}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-end gap-2 mt-auto pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => openEditUnit(unit)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Modifier
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteUnit(unit)}
                      aria-label={`Supprimer ${unit.doorNumber}`}
                      className="inline-flex items-center justify-center p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-700 hover:border-rose-200 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Modals */}
        {renderBuildingModal()}
        {renderUnitModal()}
        {renderDeleteUnitModal()}
      </div>
    );
  }

  function renderBuildingModal() {
    return (
      <Modal
        open={buildingModalOpen}
        onClose={() => setBuildingModalOpen(false)}
        title={
          editingBuilding ? 'Modifier l’immeuble' : 'Ajouter un immeuble / cité'
        }
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setBuildingModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              form="building-form"
              className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold cursor-pointer"
            >
              {editingBuilding ? 'Enregistrer' : 'Créer l’immeuble'}
            </button>
          </>
        }
      >
        <form id="building-form" onSubmit={submitBuilding} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nom de l’immeuble / cité *
            </label>
            <input
              type="text"
              required
              value={bForm.name}
              onChange={(e) => setBForm({ ...bForm, name: e.target.value })}
              placeholder="Ex. Résidence Bonapriso"
              className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Quartier *
              </label>
              <input
                type="text"
                required
                value={bForm.neighborhood}
                onChange={(e) =>
                  setBForm({ ...bForm, neighborhood: e.target.value })
                }
                placeholder="Ex. Akwa, Bastos, Biyem-Assi"
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Ville *
              </label>
              <input
                type="text"
                required
                value={bForm.city}
                onChange={(e) => setBForm({ ...bForm, city: e.target.value })}
                placeholder="Ex. Douala, Yaoundé"
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Adresse / Repère
            </label>
            <input
              type="text"
              value={bForm.address}
              onChange={(e) => setBForm({ ...bForm, address: e.target.value })}
              placeholder="Ex. Face pharmacie, rue pavée"
              className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Propriétaire (si agence)
              </label>
              <input
                type="text"
                value={bForm.ownerName}
                onChange={(e) =>
                  setBForm({ ...bForm, ownerName: e.target.value })
                }
                placeholder="Ex. Nom du propriétaire"
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Téléphone propriétaire
              </label>
              <input
                type="text"
                value={bForm.ownerPhone}
                onChange={(e) =>
                  setBForm({ ...bForm, ownerPhone: e.target.value })
                }
                placeholder="+237 6XX... ou +33..."
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Statut / Résidence du propriétaire
            </label>
            <input
              type="text"
              value={bForm.ownerLocation}
              onChange={(e) =>
                setBForm({ ...bForm, ownerLocation: e.target.value })
              }
              placeholder="Ex. Diaspora · Paris ou Résident · Douala"
              className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Notes
            </label>
            <textarea
              rows={2}
              value={bForm.notes}
              onChange={(e) => setBForm({ ...bForm, notes: e.target.value })}
              placeholder="Forage, groupe électrogène, gardien..."
              className="w-full p-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
            />
          </div>
        </form>
      </Modal>
    );
  }

  function renderUnitModal() {
    return (
      <Modal
        open={unitModalOpen}
        onClose={() => setUnitModalOpen(false)}
        title={editingUnit ? `Modifier Porte ${editingUnit.doorNumber}` : 'Ajouter un logement / local'}
        size="md"
        footer={
          <>
            <button
              type="button"
              onClick={() => setUnitModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              form="unit-form"
              className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold cursor-pointer"
            >
              {editingUnit ? 'Enregistrer' : 'Ajouter le logement'}
            </button>
          </>
        }
      >
        <form id="unit-form" onSubmit={submitUnit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Numéro / Nom de porte *
              </label>
              <input
                type="text"
                required
                value={uForm.doorNumber}
                onChange={(e) =>
                  setUForm({ ...uForm, doorNumber: e.target.value })
                }
                placeholder="Ex. A1, ST-204, BTQ-03"
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Type de bien
              </label>
              <select
                value={uForm.type}
                onChange={(e) =>
                  setUForm({ ...uForm, type: e.target.value as UnitType })
                }
                className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
              >
                {UNIT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Loyer mensuel (FCFA) *
              </label>
              <input
                type="number"
                required
                min={0}
                step={500}
                value={uForm.monthlyRent}
                onChange={(e) =>
                  setUForm({ ...uForm, monthlyRent: e.target.value })
                }
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Caution (FCFA)
              </label>
              <input
                type="number"
                min={0}
                step={1000}
                value={uForm.depositAmount}
                onChange={(e) =>
                  setUForm({ ...uForm, depositAmount: e.target.value })
                }
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Statut
              </label>
              <select
                value={uForm.status}
                onChange={(e) =>
                  setUForm({ ...uForm, status: e.target.value as UnitStatus })
                }
                className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-600/30 focus:border-teal-600"
              >
                {UNIT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Eneo & Camwater Meters */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="text-xs font-semibold text-slate-700">
              Compteurs Eneo & Camwater
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-500 mb-1">
                  N° compteur Eneo
                </label>
                <input
                  type="text"
                  value={uForm.eneoMeterNumber}
                  onChange={(e) =>
                    setUForm({ ...uForm, eneoMeterNumber: e.target.value })
                  }
                  placeholder="EN-DLA-..."
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  Type Eneo
                </label>
                <select
                  value={uForm.eneoMeterType}
                  onChange={(e) =>
                    setUForm({
                      ...uForm,
                      eneoMeterType: e.target.value as MeterType,
                    })
                  }
                  className="w-full h-10 px-2.5 rounded-lg border border-slate-200 bg-white text-sm"
                >
                  {METER_TYPES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-slate-500 mb-1">
                  N° compteur Camwater
                </label>
                <input
                  type="text"
                  value={uForm.camwaterMeterNumber}
                  onChange={(e) =>
                    setUForm({ ...uForm, camwaterMeterNumber: e.target.value })
                  }
                  placeholder="CW-DLA-..."
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  Type Camwater
                </label>
                <select
                  value={uForm.camwaterMeterType}
                  onChange={(e) =>
                    setUForm({
                      ...uForm,
                      camwaterMeterType: e.target.value as MeterType,
                    })
                  }
                  className="w-full h-10 px-2.5 rounded-lg border border-slate-200 bg-white text-sm"
                >
                  {METER_TYPES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Remarques
            </label>
            <input
              type="text"
              value={uForm.notes}
              onChange={(e) => setUForm({ ...uForm, notes: e.target.value })}
              placeholder="Ex. Repeint récemment, balcon donnant sur cour"
              className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm"
            />
          </div>
        </form>
      </Modal>
    );
  }

  function renderDeleteUnitModal() {
    return (
      <Modal
        open={Boolean(confirmDeleteUnit)}
        onClose={() => setConfirmDeleteUnit(null)}
        title="Supprimer ce logement ?"
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmDeleteUnit(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirmDeleteUnit) {
                  onDeleteUnit(confirmDeleteUnit.id);
                  onNotify(`Porte ${confirmDeleteUnit.doorNumber} supprimée`);
                }
                setConfirmDeleteUnit(null);
              }}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
            >
              Supprimer
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          La porte <strong>{confirmDeleteUnit?.doorNumber}</strong> sera retirée de cet immeuble. Cette action est irréversible.
        </p>
      </Modal>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">
            {buildings.length} immeuble{buildings.length > 1 ? 's' : ''} · {units.length} logement{units.length > 1 ? 's' : ''} au total
          </p>
        </div>
        <button
          type="button"
          onClick={openNewBuilding}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Ajouter un immeuble
        </button>
      </div>

      {/* Buildings Grid */}
      {buildings.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
            <Building2 className="w-6 h-6" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">
            Aucun immeuble enregistré
          </h3>
          <p className="text-sm text-slate-500 mt-1 mb-5 max-w-md mx-auto">
            Commencez par créer une cité ou un immeuble pour gérer vos logements, loyers et compteurs Eneo/Camwater.
          </p>
          <button
            type="button"
            onClick={openNewBuilding}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Ajouter un immeuble
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {buildings.map((building) => {
            const bUnits = units.filter((u) => u.buildingId === building.id);
            const occupied = bUnits.filter((u) => u.status === 'Occupé').length;
            const vacant = bUnits.filter((u) => u.status === 'Vacant').length;
            const works = bUnits.filter((u) => u.status === 'En travaux').length;
            const monthlyTotal = bUnits
              .filter((u) => u.status === 'Occupé')
              .reduce((s, u) => s + u.monthlyRent, 0);

            return (
              <article
                key={building.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setSelectedBuildingId(building.id)}
                  className="relative aspect-[16/9] w-full bg-slate-100 overflow-hidden text-left cursor-pointer"
                >
                  {building.imageUrl && !imgErrors[building.id] ? (
                    <img
                      src={building.imageUrl}
                      alt={building.name}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setImgErrors((p) => ({ ...p, [building.id]: true }))
                      }
                      className="w-full h-full object-cover hover:scale-[1.02] transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-teal-800 to-slate-900 text-white p-4">
                      <Building2 className="w-9 h-9 opacity-80 mb-1" />
                      <span className="text-xs font-medium opacity-90">
                        {building.city}
                      </span>
                    </div>
                  )}
                </button>

                <div className="p-5 flex-1 flex flex-col gap-4">
                  <div>
                    <div className="text-xs text-slate-500">
                      {building.neighborhood} · {building.city}
                    </div>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">
                      {building.name}
                    </h3>
                    <div className="text-xs text-slate-500 mt-1 truncate">
                      Prop. : {building.ownerName}
                      {building.ownerLocation ? ` (${building.ownerLocation})` : ''}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100 text-xs">
                    <div>
                      <div className="text-slate-500">Occupation</div>
                      <div className="font-semibold text-slate-900 tabular-nums mt-0.5">
                        {occupied}/{bUnits.length} occupé{occupied > 1 ? 's' : ''}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {vacant} vacant{vacant > 1 ? 's' : ''}
                        {works > 0 ? ` · ${works} travaux` : ''}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-slate-500">Loyers actifs</div>
                      <div className="font-mono font-semibold text-[#0F766E] tabular-nums mt-0.5">
                        {formatFCFA(monthlyTotal)}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        par mois
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 mt-auto pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setSelectedBuildingId(building.id)}
                      className="flex-1 py-2 px-3 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Gérer les logements ({bUnits.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditBuilding(building)}
                      aria-label={`Modifier ${building.name}`}
                      className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50 cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteBuilding(building)}
                      aria-label={`Supprimer ${building.name}`}
                      className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-rose-700 hover:border-rose-200 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {renderBuildingModal()}

      <Modal
        open={Boolean(confirmDeleteBuilding)}
        onClose={() => setConfirmDeleteBuilding(null)}
        title="Supprimer cet immeuble ?"
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setConfirmDeleteBuilding(null)}
              className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirmDeleteBuilding) {
                  onDeleteBuilding(confirmDeleteBuilding.id);
                  onNotify(`${confirmDeleteBuilding.name} supprimé`);
                }
                setConfirmDeleteBuilding(null);
              }}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold cursor-pointer"
            >
              Supprimer
            </button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Supprimer <strong>{confirmDeleteBuilding?.name}</strong> retirera également ses logements et dépenses associées.
        </p>
      </Modal>
    </div>
  );
};
