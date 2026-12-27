import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  communications,
  expenses,
  maintenanceTickets,
  payments,
  profiles,
  properties,
  reminderSettings,
  tenants,
  units,
  users,
} from './schema.ts';
import type {
  AppSettings,
  AppState,
  Building,
  CommunicationLog,
  Expense,
  MaintenanceTicket,
  Payment,
  Tenant,
  Unit,
} from '../types.ts';
import { INITIAL_STATE } from '../data/seedData.ts';
import { generateId, generateReceiptNumber } from '../utils/format.ts';

function sanitizeDbError(context: string, error: unknown): Error {
  console.error(`[DB] ${context}:`, error);
  return new Error('Erreur base de données. Veuillez réessayer.', { cause: error });
}

export async function ensureUserAccount(
  uid: string,
  email: string,
  displayName?: string,
  phone?: string
) {
  try {
    const [user] = await db
      .insert(users)
      .values({ uid, email: email || '' })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email: email || '' },
      })
      .returning();

    const defaultSettings = INITIAL_STATE.settings;

    await db
      .insert(profiles)
      .values({
        id: `prof_${user.id}`,
        userId: user.id,
        fullName: displayName || '',
        agencyName: 'SAARE JAM',
        phone: phone || '',
        email: email || '',
        address: '',
        city: 'Douala',
        niuNumber: '',
        defaultDueDay: defaultSettings.defaultDueDay,
        mode: defaultSettings.mode,
        role: 'owner',
      })
      .onConflictDoNothing({ target: profiles.userId });

    await db
      .insert(reminderSettings)
      .values({
        id: `rem_${user.id}`,
        userId: user.id,
        templateBeforeDue: defaultSettings.reminderJMinus3,
        templateOnDue: defaultSettings.reminderDayJ,
        templateOverdue: defaultSettings.reminderJPlus5,
      })
      .onConflictDoNothing({ target: reminderSettings.userId });

    return user;
  } catch (error) {
    throw sanitizeDbError('ensureUserAccount', error);
  }
}

