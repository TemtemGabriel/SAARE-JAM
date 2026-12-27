export const CURRENT_PERIOD = '2026-12';
export const CURRENT_DATE = '2026-12-26';

const MONTHS_FR = [
  'Janvier',
  'Février',
  'Mars',
  'Avril',
  'Mai',
  'Juin',
  'Juillet',
  'Août',
  'Septembre',
  'Octobre',
  'Novembre',
  'Décembre',
];

const MONTHS_SHORT_FR = [
  'Janv.',
  'Févr.',
  'Mars',
  'Avr.',
  'Mai',
  'Juin',
  'Juil.',
  'Août',
  'Sept.',
  'Oct.',
  'Nov.',
  'Déc.',
];

export function formatFCFA(amount: number): string {
  const safe = Math.round(Number.isFinite(amount) ? amount : 0);
  const formatted = safe.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u202F');
  return `${formatted}\u00A0FCFA`;
}

export function formatCompactFCFA(amount: number): string {
  if (Math.abs(amount) >= 1_000_000) {
    const val = (amount / 1_000_000).toFixed(2).replace('.', ',').replace(/,00$/, '');
    return `${val} M`;
  }
  if (Math.abs(amount) >= 1_000) {
    return `${Math.round(amount / 1_000)} k`;
  }
  return `${Math.round(amount)}`;
}

export function formatPeriodLabel(period: string): string {
  const [yearStr, monthStr] = period.split('-');
  const monthIdx = Math.max(0, Math.min(11, Number(monthStr) - 1));
  return `${MONTHS_FR[monthIdx]} ${yearStr}`;
}

export function formatShortMonth(period: string): string {
  const [yearStr, monthStr] = period.split('-');
  const monthIdx = Math.max(0, Math.min(11, Number(monthStr) - 1));
  return `${MONTHS_SHORT_FR[monthIdx]} ${yearStr.slice(2)}`;
}

export function formatDateFR(dateStr?: string): string {
  if (!dateStr) return '—';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const year = parts[0];
  const monthIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
  const day = Number(parts[2]);
  return `${day} ${MONTHS_SHORT_FR[monthIdx].toLowerCase()} ${year}`;
}

export function shiftPeriod(period: string, deltaMonths: number): string {
  const [yearStr, monthStr] = period.split('-');
  const date = new Date(Number(yearStr), Number(monthStr) - 1 + deltaMonths, 1);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getRecentPeriods(count: number, endPeriod: string = CURRENT_PERIOD): string[] {
  const periods: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    periods.push(shiftPeriod(endPeriod, -i));
  }
  return periods;
}

export function cleanPhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('237')) return digits;
  if (digits.length === 9 && digits.startsWith('6')) return `237${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const cleaned = cleanPhoneForWhatsApp(phone);
  return `https://wa.me/${cleaned}?text=${encodeURIComponent(message)}`;
}

export function interpolateTemplate(
  template: string,
  variables: Record<string, string>
): string {
  return Object.entries(variables).reduce((acc, [key, value]) => {
    return acc.split(`{${key}}`).join(value);
  }, template);
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function generateReceiptNumber(period: string, existingCount: number): string {
  const compactPeriod = period.replace('-', '');
  const seq = String(existingCount + 1).padStart(3, '0');
  return `QT-${compactPeriod}-${seq}`;
}

export function formatPhoneDisplay(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const local = digits.startsWith('237') ? digits.slice(3) : digits;
  if (local.length === 9) {
    return `+237 ${local.slice(0, 3)} ${local.slice(3, 5)} ${local.slice(5, 7)} ${local.slice(7, 9)}`;
  }
  return phone;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
}

export function getLeaseEndDate(startDate: string, durationMonths: number): string {
  const parts = startDate.split('-').map(Number);
  if (parts.length !== 3) return startDate;
  const d = new Date(parts[0], parts[1] - 1 + durationMonths, parts[2]);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
