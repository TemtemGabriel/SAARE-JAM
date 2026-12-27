import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  clearAllUserData,
  createCommunicationRecord,
  createPaymentRecord,
  ensureUserAccount,
  getUserBootstrapState,
  removeExpenseRecord,
  removeMaintenanceRecord,
  removePaymentRecord,
  removeProperty,
  removeTenantRecord,
  removeUnitRecord,
  replaceAllUserData,
  saveExpenseRecord,
  saveMaintenanceRecord,
  saveProperty,
  saveTenantRecord,
  saveUnitRecord,
  updateUserSettings,
} from './src/db/repository.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env['PORT'] || 3000);

async function resolveDbUser(req: AuthRequest) {
  const decoded = req.user!;
  return ensureUserAccount(
    decoded.uid,
    decoded.email ?? '',
    decoded.name ?? '',
    decoded.phone_number ?? ''
  );
}

function handleRouteError(res: express.Response, context: string, error: unknown) {
  console.error(`[API] ${context}:`, error);
  if (
    error instanceof Error &&
    (error.message.includes('introuvable') || error.message.includes('supérieur à 0'))
  ) {
    res.status(400).json({ error: error.message });
    return;
  }
  res.status(500).json({ error: 'Une erreur serveur est survenue. Veuillez réessayer.' });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Health check (does not query DB eagerly)
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Bootstrap authenticated user's complete workspace state
  app.get('/api/bootstrap', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      const state = await getUserBootstrapState(dbUser.id);
      res.json({ state });
    } catch (error) {
      handleRouteError(res, 'GET /api/bootstrap', error);
    }
  });

  // Profile & Reminder Settings
  app.put('/api/profile', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      await updateUserSettings(dbUser.id, req.body ?? {});
      const state = await getUserBootstrapState(dbUser.id);
      res.json({ settings: state.settings });
    } catch (error) {
      handleRouteError(res, 'PUT /api/profile', error);
    }
  });

  // Properties (Buildings)
  app.post('/api/properties', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      if (!req.body?.name || !req.body?.city) {
        res.status(400).json({ error: 'Le nom et la ville de l’immeuble sont obligatoires.' });
        return;
      }
      const created = await saveProperty(dbUser.id, { ...req.body, id: undefined });
      res.status(201).json({ property: created });
    } catch (error) {
      handleRouteError(res, 'POST /api/properties', error);
    }
  });

  app.put('/api/properties/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      const updated = await saveProperty(dbUser.id, { ...req.body, id: req.params.id });
      res.json({ property: updated });
    } catch (error) {
      handleRouteError(res, 'PUT /api/properties/:id', error);
    }
  });

  app.delete('/api/properties/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      await removeProperty(dbUser.id, req.params.id);
      res.json({ ok: true });
    } catch (error) {
      handleRouteError(res, 'DELETE /api/properties/:id', error);
    }
  });

  // Units
  app.post('/api/units', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      if (!req.body?.buildingId || !req.body?.doorNumber) {
        res.status(400).json({ error: 'L’immeuble et le numéro de porte sont obligatoires.' });
        return;
      }
      const created = await saveUnitRecord(dbUser.id, { ...req.body, id: undefined });
      res.status(201).json({ unit: created });
    } catch (error) {
      handleRouteError(res, 'POST /api/units', error);
    }
  });

  app.put('/api/units/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      const updated = await saveUnitRecord(dbUser.id, { ...req.body, id: req.params.id });
      res.json({ unit: updated });
    } catch (error) {
      handleRouteError(res, 'PUT /api/units/:id', error);
    }
  });

  app.delete('/api/units/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      await removeUnitRecord(dbUser.id, req.params.id);
      res.json({ ok: true });
    } catch (error) {
      handleRouteError(res, 'DELETE /api/units/:id', error);
    }
  });

  // Tenants
  app.post('/api/tenants', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      if (!req.body?.fullName) {
        res.status(400).json({ error: 'Le nom complet du locataire est obligatoire.' });
        return;
      }
      const created = await saveTenantRecord(dbUser.id, { ...req.body, id: undefined });
      res.status(201).json({ tenant: created });
    } catch (error) {
      handleRouteError(res, 'POST /api/tenants', error);
    }
  });

  app.put('/api/tenants/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      const updated = await saveTenantRecord(dbUser.id, { ...req.body, id: req.params.id });
      res.json({ tenant: updated });
    } catch (error) {
      handleRouteError(res, 'PUT /api/tenants/:id', error);
    }
  });

  app.delete('/api/tenants/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      await removeTenantRecord(dbUser.id, req.params.id);
      res.json({ ok: true });
    } catch (error) {
      handleRouteError(res, 'DELETE /api/tenants/:id', error);
    }
  });

  // Communications
  app.post('/api/communications', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      const created = await createCommunicationRecord(dbUser.id, req.body);
      res.status(201).json({ communication: created });
    } catch (error) {
      handleRouteError(res, 'POST /api/communications', error);
    }
  });

  // Payments
  app.post('/api/payments', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      if (!req.body?.tenantId || !req.body?.period) {
        res.status(400).json({ error: 'Le locataire et la période sont obligatoires.' });
        return;
      }
      const created = await createPaymentRecord(dbUser.id, req.body);
      res.status(201).json({ payment: created });
    } catch (error) {
      handleRouteError(res, 'POST /api/payments', error);
    }
  });

  app.delete('/api/payments/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      await removePaymentRecord(dbUser.id, req.params.id);
      res.json({ ok: true });
    } catch (error) {
      handleRouteError(res, 'DELETE /api/payments/:id', error);
    }
  });

  // Maintenance Tickets
  app.post('/api/maintenance', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      if (!req.body?.buildingId || !req.body?.title) {
        res.status(400).json({ error: 'L’immeuble et le titre du ticket sont obligatoires.' });
        return;
      }
      const created = await saveMaintenanceRecord(dbUser.id, { ...req.body, id: undefined });
      res.status(201).json({ ticket: created });
    } catch (error) {
      handleRouteError(res, 'POST /api/maintenance', error);
    }
  });

  app.put('/api/maintenance/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      const updated = await saveMaintenanceRecord(dbUser.id, {
        ...req.body,
        id: req.params.id,
      });
      res.json({ ticket: updated });
    } catch (error) {
      handleRouteError(res, 'PUT /api/maintenance/:id', error);
    }
  });

  app.delete('/api/maintenance/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      await removeMaintenanceRecord(dbUser.id, req.params.id);
      res.json({ ok: true });
    } catch (error) {
      handleRouteError(res, 'DELETE /api/maintenance/:id', error);
    }
  });

  // Expenses
  app.post('/api/expenses', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      if (!req.body?.buildingId || !req.body?.label) {
        res.status(400).json({ error: 'L’immeuble et le libellé de la dépense sont obligatoires.' });
        return;
      }
      const created = await saveExpenseRecord(dbUser.id, { ...req.body, id: undefined });
      res.status(201).json({ expense: created });
    } catch (error) {
      handleRouteError(res, 'POST /api/expenses', error);
    }
  });

  app.put('/api/expenses/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      const updated = await saveExpenseRecord(dbUser.id, { ...req.body, id: req.params.id });
      res.json({ expense: updated });
    } catch (error) {
      handleRouteError(res, 'PUT /api/expenses/:id', error);
    }
  });

  app.delete('/api/expenses/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      await removeExpenseRecord(dbUser.id, req.params.id);
      res.json({ ok: true });
    } catch (error) {
      handleRouteError(res, 'DELETE /api/expenses/:id', error);
    }
  });

  // Import JSON backup / Reset account domain data
  app.post('/api/import', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      if (!req.body || !Array.isArray(req.body.buildings) || !Array.isArray(req.body.units)) {
        res.status(400).json({ error: 'Fichier de sauvegarde invalide.' });
        return;
      }
      await replaceAllUserData(dbUser.id, req.body);
      const state = await getUserBootstrapState(dbUser.id);
      res.json({ state });
    } catch (error) {
      handleRouteError(res, 'POST /api/import', error);
    }
  });

  app.delete('/api/reset', requireAuth, async (req: AuthRequest, res) => {
    try {
      const dbUser = await resolveDbUser(req);
      await clearAllUserData(dbUser.id);
      const state = await getUserBootstrapState(dbUser.id);
      res.json({ state });
    } catch (error) {
      handleRouteError(res, 'DELETE /api/reset', error);
    }
  });

  // Return JSON 404 for unknown API paths (never serve index.html)
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Point de terminaison introuvable.' });
  });

  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SAARE JAM server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