export async function getUserBootstrapState(userId: number): Promise<AppState> {
  try {
    const [
      profileRows,
      reminderRows,
      propertyRows,
      unitRows,
      tenantRows,
      commRows,
      paymentRows,
      maintenanceRows,
      expenseRows,
    ] = await Promise.all([
      db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1),
      db.select().from(reminderSettings).where(eq(reminderSettings.userId, userId)).limit(1),
      db
        .select()
        .from(properties)
        .where(eq(properties.userId, userId))
        .orderBy(desc(properties.createdAt)),
      db.select().from(units).where(eq(units.userId, userId)),
      db
        .select()
        .from(tenants)
        .where(eq(tenants.userId, userId))
        .orderBy(desc(tenants.createdAt)),
      db
        .select()
        .from(communications)
        .where(eq(communications.userId, userId))
        .orderBy(desc(communications.createdAt)),
      db
        .select()
        .from(payments)
        .where(eq(payments.userId, userId))
        .orderBy(desc(payments.createdAt)),
      db
        .select()
        .from(maintenanceTickets)
        .where(eq(maintenanceTickets.userId, userId))
        .orderBy(desc(maintenanceTickets.createdAt)),
      db
        .select()
        .from(expenses)
        .where(eq(expenses.userId, userId))
        .orderBy(desc(expenses.createdAt)),
    ]);

    const p = profileRows[0];
    const r = reminderRows[0];

    const settings: AppSettings = {
      mode: p?.mode === 'bailleur' ? 'bailleur' : 'agence',
      agencyName: p?.agencyName || 'SAARE JAM',
      managerName: p?.fullName || '',
      phone: p?.phone || '',
      email: p?.email || '',
      address: p?.address || '',
      city: p?.city || 'Douala',
      niuNumber: p?.niuNumber || '',
      defaultDueDay: p?.defaultDueDay ?? 5,
      reminderJMinus3: r?.templateBeforeDue ?? INITIAL_STATE.settings.reminderJMinus3,
      reminderDayJ: r?.templateOnDue ?? INITIAL_STATE.settings.reminderDayJ,
      reminderJPlus5: r?.templateOverdue ?? INITIAL_STATE.settings.reminderJPlus5,
    };

    const mappedBuildings: Building[] = propertyRows.map((row) => ({
      id: row.id,
      name: row.name,
      city: row.city,
      neighborhood: row.neighborhood,
      address: row.address,
      ownerName: row.ownerName,
      ownerPhone: row.ownerPhone || undefined,
      ownerLocation: row.ownerLocation || undefined,
      imageUrl: row.imageUrl || undefined,
      notes: row.notes || undefined,
    }));

    const mappedUnits: Unit[] = unitRows.map((row) => ({
      id: row.id,
      buildingId: row.propertyId,
      doorNumber: row.unitNumber,
      type: row.type as Unit['type'],
      monthlyRent: row.monthlyRent,
      depositAmount: row.deposit,
      status: row.status as Unit['status'],
      eneoMeterNumber: row.meterEneo,
      eneoMeterType: row.meterEneoType as Unit['eneoMeterType'],
      camwaterMeterNumber: row.meterCamwater,
      camwaterMeterType: row.meterCamwaterType as Unit['camwaterMeterType'],
      notes: row.notes || undefined,
    }));

    const mappedTenants: Tenant[] = tenantRows.map((row) => ({
      id: row.id,
      fullName: row.fullName,
      phone: row.phone,
      idType: row.idType === 'Passeport' ? 'Passeport' : 'CNI',
      idNumber: row.idNumber,
      emergencyContactName: row.emergencyContactName,
      emergencyContactPhone: row.emergencyContactPhone,
      unitId: row.unitId || '',
      leaseStartDate: row.leaseStart,
      leaseDurationMonths: row.leaseDurationMonths,
      advanceMonths: row.advancePaid,
      depositPaid: row.depositPaid,
      active: row.active,
      notes: row.notes || undefined,
    }));

    const mappedComms: CommunicationLog[] = commRows.map((row) => ({
      id: row.id,
      tenantId: row.tenantId,
      date: row.date,
      channel: row.channel as CommunicationLog['channel'],
      summary: row.summary,
    }));

    const mappedPayments: Payment[] = paymentRows.map((row) => ({
      id: row.id,
      receiptNumber: row.receiptNumber,
      tenantId: row.tenantId,
      unitId: row.unitId || '',
      buildingId: row.propertyId || '',
      period: row.periodMonth,
      expectedAmount: row.expectedAmount,
      amountPaid: row.amountPaid,
      paymentDate: row.paidAt,
      method: row.paymentMethod as Payment['method'],
      reference: row.transactionRef,
      status: row.status === 'Partiel' ? 'Partiel' : 'Payé',
      notes: row.notes || undefined,
    }));

    const mappedMaintenance: MaintenanceTicket[] = maintenanceRows.map((row) => ({
      id: row.id,
      buildingId: row.propertyId,
      unitId: row.unitId,
      title: row.title,
      category: row.category as MaintenanceTicket['category'],
      priority: row.priority === 'Urgente' ? 'Urgente' : 'Normale',
      status: row.status as MaintenanceTicket['status'],
      cost: row.cost,
      reportedDate: row.reportedDate,
      resolvedDate: row.resolvedDate || undefined,
      vendorName: row.vendorName || undefined,
      notes: row.notes || undefined,
    }));

    const mappedExpenses: Expense[] = expenseRows.map((row) => ({
      id: row.id,
      buildingId: row.propertyId,
      category: row.category as Expense['category'],
      label: row.description,
      amount: row.amount,
      date: row.expenseDate,
      period: row.period,
      reference: row.reference || undefined,
    }));

    return {
      buildings: mappedBuildings,
      units: mappedUnits,
      tenants: mappedTenants,
      communications: mappedComms,
      payments: mappedPayments,
      maintenance: mappedMaintenance,
      expenses: mappedExpenses,
      settings,
    };
  } catch (error) {
    throw sanitizeDbError('getUserBootstrapState', error);
  }
}

export async function updateUserSettings(userId: number, patch: Partial<AppSettings>) {
  try {
    const profilePatch: Partial<typeof profiles.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (patch.managerName !== undefined) profilePatch.fullName = String(patch.managerName);
    if (patch.agencyName !== undefined) profilePatch.agencyName = String(patch.agencyName);
    if (patch.phone !== undefined) profilePatch.phone = String(patch.phone);
    if (patch.email !== undefined) profilePatch.email = String(patch.email);
    if (patch.address !== undefined) profilePatch.address = String(patch.address);
    if (patch.city !== undefined) profilePatch.city = String(patch.city);
    if (patch.niuNumber !== undefined) profilePatch.niuNumber = String(patch.niuNumber);
    if (patch.mode !== undefined) {
      profilePatch.mode = patch.mode === 'bailleur' ? 'bailleur' : 'agence';
    }
    if (patch.defaultDueDay !== undefined) {
      const day = Math.round(Number(patch.defaultDueDay));
      profilePatch.defaultDueDay = Math.max(1, Math.min(28, Number.isFinite(day) ? day : 5));
    }

    await db.update(profiles).set(profilePatch).where(eq(profiles.userId, userId));

    const remPatch: Partial<typeof reminderSettings.$inferInsert> = {
      updatedAt: new Date(),
    };
    let hasRem = false;
    if (patch.reminderJMinus3 !== undefined) {
      remPatch.templateBeforeDue = String(patch.reminderJMinus3);
      hasRem = true;
    }
    if (patch.reminderDayJ !== undefined) {
      remPatch.templateOnDue = String(patch.reminderDayJ);
      hasRem = true;
    }
    if (patch.reminderJPlus5 !== undefined) {
      remPatch.templateOverdue = String(patch.reminderJPlus5);
      hasRem = true;
    }
    if (hasRem) {
      await db
        .update(reminderSettings)
        .set(remPatch)
        .where(eq(reminderSettings.userId, userId));
    }
  } catch (error) {
    throw sanitizeDbError('updateUserSettings', error);
  }
}

