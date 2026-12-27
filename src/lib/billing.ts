export type SubscriptionPlanId = 'trial' | 'bailleur' | 'agence';
export type BillingCycle = 'monthly' | 'annual';
export type PaymentGatewayId = 'cinetpay' | 'campay' | 'notchpay';

export interface SubscriptionPlan {
  id: SubscriptionPlanId;
  name: string;
  tagline: string;
  monthlyPriceFCFA: number;
  annualPriceFCFA: number;
  periodLabel: string;
  recommended?: boolean;
  ctaLabel: string;
  limits: string;
  features: string[];
}

export interface PaymentGatewayOption {
  id: PaymentGatewayId;
  name: string;
  subtitle: string;
  channels: string;
}

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'trial',
    name: 'Essai gratuit',
    tagline: 'Pour tester SAARE JAM sur vos premiers logements sans engagement.',
    monthlyPriceFCFA: 0,
    annualPriceFCFA: 0,
    periodLabel: '14 jours complets',
    ctaLabel: 'Commencer l’essai',
    limits: 'Jusqu’à 2 immeubles · 10 logements',
    features: [
      'Suivi des loyers et paiements partiels en FCFA',
      'Quittances PDF avec votre logo SAARE JAM',
      'Modèles de relances WhatsApp prêts à l’emploi',
      'Aucune carte bancaire ni Mobile Money requis',
    ],
  },
  {
    id: 'bailleur',
    name: 'Pack Bailleur',
    tagline: 'Idéal pour les propriétaires particuliers gérant un ou plusieurs immeubles.',
    monthlyPriceFCFA: 5000,
    annualPriceFCFA: 50000,
    periodLabel: 'par mois',
    recommended: true,
    ctaLabel: 'Choisir Pack Bailleur',
    limits: 'Jusqu’à 5 immeubles · Logements illimités',
    features: [
      'Toutes les fonctionnalités de l’essai gratuit',
      'Suivi des compteurs Eneo et Camwater par porte',
      'Historique des dépenses et tickets de maintenance',
      'Rapport mensuel PDF de revenu net (vue Diaspora)',
    ],
  },
  {
    id: 'agence',
    name: 'Pack Agence',
    tagline: 'Conçu pour les agences immobilières et gestionnaires multi-propriétaires.',
    monthlyPriceFCFA: 15000,
    annualPriceFCFA: 150000,
    periodLabel: 'par mois',
    ctaLabel: 'Choisir Pack Agence',
    limits: 'Immeubles & propriétaires illimités',
    features: [
      'Toutes les fonctionnalités du Pack Bailleur',
      'Ventilation financière par immeuble et propriétaire',
      'Export et restauration complète des archives JSON',
      'Assistance prioritaire via WhatsApp',
    ],
  },
];

export const PAYMENT_GATEWAYS: PaymentGatewayOption[] = [
  {
    id: 'cinetpay',
    name: 'CinetPay',
    subtitle: 'Agrégateur Afrique Centrale & Ouest',
    channels: 'MTN MoMo · Orange Money · Carte bancaire',
  },
  {
    id: 'campay',
    name: 'Campay',
    subtitle: 'Paiements Mobile Money Cameroun',
    channels: 'MTN MoMo · Orange Money',
  },
  {
    id: 'notchpay',
    name: 'Notch Pay',
    subtitle: 'API moderne Cameroun & diaspora',
    channels: 'MTN MoMo · Orange Money · Visa / Mastercard',
  },
];

export interface CheckoutRequestPayload {
  planId: SubscriptionPlanId;
  cycle: BillingCycle;
  gateway: PaymentGatewayId;
  phone: string;
}

export function getPlanDisplayPrice(plan: SubscriptionPlan, cycle: BillingCycle): number {
  return cycle === 'annual' ? plan.annualPriceFCFA : plan.monthlyPriceFCFA;
}

export function buildCheckoutEndpointPayload(payload: CheckoutRequestPayload) {
  const plan = SUBSCRIPTION_PLANS.find((p) => p.id === payload.planId);
  const amountXAF = plan ? getPlanDisplayPrice(plan, payload.cycle) : 0;
  return {
    provider: payload.gateway,
    plan_id: payload.planId,
    billing_cycle: payload.cycle,
    amount: amountXAF,
    currency: 'XAF',
    customer_phone: payload.phone.trim(),
  };
}
