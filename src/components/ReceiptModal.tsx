import React, { useMemo } from 'react';
import { Printer, FileDown, MessageCircle, Copy } from 'lucide-react';
import { Modal } from './ui/Modal';
import { StatusBadge } from './ui/Badge';
import { BrandMark } from './layout/AppShell';
import type { AppSettings, Building, Payment, Tenant, Unit } from '../types';
import {
  buildWhatsAppUrl,
  copyToClipboard,
  formatDateFR,
  formatFCFA,
  formatPeriodLabel,
} from '../utils/format';
import { downloadReceiptPDF } from '../utils/pdf';

interface ReceiptModalProps {
  open: boolean;
  onClose: () => void;
  payment: Payment | null;
  allPayments: Payment[];
  tenants: Tenant[];
  units: Unit[];
  buildings: Building[];
  settings: AppSettings;
  onNotify: (message: string, type?: 'success' | 'error') => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({
  open,
  onClose,
  payment,
  allPayments,
  tenants,
  units,
  buildings,
  settings,
  onNotify,
}) => {
  const details = useMemo(() => {
    if (!payment) return null;
    const tenant = tenants.find((t) => t.id === payment.tenantId);
    const unit = units.find((u) => u.id === payment.unitId);
    const building = buildings.find((b) => b.id === payment.buildingId);
    if (!tenant || !unit || !building) return null;
    const totalPaidForPeriod = allPayments
      .filter((p) => p.tenantId === payment.tenantId && p.period === payment.period)
      .reduce((sum, p) => sum + p.amountPaid, 0);
    const isPaidFull = totalPaidForPeriod >= payment.expectedAmount;
    const remaining = Math.max(0, payment.expectedAmount - totalPaidForPeriod);

    const shareMessage = isPaidFull
      ? `Bonjour ${tenant.fullName}, voici votre quittance de loyer n° ${payment.receiptNumber} pour ${formatPeriodLabel(payment.period)} (${unit.type} ${unit.doorNumber} — ${building.name}). Montant reçu : ${formatFCFA(payment.amountPaid)} par ${payment.method} (réf. ${payment.reference}). Statut : PAYÉ. Merci — ${settings.agencyName}.`
      : `Bonjour ${tenant.fullName}, nous confirmons la réception de votre paiement partiel n° ${payment.receiptNumber} pour ${formatPeriodLabel(payment.period)} (${unit.type} ${unit.doorNumber} — ${building.name}). Montant reçu : ${formatFCFA(payment.amountPaid)} par ${payment.method} (réf. ${payment.reference}). Reste dû sur la période : ${formatFCFA(remaining)}. ${settings.agencyName}.`;

    return {
      tenant,
      unit,
      building,
      totalPaidForPeriod,
      isPaidFull,
      remaining,
      shareMessage,
      whatsAppUrl: buildWhatsAppUrl(tenant.phone, shareMessage),
    };
  }, [payment, allPayments, tenants, units, buildings, settings]);

  if (!payment || !details) return null;

  const handleDownloadPDF = async () => {
    try {
      await downloadReceiptPDF({
        payment,
        totalPaidForPeriod: details.totalPaidForPeriod,
        tenant: details.tenant,
        unit: details.unit,
        building: details.building,
        settings,
      });
      onNotify(`Quittance ${payment.receiptNumber} exportée en PDF`);
    } catch {
      onNotify('Impossible de générer le PDF', 'error');
    }
  };

  const handleCopyMessage = async () => {
    const ok = await copyToClipboard(details.shareMessage);
    if (ok) {
      onNotify('Message de quittance copié pour WhatsApp');
    } else {
      onNotify('Copie impossible', 'error');
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Quittance ${payment.receiptNumber}`}
      subtitle={`Période : ${formatPeriodLabel(payment.period)}`}
      size="lg"
      footer={
        <>
          <button
            type="button"
            onClick={handleCopyMessage}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
          >
            <Copy className="w-4 h-4" />
            Copier texte
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Imprimer
          </button>
          <button
            type="button"
            onClick={handleDownloadPDF}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-teal-200 bg-teal-50 text-teal-800 hover:bg-teal-100 text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
          >
            <FileDown className="w-4 h-4" />
            Exporter PDF
          </button>
          <a
            href={details.whatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs sm:text-sm font-semibold transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            Partager sur WhatsApp
          </a>
        </>
      }
    >
      {/* Printable Receipt Sheet */}
      <div className="print-sheet border border-slate-200 rounded-2xl overflow-hidden bg-white">
        {/* Letterhead */}
        <div className="bg-[#0F766E] text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <BrandMark variant="emblem" className="w-12 h-12 shrink-0 ring-white/30" />
            <div>
              <div className="text-lg font-bold tracking-tight">
                {settings.agencyName}
              </div>
              <div className="text-xs text-teal-100 mt-0.5">
                {settings.address ? `${settings.address}, ` : ''}{settings.city} — Cameroun
              </div>
              {(settings.phone || settings.email) && (
                <div className="text-xs text-teal-100 mt-0.5 tabular-nums">
                  {[settings.phone, settings.email].filter(Boolean).join(' · ')}
                </div>
              )}
            </div>
          </div>
          <div className="sm:text-right">
            <div className="text-sm font-bold tracking-wide">
              QUITTANCE DE LOYER
            </div>
            <div className="text-xs font-mono text-teal-100 mt-1">
              N° {payment.receiptNumber}
            </div>
            <div className="text-xs text-teal-100 mt-0.5">
              Émise le {formatDateFR(payment.paymentDate)}
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Status + Period */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <div className="text-xs text-slate-500">Période concernée</div>
              <div className="text-lg font-semibold text-slate-900">
                {formatPeriodLabel(payment.period)}
              </div>
            </div>
            <StatusBadge
              label={details.isPaidFull ? 'Payé' : 'Paiement partiel'}
              tone={details.isPaidFull ? 'emerald' : 'amber'}
              className="text-xs px-3 py-1"
            />
          </div>

          {/* Parties */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
              <div className="text-xs font-semibold text-slate-500 mb-1.5">
                Locataire
              </div>
              <div className="text-sm font-semibold text-slate-900">
                {details.tenant.fullName}
              </div>
              <div className="text-xs text-slate-600 mt-1 tabular-nums">
                {details.tenant.phone}
              </div>
              <div className="text-xs text-slate-500 mt-0.5 font-mono">
                {details.tenant.idType} : {details.tenant.idNumber}
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
              <div className="text-xs font-semibold text-slate-500 mb-1.5">
                Bien loué
              </div>
              <div className="text-sm font-semibold text-slate-900">
                {details.unit.type} — Porte {details.unit.doorNumber}
              </div>
              <div className="text-xs text-slate-600 mt-1">
                {details.building.name}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {details.building.neighborhood}, {details.building.city}
              </div>
            </div>
          </div>

          {/* Amounts */}
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="grid grid-cols-2 px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
              <span>Désignation</span>
              <span className="text-right">Montant</span>
            </div>
            <div className="divide-y divide-slate-100 text-sm">
              <div className="grid grid-cols-2 px-4 py-3">
                <span className="text-slate-600">
                  Loyer mensuel ({formatPeriodLabel(payment.period)})
                </span>
                <span className="text-right font-mono tabular-nums text-slate-900">
                  {formatFCFA(payment.expectedAmount)}
                </span>
              </div>
              <div className="grid grid-cols-2 px-4 py-3 bg-teal-50/40">
                <span className="font-semibold text-slate-900">
                  Montant reçu ({payment.method})
                </span>
                <span className="text-right font-mono font-semibold tabular-nums text-[#0F766E]">
                  {formatFCFA(payment.amountPaid)}
                </span>
              </div>
              {details.totalPaidForPeriod !== payment.amountPaid && (
                <div className="grid grid-cols-2 px-4 py-3">
                  <span className="text-slate-600">Cumul réglé sur la période</span>
                  <span className="text-right font-mono tabular-nums text-slate-900">
                    {formatFCFA(details.totalPaidForPeriod)}
                  </span>
                </div>
              )}
              <div className="grid grid-cols-2 px-4 py-3">
                <span className="font-medium text-slate-700">
                  {details.isPaidFull ? 'Solde restant dû' : 'Reste à payer'}
                </span>
                <span
                  className={`text-right font-mono font-semibold tabular-nums ${
                    details.remaining > 0 ? 'text-amber-700' : 'text-emerald-700'
                  }`}
                >
                  {formatFCFA(details.remaining)}
                </span>
              </div>
            </div>
          </div>

          {/* Transaction & Meters */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 bg-slate-50 rounded-xl p-4 border border-slate-100">
            <div>
              <span className="text-slate-500">Mode : </span>
              <span className="font-medium text-slate-900">{payment.method}</span>
            </div>
            <div>
              <span className="text-slate-500">Référence : </span>
              <span className="font-mono font-medium text-slate-900">
                {payment.reference}
              </span>
            </div>
            <div>
              <span className="text-slate-500">Compteur Eneo : </span>
              <span className="font-mono text-slate-900">
                {details.unit.eneoMeterNumber} ({details.unit.eneoMeterType})
              </span>
            </div>
            <div>
              <span className="text-slate-500">Camwater : </span>
              <span className="font-mono text-slate-900">
                {details.unit.camwaterMeterNumber} ({details.unit.camwaterMeterType})
              </span>
            </div>
          </div>

          {payment.notes && (
            <p className="text-xs text-slate-600 italic">
              Note : {payment.notes}
            </p>
          )}

          {/* Signature footer */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-4 border-t border-slate-100 text-xs text-slate-600">
            <div className="max-w-md leading-relaxed">
              {details.isPaidFull
                ? `Quittance définitive attestant le règlement intégral du loyer de ${formatPeriodLabel(payment.period)} pour le bien désigné ci-dessus.`
                : `Reçu valant preuve d’acompte sur le loyer de ${formatPeriodLabel(payment.period)}. Ne vaut quittance définitive qu’après règlement du solde de ${formatFCFA(details.remaining)}.`}
            </div>
            <div className="sm:text-right shrink-0">
              <div className="font-semibold text-slate-900">
                {settings.managerName}
              </div>
              <div className="text-slate-500 mt-0.5">{settings.agencyName}</div>
              <div className="text-[11px] text-slate-400 mt-2">
                NIU : {settings.niuNumber || '—'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};