export async function saveProperty(
  userId: number,
  input: Omit<Building, 'id'> & { id?: string }
): Promise<Building> {
  try {
    const id = input.id?.trim() || generateId('bld');
    if (input.id) {
      const [updated] = await db
        .update(properties)
        .set({
          name: input.name,
          city: input.city,
          neighborhood: input.neighborhood || '',
          address: input.address || '',
          ownerName: input.ownerName || '',
          ownerPhone: input.ownerPhone || '',
          ownerLocation: input.ownerLocation || '',
          imageUrl: input.imageUrl || '',
          notes: input.notes || '',
        })
        .where(and(eq(properties.id, id), eq(properties.userId, userId)))
        .returning();
      if (!updated) throw new Error('Immeuble introuvable.');
      return {
        id: updated.id,
        name: updated.name,
        city: updated.city,
        neighborhood: updated.neighborhood,
        address: updated.address,
        ownerName: updated.ownerName,
        ownerPhone: updated.ownerPhone || undefined,
        ownerLocation: updated.ownerLocation || undefined,
        imageUrl: updated.imageUrl || undefined,
        notes: updated.notes || undefined,
      };
    }

    const [created] = await db
      .insert(properties)
      .values({
        id,
        userId,
        name: input.name,
        city: input.city,
        neighborhood: input.neighborhood || '',
        address: input.address || '',
        ownerName: input.ownerName || '',
        ownerPhone: input.ownerPhone || '',
        ownerLocation: input.ownerLocation || '',
        imageUrl: input.imageUrl || '',
        notes: input.notes || '',
      })
      .returning();

    return {
      id: created.id,
      name: created.name,
      city: created.city,
      neighborhood: created.neighborhood,
      address: created.address,
      ownerName: created.ownerName,
      ownerPhone: created.ownerPhone || undefined,
      ownerLocation: created.ownerLocation || undefined,
      imageUrl: created.imageUrl || undefined,
      notes: created.notes || undefined,
    };
  } catch (error) {
    if (error instanceof Error && error.message === 'Immeuble introuvable.') throw error;
    throw sanitizeDbError('saveProperty', error);
  }
}

export async function removeProperty(userId: number, propertyId: string) {
  try {
    await db
      .delete(properties)
      .where(and(eq(properties.id, propertyId), eq(properties.userId, userId)));
  } catch (error) {
    throw sanitizeDbError('removeProperty', error);
  }
}

