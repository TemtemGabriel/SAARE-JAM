import type { AppState } from '../types';

const baseSettings: AppState['settings'] = {
  mode: 'agence',
  agencyName: 'SAARE JAM',
  managerName: '',
  phone: '',
  email: '',
  address: '',
  city: 'Douala',
  niuNumber: '',
  defaultDueDay: 5,
  reminderJMinus3:
    'Bonjour {nom}, petit rappel amical : votre loyer du mois de {periode} pour le logement {logement} ({immeuble}) d\'un montant de {montant} arrive à échéance le {echeance}. Règlement possible par MTN MoMo, Orange Money ou virement. Merci — {agence}.',
  reminderDayJ:
    'Bonjour {nom}, le loyer de {periode} pour {logement} ({immeuble}), d\'un montant de {montant}, est exigible aujourd\'hui. Dès que le règlement est effectué, merci de nous transmettre la référence pour recevoir votre quittance numérique. {agence}.',
  reminderJPlus5:
    'Bonjour {nom}, sauf erreur de notre part, votre loyer de {periode} pour le logement {logement} ({immeuble}) reste en attente de règlement pour un montant dû de {montant}. Merci de bien vouloir régulariser au plus vite ou de nous contacter afin de convenir d\'un délai. Cordialement, {agence}.',
};

export const INITIAL_STATE: AppState = {
  buildings: [],
  units: [],
  tenants: [],
  communications: [],
  payments: [],
  maintenance: [],
  expenses: [],
  settings: baseSettings,
};
