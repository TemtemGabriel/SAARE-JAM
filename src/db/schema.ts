import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const profiles = pgTable('profiles', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  fullName: text('full_name').notNull().default(''),
  agencyName: text('agency_name').notNull().default('SAARE JAM'),
  phone: text('phone').notNull().default(''),
  email: text('email').notNull().default(''),
  address: text('address').notNull().default(''),
  city: text('city').notNull().default('Douala'),
  niuNumber: text('niu_number').notNull().default(''),
  defaultDueDay: integer('default_due_day').notNull().default(5),
  mode: text('mode').notNull().default('agence'),
  role: text('role').notNull().default('owner'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const properties = pgTable('properties', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  city: text('city').notNull(),
  neighborhood: text('neighborhood').notNull().default(''),
  address: text('address').notNull().default(''),
  ownerName: text('owner_name').notNull().default(''),
  ownerPhone: text('owner_phone').notNull().default(''),
  ownerLocation: text('owner_location').notNull().default(''),
  imageUrl: text('image_url').notNull().default(''),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const units = pgTable('units', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  propertyId: text('property_id')
    .references(() => properties.id, { onDelete: 'cascade' })
    .notNull(),
  unitNumber: text('unit_number').notNull(),
  type: text('type').notNull().default('Appartement'),
  monthlyRent: integer('monthly_rent').notNull().default(0),
  deposit: integer('deposit').notNull().default(0),
  status: text('status').notNull().default('Vacant'),
  meterEneo: text('meter_eneo').notNull().default(''),
  meterEneoType: text('meter_eneo_type').notNull().default('Prépayé'),
  meterCamwater: text('meter_camwater').notNull().default(''),
  meterCamwaterType: text('meter_camwater_type').notNull().default('Postpayé'),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const tenants = pgTable('tenants', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  unitId: text('unit_id').references(() => units.id, { onDelete: 'set null' }),
  fullName: text('full_name').notNull(),
  phone: text('phone').notNull().default(''),
  idType: text('id_type').notNull().default('CNI'),
  idNumber: text('id_number').notNull().default(''),
  emergencyContactName: text('emergency_contact_name').notNull().default(''),
  emergencyContactPhone: text('emergency_contact_phone').notNull().default(''),
  leaseStart: text('lease_start').notNull().default(''),
  leaseDurationMonths: integer('lease_duration_months').notNull().default(12),
  advancePaid: integer('advance_paid').notNull().default(0),
  depositPaid: integer('deposit_paid').notNull().default(0),
  active: boolean('active').notNull().default(true),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const communications = pgTable('communications', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  tenantId: text('tenant_id')
    .references(() => tenants.id, { onDelete: 'cascade' })
    .notNull(),
  date: text('date').notNull(),
  channel: text('channel').notNull().default('WhatsApp'),
  summary: text('summary').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const payments = pgTable('payments', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  receiptNumber: text('receipt_number').notNull(),
  tenantId: text('tenant_id')
    .references(() => tenants.id, { onDelete: 'cascade' })
    .notNull(),
  unitId: text('unit_id').references(() => units.id, { onDelete: 'set null' }),
  propertyId: text('property_id').references(() => properties.id, { onDelete: 'set null' }),
  periodMonth: text('period_month').notNull(),
  expectedAmount: integer('expected_amount').notNull().default(0),
  amountPaid: integer('amount_paid').notNull(),
  paymentMethod: text('payment_method').notNull().default('MTN MoMo'),
  transactionRef: text('transaction_ref').notNull().default(''),
  status: text('status').notNull().default('Payé'),
  paidAt: text('paid_at').notNull(),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const maintenanceTickets = pgTable('maintenance_tickets', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  propertyId: text('property_id')
    .references(() => properties.id, { onDelete: 'cascade' })
    .notNull(),
  unitId: text('unit_id').notNull().default(''),
  title: text('title').notNull(),
  category: text('category').notNull().default('Autre'),
  priority: text('priority').notNull().default('Normale'),
  status: text('status').notNull().default('En attente'),
  cost: integer('cost').notNull().default(0),
  reportedDate: text('reported_date').notNull(),
  resolvedDate: text('resolved_date').notNull().default(''),
  vendorName: text('vendor_name').notNull().default(''),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const expenses = pgTable('expenses', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  propertyId: text('property_id')
    .references(() => properties.id, { onDelete: 'cascade' })
    .notNull(),
  unitId: text('unit_id').notNull().default(''),
  category: text('category').notNull().default('Autre'),
  description: text('description').notNull(),
  amount: integer('amount').notNull().default(0),
  status: text('status').notNull().default('Payé'),
  expenseDate: text('expense_date').notNull(),
  period: text('period').notNull(),
  reference: text('reference').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const reminderSettings = pgTable('reminder_settings', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  templateBeforeDue: text('template_before_due').notNull(),
  templateOnDue: text('template_on_due').notNull(),
  templateOverdue: text('template_overdue').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});