export async function saveUnitRecord(
  userId: number,
  input: Omit<Unit, 'id'> & { id?: string }
): Promise<Unit> {
  try {
    const [ownerProp] = await db
      .select({ id: properties.id })
      .from(properties)
      .where(and(eq(properties.id, input.buildingId), eq(properties.userId, userId)))
      .limit(1);
    if (!ownerProp) throw new Error('Immeuble introuvable.');

    const id = input.id?.trim() || generateId('u');
    if (input.id) {
      const [updated] = await db
        .update(units)
        .set({
          propertyId: input.buildingId,
          unitNumber: input.doorNumber,
          type: input.type,
          monthlyRent: Math.max(0, Math.round(Number(input.monthlyRent) || 0)),
          deposit: Math.max(0, Math.round(Number(input.depositAmount) || 0)),
          status: input.status,
          meterEneo: input.eneoMeterNumber || '',
          meterEneoType: input.eneoMeterType || 'Prépayé',
          meterCamwater: input.camwaterMeterNumber || '',
          meterCamwaterType: input.camwaterMeterType || 'Postpayé',
          notes: input.notes || '',
        })
        .where(and(eq(units.id, id), eq(units.userId, userId)))
        .returning();
      if (!updated) throw new Error('Logement introuvable.');
      return {
        id: updated.id,
        buildingId: updated.propertyId,
        doorNumber: updated.unitNumber,
        type: updated.type as Unit['type'],
        monthlyRent: updated.monthlyRent,
        depositAmount: updated.deposit,
        status: updated.status as Unit['status'],
        eneoMeterNumber: updated.meterEneo,
        eneoMeterType: updated.meterEneoType as Unit['eneoMeterType'],
        camwaterMeterNumber: updated.meterCamwater,
        camwaterMeterType: updated.meterCamwaterType as Unit['camwaterMeterType'],
        notes: updated.notes || undefined,
      };
    }

    const [created] = await db
      .insert(units)
      .values({
        id,
        userId,
        propertyId: input.buildingId,
        unitNumber: input.doorNumber,
        type: input.type,
        monthlyRent: Math.max(0, Math.round(Number(input.monthlyRent) || 0)),
        deposit: Math.max(0, Math.round(Number(input.depositAmount) || 0)),
        status: input.status,
        meterEneo: input.eneoMeterNumber || '',
        meterEneoType: input.eneoMeterType || 'Prépayé',
        meterCamwater: input.camwaterMeterNumber || '',
        meterCamwaterType: input.camwaterMeterType || 'Postpayé',
        notes: input.notes || '',
      })
      .returning();

    return {
      id: created.id,
      buildingId: created.propertyId,
      doorNumber: created.unitNumber,
      type: created.type as Unit['type'],
      monthlyRent: created.monthlyRent,
      depositAmount: created.deposit,
      status: created.status as Unit['status'],
      eneoMeterNumber: created.meterEneo,
      eneoMeterType: created.meterEneoType as Unit['eneoMeterType'],
      camwaterMeterNumber: created.meterCamwater,
      camwaterMeterType: created.meterCamwaterType as Unit['camwaterMeterType'],
      notes: created.notes || undefined,
    };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === 'Immeuble introuvable.' || error.message === 'Logement introuvable.')
    ) {
      throw error;
    }
    throw sanitizeDbError('saveUnitRecord', error);
  }
}

export async function removeUnitRecord(userId: number, unitId: string) {
  try {
    await db
      .update(tenants)
      .set({ active: false, unitId: null })
      .where(and(eq(tenants.unitId, unitId), eq(tenants.userId, userId)));
    await db
      .delete(units)
      .where(and(eq(units.id, unitId), eq(units.userId, userId)));
  } catch (error) {
    throw sanitizeDbError('removeUnitRecord', error);
  }
}

export async function saveTenantRecord(
  userId: number,
  input: Omit<Tenant, 'id'> & { id?: string }
): Promise<Tenant> {
  try {
    let validUnitId: string | null = null;
    if (input.unitId) {
      const [unitRow] = await db
        .select({ id: units.id })
        .from(units)
        .where(and(eq(units.id, input.unitId), eq(units.userId, userId)))
        .limit(1);
      if (!unitRow) throw new Error('Logement introuvable.');
      validUnitId = unitRow.id;
    }

    const result = await db.transaction(async (tx) => {
      if (input.id) {
        const [previous] = await tx
          .select()
          .from(tenants)
          .where(and(eq(tenants.id, input.id), eq(tenants.userId, userId)))
          .limit(1);
        if (!previous) throw new Error('Locataire introuvable.');

        const [updated] = await tx
          .update(tenants)
          .set({
            unitId: validUnitId,
            fullName: input.fullName,
            phone: input.phone || '',
            idType: input.idType === 'Passeport' ? 'Passeport' : 'CNI',
            idNumber: input.idNumber || '',
            emergencyContactName: input.emergencyContactName || '',
            emergencyContactPhone: input.emergencyContactPhone || '',
            leaseStart: input.leaseStartDate || '',
            leaseDurationMonths: Math.max(1, Math.round(Number(input.leaseDurationMonths) || 12)),
            advancePaid: Math.max(0, Math.round(Number(input.advanceMonths) || 0)),
            depositPaid: Math.max(0, Math.round(Number(input.depositPaid) || 0)),
            active: Boolean(input.active),
            notes: input.notes || '',
          })
          .where(and(eq(tenants.id, input.id), eq(tenants.userId, userId)))
          .returning();

        if (previous.unitId && previous.unitId !== validUnitId) {
          await tx
            .update(units)
            .set({ status: 'Vacant' })
            .where(and(eq(units.id, previous.unitId), eq(units.userId, userId)));
        }
        if (validUnitId) {
          await tx
            .update(units)
            .set({ status: updated.active ? 'Occupé' : 'Vacant' })
            .where(and(eq(units.id, validUnitId), eq(units.userId, userId)));
        }
        return updated;
      }

      const [created] = await tx
        .insert(tenants)
        .values({
          id: generateId('ten'),
          userId,
          unitId: validUnitId,
          fullName: input.fullName,
          phone: input.phone || '',
          idType: input.idType === 'Passeport' ? 'Passeport' : 'CNI',
          idNumber: input.idNumber || '',
          emergencyContactName: input.emergencyContactName || '',
          emergencyContactPhone: input.emergencyContactPhone || '',
          leaseStart: input.leaseStartDate || '',
          leaseDurationMonths: Math.max(1, Math.round(Number(input.leaseDurationMonths) || 12)),
          advancePaid: Math.max(0, Math.round(Number(input.advanceMonths) || 0)),
          depositPaid: Math.max(0, Math.round(Number(input.depositPaid) || 0)),
          active: Boolean(input.active),
          notes: input.notes || '',
        })
        .returning();

      if (created.active && validUnitId) {
        await tx
          .update(units)
          .set({ status: 'Occupé' })
          .where(and(eq(units.id, validUnitId), eq(units.userId, userId)));
      }
      return created;
    });

    return {
      id: result.id,
      fullName: result.fullName,
      phone: result.phone,
      idType: result.idType === 'Passeport' ? 'Passeport' : 'CNI',
      idNumber: result.idNumber,
      emergencyContactName: result.emergencyContactName,
      emergencyContactPhone: result.emergencyContactPhone,
      unitId: result.unitId || '',
      leaseStartDate: result.leaseStart,
      leaseDurationMonths: result.leaseDurationMonths,
      advanceMonths: result.advancePaid,
      depositPaid: result.depositPaid,
      active: result.active,
      notes: result.notes || undefined,
    };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === 'Logement introuvable.' || error.message === 'Locataire introuvable.')
    ) {
      throw error;
    }
    throw sanitizeDbError('saveTenantRecord', error);
  }
}

