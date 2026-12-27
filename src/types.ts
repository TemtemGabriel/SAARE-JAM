export type UnitType = 'Appartement' | 'Studio' | 'Boutique' | 'Chambre';
export type UnitStatus = 'Occupé' | 'Vacant' | 'En travaux';
export type MeterType = 'Prépayé' | 'Postpayé';

export type PaymentMethod =
  | 'MTN MoMo'
  | 'Orange Money'
  | 'Espèces'
  | 'Virement bancaire';

export type PaymentStatus = 'Payé' | 'Partiel';

export type MaintenanceCategory =
  | 'Plomberie'
  | 'Électricité'
  | 'Toiture'
  | 'Serrurerie'
  | 'Peinture'
  | 'Climatisation'
  | 'Autre';

export type MaintenanceStatus = 'En attente' | 'En cours' | 'Résolu';
export type MaintenancePriority = 'Urgente' | 'Normale';

export type ExpenseCategory =
  | 'Gardiennage'
  | 'Entretien'
  | 'Impôts'
  | 'Eneo commun'
  | 'Camwater commun'
  | 'Autre';

export type CommunicationChannel = 'WhatsApp' | 'SMS' | 'Appel' | 'Visite';

export type NavSection =
  | 'dashboard'
  | 'properties'
  | 'tenants'
  | 'payments'
  | 'maintenance'
  | 'settings';

export interface Building {
  id: string;
  name: string;
  neighborhood: string;
  city: string;
  address: string;
  ownerName: string;
  ownerPhone?: string;
  ownerLocation?: string;
  imageUrl?: string;
  notes?: string;
}

export interface Unit {
  id: string;
  buildingId: string;
  doorNumber: string;
  type: UnitType;
  monthlyRent: number;
  depositAmount: number;
  status: UnitStatus;
  eneoMeterNumber: string;
  eneoMeterType: MeterType;
  camwaterMeterNumber: string;
  camwaterMeterType: MeterType;
  notes?: string;
}

export interface Tenant {
  id: string;
  fullName: string;
  phone: string;
  idType: 'CNI' | 'Passeport';
  idNumber: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  unitId: string;
  leaseStartDate: string; // YYYY-MM-DD
  leaseDurationMonths: number;
  advanceMonths: number;
  depositPaid: number;
  active: boolean;
  notes?: string;
}

export interface CommunicationLog {
  id: string;
  tenantId: string;
  date: string; // YYYY-MM-DD
  channel: CommunicationChannel;
  summary: string;
}

export interface Payment {
  id: string;
  receiptNumber: string;
  tenantId: string;
  unitId: string;
  buildingId: string;
  period: string; // YYYY-MM
  expectedAmount: number;
  amountPaid: number;
  paymentDate: string; // YYYY-MM-DD
  method: PaymentMethod;
  reference: string;
  status: PaymentStatus;
  notes?: string;
}

export interface MaintenanceTicket {
  id: string;
  buildingId: string;
  unitId: string;
  title: string;
  category: MaintenanceCategory;
  priority: MaintenancePriority;
  status: MaintenanceStatus;
  cost: number;
  reportedDate: string; // YYYY-MM-DD
  resolvedDate?: string;
  vendorName?: string;
  notes?: string;
}

export interface Expense {
  id: string;
  buildingId: string;
  category: ExpenseCategory;
  label: string;
  amount: number;
  date: string; // YYYY-MM-DD
  period: string; // YYYY-MM
  reference?: string;
}

export interface AppSettings {
  mode: 'agence' | 'bailleur';
  agencyName: string;
  managerName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  niuNumber: string;
  defaultDueDay: number;
  reminderJMinus3: string;
  reminderDayJ: string;
  reminderJPlus5: string;
}

export interface AppState {
  buildings: Building[];
  units: Unit[];
  tenants: Tenant[];
  communications: CommunicationLog[];
  payments: Payment[];
  maintenance: MaintenanceTicket[];
  expenses: Expense[];
  settings: AppSettings;
}

export interface MonthlyTenantObligation {
  tenant: Tenant;
  unit: Unit;
  building: Building;
  expectedAmount: number;
  paidAmount: number;
  remainingAmount: number;
  status: 'Payé' | 'Partiel' | 'En retard';
  payments: Payment[];
}
