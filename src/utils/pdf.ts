import { jsPDF } from 'jspdf';
import type { AppSettings, Building, Payment, Tenant, Unit } from '../types';
import { formatDateFR, formatPeriodLabel } from './format';

const PDF_LOGO_PATH = '/icons/icon-512.png';
let cachedLogoDataUrl: string | null = null;

async function loadLogoDataUrl(): Promise<string | null> {
  if (cachedLogoDataUrl) return cachedLogoDataUrl;
  try {
    const res = await fetch(PDF_LOGO_PATH);
    if (!res.ok) return null;
    const blob = await res.blob();
    const dataUrl = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
    if (dataUrl) cachedLogoDataUrl = dataUrl;
    return dataUrl;
  } catch {
    return null;
  }
}

function drawHeaderLogoBadge(doc: jsPDF, logoDataUrl: string | null): number {
  if (!logoDataUrl) return 18;
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(14, 7, 22, 22, 3, 3, 'F');
  doc.addImage(logoDataUrl, 'PNG', 15.5, 8.5, 19, 19);
  return 41;
}

function pdfFCFA(amount: number): string {
  const safe = Math.round(Number.isFinite(amount) ? amount : 0);
  const formatted = safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${formatted} FCFA`;
}

export async function downloadReceiptPDF(params: {
  payment: Payment;
  totalPaidForPeriod: number;
  tenant: Tenant;
  unit: Unit;
  building: Building;
  settings: AppSettings;
}): Promise<void> {
  const { payment, totalPaidForPeriod, tenant, unit, building, settings } = params;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const logoDataUrl = await loadLogoDataUrl();
  const isPaidFull = totalPaidForPeriod >= payment.expectedAmount;
  const remaining = Math.max(0, payment.expectedAmount - totalPaidForPeriod);
  const agencyLabel = settings.agencyName || 'SAARE JAM';

  // Header band
  doc.setFillColor(15, 118, 110); // #0F766E
  doc.rect(0, 0, 210, 36, 'F');

  const textX = drawHeaderLogoBadge(doc, logoDataUrl);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(agencyLabel, textX, 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  const locationLine = settings.address
    ? `${settings.address}, ${settings.city} — Cameroun`
    : `${settings.city} — Cameroun`;
  doc.text(locationLine, textX, 22.5);
  const contactParts = [
    settings.phone ? `Tel : ${settings.phone}` : '',
    settings.email || '',
  ].filter(Boolean);
  if (contactParts.length > 0) {
    doc.text(contactParts.join('  |  '), textX, 28.5);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('QUITTANCE DE LOYER', 194, 16, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`N° ${payment.receiptNumber}`, 194, 22.5, { align: 'right' });
  doc.text(`Date : ${formatDateFR(payment.paymentDate)}`, 194, 28.5, { align: 'right' });

  // Status badge box
  if (isPaidFull) {
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(16, 185, 129);
    doc.setTextColor(6, 95, 70);
  } else {
    doc.setFillColor(255, 251, 235);
    doc.setDrawColor(217, 119, 6);
    doc.setTextColor(146, 64, 14);
  }
  doc.roundedRect(140, 44, 52, 11, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(isPaidFull ? 'STATUT : PAYÉ' : 'PAIEMENT PARTIEL', 166, 51, { align: 'center' });

  // Period title
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(`Période : ${formatPeriodLabel(payment.period)}`, 18, 51);

  // Two column info cards
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(18, 62, 84, 38, 2, 2, 'FD');
  doc.roundedRect(108, 62, 84, 38, 2, 2, 'FD');

  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'bold');
  doc.text('LOCATAIRE', 23, 69);
  doc.text('BIEN LOUÉ', 113, 69);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text(tenant.fullName, 23, 77);
  doc.text(`${unit.type} — Porte ${unit.doorNumber}`, 113, 77);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text(`Tél : ${tenant.phone || '—'}`, 23, 84);
  doc.text(`${tenant.idType} : ${tenant.idNumber || '—'}`, 23, 90);

  doc.text(building.name, 113, 84);
  doc.text(
    building.neighborhood ? `${building.neighborhood}, ${building.city}` : building.city,
    113,
    90
  );
  doc.text(`Prop. : ${building.ownerName || '—'}`, 113, 96);

  // Financial table
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(241, 245, 249);
  doc.rect(18, 112, 174, 10, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);
  doc.text('DÉSIGNATION', 23, 118.5);
  doc.text('MONTANT', 187, 118.5, { align: 'right' });

  const drawRow = (
    y: number,
    label: string,
    value: string,
    bold = false,
    color?: [number, number, number]
  ) => {
    doc.setDrawColor(226, 232, 240);
    doc.line(18, y + 4, 192, y + 4);
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(10);
    if (color) {
      doc.setTextColor(color[0], color[1], color[2]);
    } else {
      doc.setTextColor(15, 23, 42);
    }
    doc.text(label, 23, y);
    doc.text(value, 187, y, { align: 'right' });
  };

  drawRow(
    131,
    `Loyer mensuel (${formatPeriodLabel(payment.period)})`,
    pdfFCFA(payment.expectedAmount)
  );
  drawRow(
    142,
    `Ce versement (${payment.method})`,
    pdfFCFA(payment.amountPaid),
    true,
    [15, 118, 110]
  );
  if (totalPaidForPeriod !== payment.amountPaid) {
    drawRow(153, 'Cumul payé sur la période', pdfFCFA(totalPaidForPeriod));
  }
  drawRow(
    totalPaidForPeriod !== payment.amountPaid ? 164 : 153,
    isPaidFull ? 'Solde restant dû' : 'Reste à payer sur la période',
    pdfFCFA(remaining),
    true,
    remaining > 0 ? [180, 83, 9] : [6, 95, 70]
  );

  // Payment reference section
  const refY = totalPaidForPeriod !== payment.amountPaid ? 180 : 169;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(18, refY, 174, 28, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('DÉTAILS DE LA TRANSACTION', 23, refY + 8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Mode de paiement : ${payment.method}`, 23, refY + 16);
  doc.text(`Référence : ${payment.reference}`, 108, refY + 16);
  doc.text(
    `Compteur Eneo : ${unit.eneoMeterNumber || '—'} (${unit.eneoMeterType})`,
    23,
    refY + 23
  );
  doc.text(
    `Camwater : ${unit.camwaterMeterNumber || '—'} (${unit.camwaterMeterType})`,
    108,
    refY + 23
  );

  // Legal note
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  const signerLabel = settings.managerName
    ? `${settings.managerName} (${agencyLabel})`
    : agencyLabel;
  const sentence = isPaidFull
    ? `Je soussigné(e) ${signerLabel} reconnais avoir reçu de ${tenant.fullName} la somme intégrale pour le loyer de ${formatPeriodLabel(payment.period)}, dont quittance définitive.`
    : `Je soussigné(e) ${signerLabel} reconnais avoir reçu de ${tenant.fullName} un acompte de ${pdfFCFA(payment.amountPaid)} sur le loyer de ${formatPeriodLabel(payment.period)}. Solde restant dû : ${pdfFCFA(remaining)}.`;
  doc.text(sentence, 18, refY + 40, { maxWidth: 174 });

  // Signature block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(`Fait à ${settings.city}, le ${formatDateFR(payment.paymentDate)}`, 18, refY + 58);
  doc.text(`Pour ${agencyLabel}`, 140, refY + 58);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  if (settings.managerName) {
    doc.text(settings.managerName, 140, refY + 64);
  }
  doc.setDrawColor(148, 163, 184);
  doc.line(140, refY + 78, 190, refY + 78);
  doc.setFontSize(8);
  doc.text('Signature & Cachet', 140, refY + 83);

  // Footer
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Document généré numériquement par SAARE JAM · NIU : ${settings.niuNumber || '—'} · Montants en Francs CFA (XAF)`,
    105,
    284,
    { align: 'center' }
  );

  doc.save(`Quittance_${payment.receiptNumber}_${tenant.fullName.replace(/\s+/g, '_')}.pdf`);
}

export async function downloadDiasporaReportPDF(params: {
  period: string;
  buildingFilterLabel: string;
  settings: AppSettings;
  expectedTotal: number;
  collectedTotal: number;
  expensesTotal: number;
  maintenanceCostTotal: number;
  netIncome: number;
  occupancyText: string;
  buildingRows: Array<{
    name: string;
    city: string;
    ownerName: string;
    collected: number;
    expenses: number;
    net: number;
  }>;
  overdueRows: Array<{
    tenantName: string;
    unitLabel: string;
    remaining: number;
  }>;
}): Promise<void> {
  const {
    period,
    buildingFilterLabel,
    settings,
    expectedTotal,
    collectedTotal,
    expensesTotal,
    maintenanceCostTotal,
    netIncome,
    occupancyText,
    buildingRows,
    overdueRows,
  } = params;

  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const logoDataUrl = await loadLogoDataUrl();
  const agencyLabel = settings.agencyName || 'SAARE JAM';

  // Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 36, 'F');
  const textX = drawHeaderLogoBadge(doc, logoDataUrl);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('Rapport Financier Mensuel — Vue Diaspora', textX, 16);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(`${formatPeriodLabel(period)}  |  Périmètre : ${buildingFilterLabel}`, textX, 23);
  doc.text(
    settings.phone
      ? `${agencyLabel} — ${settings.city} (${settings.phone})`
      : `${agencyLabel} — ${settings.city}`,
    textX,
    29
  );

  // KPI strip
  const box = (x: number, label: string, val: string, color: [number, number, number]) => {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, 44, 41, 22, 2, 2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(label, x + 3.5, 51);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(color[0], color[1], color[2]);
    doc.text(val, x + 3.5, 60);
  };

  box(18, 'Loyers attendus', pdfFCFA(expectedTotal), [15, 23, 42]);
  box(62, 'Revenus encaissés', pdfFCFA(collectedTotal), [15, 118, 110]);
  box(106, 'Charges & travaux', pdfFCFA(expensesTotal + maintenanceCostTotal), [180, 83, 9]);
  box(150, 'Revenu net réel', pdfFCFA(netIncome), netIncome >= 0 ? [6, 95, 70] : [190, 18, 60]);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  const rate = expectedTotal > 0 ? Math.round((collectedTotal / expectedTotal) * 100) : 0;
  doc.text(`Taux d'encaissement : ${rate}%   ·   Occupation : ${occupancyText}`, 18, 74);

  // Per building table
  let y = 86;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('Synthèse par immeuble', 18, y);
  y += 5;
  doc.setFillColor(241, 245, 249);
  doc.rect(18, y, 174, 9, 'F');
  doc.setFontSize(9);
  doc.text('Immeuble & Propriétaire', 21, y + 6);
  doc.text('Encaissé', 120, y + 6, { align: 'right' });
  doc.text('Dépenses', 155, y + 6, { align: 'right' });
  doc.text('Net', 189, y + 6, { align: 'right' });
  y += 14;

  doc.setFont('helvetica', 'normal');
  buildingRows.forEach((row) => {
    doc.text(`${row.name} (${row.city}) — ${row.ownerName}`, 21, y);
    doc.text(pdfFCFA(row.collected), 120, y, { align: 'right' });
    doc.text(pdfFCFA(row.expenses), 155, y, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(row.net >= 0 ? 15 : 190, row.net >= 0 ? 118 : 18, row.net >= 0 ? 110 : 60);
    doc.text(pdfFCFA(row.net), 189, y, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.setDrawColor(226, 232, 240);
    doc.line(18, y + 3, 192, y + 3);
    y += 10;
  });

  // Overdue summary
  y += 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`Impayés / soldes restants (${overdueRows.length})`, 18, y);
  y += 7;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  if (overdueRows.length === 0) {
    doc.setTextColor(15, 118, 110);
    doc.text('Aucun impayé sur cette période.', 21, y);
  } else {
    overdueRows.forEach((row) => {
      if (y > 265) {
        doc.addPage();
        y = 20;
      }
      doc.setTextColor(15, 23, 42);
      doc.text(`${row.tenantName} — ${row.unitLabel}`, 21, y);
      doc.setTextColor(190, 18, 60);
      doc.text(pdfFCFA(row.remaining), 189, y, { align: 'right' });
      y += 8;
    });
  }

  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Rapport généré par ${agencyLabel} via SAARE JAM · Devise : FCFA (XAF)`,
    105,
    284,
    { align: 'center' }
  );

  doc.save(`Rapport_Diaspora_${period}.pdf`);
}