export async function removeTenantRecord(userId: number, tenantId: string) {
  try {
    await db.transaction(async (tx) => {
      const [target] = await tx
        .select()
        .from(tenants)
        .where(and(eq(tenants.id, tenantId), eq(tenants.userId, userId)))
        .limit(1);
      if (!target) return;

      await tx
        .delete(tenants)
        .where(and(eq(tenants.id, tenantId), eq(tenants.userId, userId)));

      if (target.unitId && target.active) {
        await tx
          .update(units)
          .set({ status: 'Vacant' })
          .where(and(eq(units.id, target.unitId), eq(units.userId, userId)));
      }
    });
  } catch (error) {
    throw sanitizeDbError('removeTenantRecord', error);
  }
}

export async function createCommunicationRecord(
  userId: number,
  input: Omit<CommunicationLog, 'id'>
): Promise<CommunicationLog> {
  try {
    const [tenantRow] = await db
      .select({ id: tenants.id })
      .from(tenants)
      .where(and(eq(tenants.id, input.tenantId), eq(tenants.userId, userId)))
      .limit(1);
    if (!tenantRow) throw new Error('Locataire introuvable.');

    const [created] = await db
      .insert(communications)
      .values({
        id: generateId('com'),
        userId,
        tenantId: input.tenantId,
        date: input.date,
        channel: input.channel,
        summary: input.summary,
      })
      .returning();

    return {
      id: created.id,
      tenantId: created.tenantId,
      date: created.date,
      channel: created.channel as CommunicationLog['channel'],
      summary: created.summary,
    };
  } catch (error) {
    if (error instanceof Error && error.message === 'Locataire introuvable.') throw error;
    throw sanitizeDbError('createCommunicationRecord', error);
  }
}

export async function createPaymentRecord(
  userId: number,
  input: {
    tenantId: string;
    period: string;
    amountPaid: number;
    paymentDate: string;
    method: Payment['method'];
    reference: string;
    notes?: string;
  }
): Promise<Payment> {
  try {
    const amountPaid = Math.round(Number(input.amountPaid));
    if (!Number.isFinite(amountPaid) || amountPaid < 1) {
      throw new Error('Le montant payé doit être supérieur à 0 FCFA.');
    }

    const created = await db.transaction(async (tx) => {
      const [tenant] = await tx
        .select()
        .from(tenants)
        .where(and(eq(tenants.id, input.tenantId), eq(tenants.userId, userId)))
        .limit(1);
      if (!tenant || !tenant.unitId) {
        throw new Error('Locataire ou logement introuvable.');
      }

      const [unit] = await tx
        .select()
        .from(units)
        .where(and(eq(units.id, tenant.unitId), eq(units.userId, userId)))
        .limit(1);
      if (!unit) {
        throw new Error('Logement introuvable.');
      }

      const periodExisting = await tx
        .select({
          tenantId: payments.tenantId,
          amountPaid: payments.amountPaid,
        })
        .from(payments)
        .where(and(eq(payments.userId, userId), eq(payments.periodMonth, input.period)));

      const alreadyPaidThisPeriod = periodExisting
        .filter((p) => p.tenantId === tenant.id)
        .reduce((sum, p) => sum + p.amountPaid, 0);

      const status: Payment['status'] =
        alreadyPaidThisPeriod + amountPaid >= unit.monthlyRent ? 'Payé' : 'Partiel';

      const receiptNumber = generateReceiptNumber(input.period, periodExisting.length);
      const refClean =
        input.reference.trim() ||
        `${input.method.slice(0, 2).toUpperCase()}-${Date.now().toString().slice(-6)}`;

      const [row] = await tx
        .insert(payments)
        .values({
          id: generateId('pay'),
          userId,
          receiptNumber,
          tenantId: tenant.id,
          unitId: unit.id,
          propertyId: unit.propertyId,
          periodMonth: input.period,
          expectedAmount: unit.monthlyRent,
          amountPaid,
          paymentMethod: input.method,
          transactionRef: refClean,
          status,
          paidAt: input.paymentDate,
          notes: input.notes || '',
        })
        .returning();

      return row;
    });

    return {
      id: created.id,
      receiptNumber: created.receiptNumber,
      tenantId: created.tenantId,
      unitId: created.unitId || '',
      buildingId: created.propertyId || '',
      period: created.periodMonth,
      expectedAmount: created.expectedAmount,
      amountPaid: created.amountPaid,
      paymentDate: created.paidAt,
      method: created.paymentMethod as Payment['method'],
      reference: created.transactionRef,
      status: created.status === 'Partiel' ? 'Partiel' : 'Payé',
      notes: created.notes || undefined,
    };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('introuvable') || error.message.includes('supérieur à 0'))
    ) {
      throw error;
    }
    throw sanitizeDbError('createPaymentRecord', error);
  }
}

export async function removePaymentRecord(userId: number, paymentId: string) {
  try {
    await db
      .delete(payments)
      .where(and(eq(payments.id, paymentId), eq(payments.userId, userId)));
  } catch (error) {
    throw sanitizeDbError('removePaymentRecord', error);
  }
}

export async function saveMaintenanceRecord(
  userId: number,
  input: Omit<MaintenanceTicket, 'id'> & { id?: string }
): Promise<MaintenanceTicket> {
  try {
    const [prop] = await db
      .select({ id: properties.id })
      .from(properties)
      .where(and(eq(properties.id, input.buildingId), eq(properties.userId, userId)))
      .limit(1);
    if (!prop) throw new Error('Immeuble introuvable.');

    const id = input.id?.trim() || generateId('mnt');
    if (input.id) {
      const [updated] = await db
        .update(maintenanceTickets)
        .set({
          propertyId: input.buildingId,
          unitId: input.unitId || '',
          title: input.title,
          category: input.category,
          priority: input.priority,
          status: input.status,
          cost: Math.max(0, Math.round(Number(input.cost) || 0)),
          reportedDate: input.reportedDate,
          resolvedDate: input.resolvedDate || '',
          vendorName: input.vendorName || '',
          notes: input.notes || '',
        })
        .where(and(eq(maintenanceTickets.id, id), eq(maintenanceTickets.userId, userId)))
        .returning();
      if (!updated) throw new Error('Ticket introuvable.');
      return {
        id: updated.id,
        buildingId: updated.propertyId,
        unitId: updated.unitId,
        title: updated.title,
        category: updated.category as MaintenanceTicket['category'],
        priority: updated.priority === 'Urgente' ? 'Urgente' : 'Normale',
        status: updated.status as MaintenanceTicket['status'],
        cost: updated.cost,
        reportedDate: updated.reportedDate,
        resolvedDate: updated.resolvedDate || undefined,
        vendorName: updated.vendorName || undefined,
        notes: updated.notes || undefined,
      };
    }

    const [created] = await db
      .insert(maintenanceTickets)
      .values({
        id,
        userId,
        propertyId: input.buildingId,
        unitId: input.unitId || '',
        title: input.title,
        category: input.category,
        priority: input.priority,
        status: input.status,
        cost: Math.max(0, Math.round(Number(input.cost) || 0)),
        reportedDate: input.reportedDate,
        resolvedDate: input.resolvedDate || '',
        vendorName: input.vendorName || '',
        notes: input.notes || '',
      })
      .returning();

    return {
      id: created.id,
      buildingId: created.propertyId,
      unitId: created.unitId,
      title: created.title,
      category: created.category as MaintenanceTicket['category'],
      priority: created.priority === 'Urgente' ? 'Urgente' : 'Normale',
      status: created.status as MaintenanceTicket['status'],
      cost: created.cost,
      reportedDate: created.reportedDate,
      resolvedDate: created.resolvedDate || undefined,
      vendorName: created.vendorName || undefined,
      notes: created.notes || undefined,
    };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === 'Immeuble introuvable.' || error.message === 'Ticket introuvable.')
    ) {
      throw error;
    }
    throw sanitizeDbError('saveMaintenanceRecord', error);
  }
}

export async function removeMaintenanceRecord(userId: number, ticketId: string) {
  try {
    await db
      .delete(maintenanceTickets)
      .where(and(eq(maintenanceTickets.id, ticketId), eq(maintenanceTickets.userId, userId)));
  } catch (error) {
    throw sanitizeDbError('removeMaintenanceRecord', error);
  }
}

export async function saveExpenseRecord(
  userId: number,
  input: Omit<Expense, 'id'> & { id?: string }
): Promise<Expense> {
  try {
    const [prop] = await db
      .select({ id: properties.id })
      .from(properties)
      .where(and(eq(properties.id, input.buildingId), eq(properties.userId, userId)))
      .limit(1);
    if (!prop) throw new Error('Immeuble introuvable.');

    const id = input.id?.trim() || generateId('exp');
    if (input.id) {
      const [updated] = await db
        .update(expenses)
        .set({
          propertyId: input.buildingId,
          category: input.category,
          description: input.label,
          amount: Math.max(0, Math.round(Number(input.amount) || 0)),
          expenseDate: input.date,
          period: input.period,
          reference: input.reference || '',
        })
        .where(and(eq(expenses.id, id), eq(expenses.userId, userId)))
        .returning();
      if (!updated) throw new Error('Dépense introuvable.');
      return {
        id: updated.id,
        buildingId: updated.propertyId,
        category: updated.category as Expense['category'],
        label: updated.description,
        amount: updated.amount,
        date: updated.expenseDate,
        period: updated.period,
        reference: updated.reference || undefined,
      };
    }

    const [created] = await db
      .insert(expenses)
      .values({
        id,
        userId,
        propertyId: input.buildingId,
        unitId: '',
        category: input.category,
        description: input.label,
        amount: Math.max(0, Math.round(Number(input.amount) || 0)),
        status: 'Payé',
        expenseDate: input.date,
        period: input.period,
        reference: input.reference || '',
      })
      .returning();

    return {
      id: created.id,
      buildingId: created.propertyId,
      category: created.category as Expense['category'],
      label: created.description,
      amount: created.amount,
      date: created.expenseDate,
      period: created.period,
      reference: created.reference || undefined,
    };
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message === 'Immeuble introuvable.' || error.message === 'Dépense introuvable.')
    ) {
      throw error;
    }
    throw sanitizeDbError('saveExpenseRecord', error);
  }
}

export async function removeExpenseRecord(userId: number, expenseId: string) {
  try {
    await db
      .delete(expenses)
      .where(and(eq(expenses.id, expenseId), eq(expenses.userId, userId)));
  } catch (error) {
    throw sanitizeDbError('removeExpenseRecord', error);
  }
}

export async function clearAllUserData(userId: number) {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(communications).where(eq(communications.userId, userId));
      await tx.delete(payments).where(eq(payments.userId, userId));
      await tx.delete(maintenanceTickets).where(eq(maintenanceTickets.userId, userId));
      await tx.delete(expenses).where(eq(expenses.userId, userId));
      await tx.delete(tenants).where(eq(tenants.userId, userId));
      await tx.delete(units).where(eq(units.userId, userId));
      await tx.delete(properties).where(eq(properties.userId, userId));
    });
  } catch (error) {
    throw sanitizeDbError('clearAllUserData', error);
  }
}

export async function replaceAllUserData(userId: number, payload: AppState) {
  try {
    await db.transaction(async (tx) => {
      await tx.delete(communications).where(eq(communications.userId, userId));
      await tx.delete(payments).where(eq(payments.userId, userId));
      await tx.delete(maintenanceTickets).where(eq(maintenanceTickets.userId, userId));
      await tx.delete(expenses).where(eq(expenses.userId, userId));
      await tx.delete(tenants).where(eq(tenants.userId, userId));
      await tx.delete(units).where(eq(units.userId, userId));
      await tx.delete(properties).where(eq(properties.userId, userId));

      const propIdMap = new Map<string, string>();
      const unitIdMap = new Map<string, string>();
      const tenantIdMap = new Map<string, string>();

      for (const b of payload.buildings || []) {
        const newId = generateId('bld');
        propIdMap.set(b.id, newId);
        await tx.insert(properties).values({
          id: newId,
          userId,
          name: b.name,
          city: b.city,
          neighborhood: b.neighborhood || '',
          address: b.address || '',
          ownerName: b.ownerName || '',
          ownerPhone: b.ownerPhone || '',
          ownerLocation: b.ownerLocation || '',
          imageUrl: b.imageUrl || '',
          notes: b.notes || '',
        });
      }

      for (const u of payload.units || []) {
        const mappedPropId = propIdMap.get(u.buildingId);
        if (!mappedPropId) continue;
        const newId = generateId('u');
        unitIdMap.set(u.id, newId);
        await tx.insert(units).values({
          id: newId,
          userId,
          propertyId: mappedPropId,
          unitNumber: u.doorNumber,
          type: u.type,
          monthlyRent: Math.max(0, Math.round(Number(u.monthlyRent) || 0)),
          deposit: Math.max(0, Math.round(Number(u.depositAmount) || 0)),
          status: u.status,
          meterEneo: u.eneoMeterNumber || '',
          meterEneoType: u.eneoMeterType || 'Prépayé',
          meterCamwater: u.camwaterMeterNumber || '',
          meterCamwaterType: u.camwaterMeterType || 'Postpayé',
          notes: u.notes || '',
        });
      }

      for (const t of payload.tenants || []) {
        const mappedUnitId = unitIdMap.get(t.unitId) || null;
        const newId = generateId('ten');
        tenantIdMap.set(t.id, newId);
        await tx.insert(tenants).values({
          id: newId,
          userId,
          unitId: mappedUnitId,
          fullName: t.fullName,
          phone: t.phone || '',
          idType: t.idType === 'Passeport' ? 'Passeport' : 'CNI',
          idNumber: t.idNumber || '',
          emergencyContactName: t.emergencyContactName || '',
          emergencyContactPhone: t.emergencyContactPhone || '',
          leaseStart: t.leaseStartDate || '',
          leaseDurationMonths: Math.max(1, Math.round(Number(t.leaseDurationMonths) || 12)),
          advancePaid: Math.max(0, Math.round(Number(t.advanceMonths) || 0)),
          depositPaid: Math.max(0, Math.round(Number(t.depositPaid) || 0)),
          active: Boolean(t.active),
          notes: t.notes || '',
        });
      }

      for (const c of payload.communications || []) {
        const mappedTenantId = tenantIdMap.get(c.tenantId);
        if (!mappedTenantId) continue;
        await tx.insert(communications).values({
          id: generateId('com'),
          userId,
          tenantId: mappedTenantId,
          date: c.date,
          channel: c.channel,
          summary: c.summary,
        });
      }

      for (const p of payload.payments || []) {
        const mappedTenantId = tenantIdMap.get(p.tenantId);
        if (!mappedTenantId) continue;
        await tx.insert(payments).values({
          id: generateId('pay'),
          userId,
          receiptNumber: p.receiptNumber,
          tenantId: mappedTenantId,
          unitId: unitIdMap.get(p.unitId) || null,
          propertyId: propIdMap.get(p.buildingId) || null,
          periodMonth: p.period,
          expectedAmount: Math.max(0, Math.round(Number(p.expectedAmount) || 0)),
          amountPaid: Math.max(1, Math.round(Number(p.amountPaid) || 1)),
          paymentMethod: p.method,
          transactionRef: p.reference || '',
          status: p.status === 'Partiel' ? 'Partiel' : 'Payé',
          paidAt: p.paymentDate,
          notes: p.notes || '',
        });
      }

      for (const m of payload.maintenance || []) {
        const mappedPropId = propIdMap.get(m.buildingId);
        if (!mappedPropId) continue;
        await tx.insert(maintenanceTickets).values({
          id: generateId('mnt'),
          userId,
          propertyId: mappedPropId,
          unitId: unitIdMap.get(m.unitId) || '',
          title: m.title,
          category: m.category,
          priority: m.priority,
          status: m.status,
          cost: Math.max(0, Math.round(Number(m.cost) || 0)),
          reportedDate: m.reportedDate,
          resolvedDate: m.resolvedDate || '',
          vendorName: m.vendorName || '',
          notes: m.notes || '',
        });
      }

      for (const e of payload.expenses || []) {
        const mappedPropId = propIdMap.get(e.buildingId);
        if (!mappedPropId) continue;
        await tx.insert(expenses).values({
          id: generateId('exp'),
          userId,
          propertyId: mappedPropId,
          unitId: '',
          category: e.category,
          description: e.label,
          amount: Math.max(0, Math.round(Number(e.amount) || 0)),
          status: 'Payé',
          expenseDate: e.date,
          period: e.period,
          reference: e.reference || '',
        });
      }
    });

    if (payload.settings) {
      await updateUserSettings(userId, payload.settings);
    }
  } catch (error) {
    throw sanitizeDbError('replaceAllUserData', error);
  }
}
