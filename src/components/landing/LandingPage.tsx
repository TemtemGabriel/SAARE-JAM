import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  FileText,
  Gauge,
  MessageCircle,
  ShieldCheck,
  Smartphone,
  Wrench,
} from 'lucide-react';
import { BrandMark } from '../layout/AppShell';
import { Modal } from '../ui/Modal';
import {
  PAYMENT_GATEWAYS,
  SUBSCRIPTION_PLANS,
  getPlanDisplayPrice,
  type BillingCycle,
  type PaymentGatewayId,
  type SubscriptionPlan,
} from '../../lib/billing';
import { formatFCFA } from '../../utils/format';

interface LandingPageProps {
  onOpenAuth: (mode: 'login' | 'register', selectedPlan?: SubscriptionPlan) => void;
}

const HERO_IMAGE = '/src/assets/images/building_yaounde_bastos_1798287453259.jpg';
const SECONDARY_IMAGE = '/src/assets/images/building_douala_palmiers_1798287452253.jpg';

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenAuth }) => {
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const [checkoutPlan, setCheckoutPlan] = useState<SubscriptionPlan | null>(null);
  const [selectedGateway, setSelectedGateway] = useState<PaymentGatewayId>('cinetpay');
  const [checkoutPhone, setCheckoutPhone] = useState('+237 ');
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);

  const handlePlanClick = (plan: SubscriptionPlan) => {
    if (plan.id === 'trial') {
      onOpenAuth('register', plan);
      return;
    }
    setCheckoutNotice(null);
    setCheckoutPlan(plan);
  };

  const handlePrepareCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutPlan) return;
    const gw = PAYMENT_GATEWAYS.find((g) => g.id === selectedGateway);
    const amount = getPlanDisplayPrice(checkoutPlan, cycle);
    setCheckoutNotice(
      `Demande préparée pour ${checkoutPlan.name} (${formatFCFA(amount)}) via ${gw?.name ?? selectedGateway}. La validation automatique sera active dès la configuration des clés marchandes sur le serveur. Créez votre compte pour profiter dès maintenant des 14 jours d’essai gratuit.`
    );
  };

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      {/* Top Bar — 3 clean zones */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-[1200px] mx-auto px-5 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand */}
          <a
            href="#accueil"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <BrandMark variant="emblem" className="w-8 h-8" />
            <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              SAARE JAM
            </span>
          </a>

          {/* Zone 2: Clean single-line navigation links */}
          <nav
            aria-label="Navigation principale"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => scrollTo('fonctionnalites')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Fonctionnalités
            </button>
            <button
              type="button"
              onClick={() => scrollTo('etapes')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Fonctionnement
            </button>
            <button
              type="button"
              onClick={() => scrollTo('abonnements')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Abonnements
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Connexion
            </button>
          </nav>

          {/* Zone 3: 1 primary CTA */}
          <button
            type="button"
            onClick={() => onOpenAuth('register', SUBSCRIPTION_PLANS[0])}
            className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Essai gratuit
          </button>
        </div>
      </header>

      <main id="accueil" className="flex-1">
        {/* Hero Split */}
        <section className="max-w-[1200px] mx-auto px-5 lg:px-8 pt-10 pb-12 lg:pt-16 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <p className="text-xs font-semibold text-[#0F766E] tracking-wide">
                Gestion immobilière · Cameroun & Diaspora
              </p>
              <h1 className="text-[clamp(2.15rem,4vw,3.4rem)] font-bold tracking-tight text-slate-900 leading-[1.08] [text-wrap:balance]">
                Encaissez vos loyers sans cahier papier.
              </h1>
              <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-[54ch]">
                Suivez vos immeubles, locataires, compteurs Eneo / Camwater, paiements partiels en FCFA et dépenses depuis une seule application installable sur téléphone. Envoyez vos quittances PDF et relances WhatsApp en un clic.
              </p>
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenAuth('register', SUBSCRIPTION_PLANS[0])}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer min-h-[44px]"
                >
                  Démarrer l’essai gratuit (14 jours)
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollTo('abonnements')}
                  className="text-sm font-semibold text-slate-700 hover:text-[#0F766E] transition-colors whitespace-nowrap cursor-pointer py-2"
                >
                  Voir les abonnements
                </button>
              </div>
              <p className="text-xs text-slate-500">
                Aucun moyen de paiement requis · Compatible Android, iPhone et ordinateur
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-72 sm:h-96 lg:h-full lg:min-h-[420px] rounded-2xl overflow-hidden bg-slate-200 border border-slate-200">
                <img
                  src={HERO_IMAGE}
                  alt="Immeuble résidentiel moderne géré avec SAARE JAM au Cameroun"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-slate-950/75 via-slate-950/35 to-transparent flex items-end p-5">
                  <div className="text-white">
                    <div className="text-sm font-semibold">
                      Centralisez tout votre patrimoine
                    </div>
                    <div className="text-xs text-slate-200 mt-0.5">
                      Loyers FCFA · Quittances PDF · Rapports mensuels diaspora
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 4-column quiet value strip */}
          <div className="mt-12 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
                14 jours
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Essai gratuit complet sans engagement
              </div>
            </div>
            <div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900">
                FCFA (XAF)
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Calcul automatique des acomptes et soldes
              </div>
            </div>
            <div>
              <div className="text-lg font-bold text-slate-900">
                WhatsApp & PDF
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Quittances avec votre logo en un clic
              </div>
            </div>
            <div>
              <div className="text-lg font-bold text-slate-900">
                PWA installable
              </div>
              <div className="text-xs text-slate-500 mt-1">
                Accès rapide sur Android et iPhone
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities — Asymmetric Bento Grid */}
        <section
          id="fonctionnalites"
          className="bg-white border-y border-slate-200 py-16 lg:py-20 scroll-mt-16"
        >
          <div className="max-w-[1200px] mx-auto px-5 lg:px-8 space-y-10">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-semibold text-[#D97706]">Fonctionnalités</p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                Pensé pour la gestion locative réelle au Cameroun.
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Marquee wide card 1 */}
              <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-[#F8FAFC] overflow-hidden grid grid-cols-1 sm:grid-cols-5">
                <div className="sm:col-span-3 p-6 sm:p-7 flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#0F766E]">
                      <FileText className="w-4 h-4" />
                      <span>01. Loyers & quittances PDF</span>
                    </div>
                    <h3 className="text-lg font-bold text-slate-900">
                      Suivez chaque versement, même partiel
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Enregistrez vos encaissements MTN MoMo, Orange Money, espèces ou virement bancaire avec référence de transaction. SAARE JAM calcule le solde restant et génère instantanément une quittance PDF prête à envoyer.
                    </p>
                  </div>
                  <p className="text-xs text-slate-500">
                    Paiements complets ou acomptes libres · Numérotation automatique
                  </p>
                </div>
                <div className="sm:col-span-2 h-48 sm:h-auto bg-slate-200">
                  <img
                    src={SECONDARY_IMAGE}
                    alt="Immeuble résidentiel à Douala"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              {/* Card 2 */}
              <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 sm:p-7 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#0F766E]">
                    <Gauge className="w-4 h-4" />
                    <span>02. Immeubles & compteurs</span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Eneo & Camwater par logement
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Classez chaque porte (appartement, studio, boutique, chambre), son statut d’occupation, son loyer mensuel, sa caution et ses numéros de compteurs prépayés ou postpayés.
                  </p>
                </div>
              </div>

              {/* Card 3 */}
              <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 sm:p-7 flex flex-col justify-between gap-4">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#0F766E]">
                    <MessageCircle className="w-4 h-4" />
                    <span>03. Relances WhatsApp</span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Rappels personnalisables en un clic
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Préparez vos messages J-3, Jour J et J+5 avec le nom du locataire, la porte et le montant dû. Ouvrez WhatsApp pré-rempli et conservez l’historique des échanges.
                  </p>
                </div>
              </div>

              {/* Wide card 4 */}
              <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6 sm:p-7 grid grid-cols-1 sm:grid-cols-2 gap-6 items-center">
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#0F766E]">
                    <Wrench className="w-4 h-4" />
                    <span>04. Dépenses & vue Diaspora</span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Connaissez votre revenu net réel chaque mois
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Enregistrez les pannes, travaux, charges de gardiennage et factures communes. Partagez un rapport mensuel clair en PDF ou sur WhatsApp avec les propriétaires à distance.
                  </p>
                </div>
                <div className="border-t sm:border-t-0 sm:border-l border-slate-200 pt-5 sm:pt-0 sm:pl-6 space-y-3 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Revenus bruts encaissés</span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      Loyers du mois
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-600">Charges & maintenance</span>
                    <span className="font-mono tabular-nums font-semibold text-[#D97706]">
                      − Dépenses
                    </span>
                  </div>
                  <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                    <span className="font-semibold text-slate-900">Net à reverser</span>
                    <span className="font-mono tabular-nums font-bold text-[#0F766E]">
                      Calcul automatique
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section
          id="etapes"
          className="max-w-[1200px] mx-auto px-5 lg:px-8 py-14 lg:py-16 scroll-mt-16"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-10">
            {[
              {
                step: '01',
                title: 'Créez votre compte privé',
                desc: 'Inscription rapide avec Google ou par email. Vos données restent isolées et synchronisées sur tous vos appareils.',
              },
              {
                step: '02',
                title: 'Ajoutez vos immeubles',
                desc: 'Renseignez vos logements, loyers en FCFA, numéros Eneo / Camwater et locataires actifs en quelques minutes.',
              },
              {
                step: '03',
                title: 'Encaissez et partagez',
                desc: 'Enregistrez les loyers reçus, téléchargez les quittances PDF avec votre logo et suivez votre revenu net.',
              },
            ].map((item) => (
              <div key={item.step} className="space-y-2 border-t border-slate-300/80 pt-5">
                <div className="font-mono text-xs font-semibold text-[#D97706] tabular-nums">
                  {item.step}
                </div>
                <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Pricing / Abonnements */}
        <section
          id="abonnements"
          className="bg-white border-t border-slate-200 py-16 lg:py-20 scroll-mt-16"
        >
          <div className="max-w-[1200px] mx-auto px-5 lg:px-8 space-y-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div className="max-w-xl space-y-2">
                <p className="text-xs font-semibold text-[#D97706]">Abonnements</p>
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                  Des tarifs simples en FCFA, adaptés à votre parc.
                </h2>
                <p className="text-sm text-slate-600">
                  Commencez gratuitement pendant 14 jours, puis évoluez selon le nombre d’immeubles que vous gérez.
                </p>
              </div>

              {/* Billing cycle segmented toggle */}
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit shrink-0">
                <button
                  type="button"
                  onClick={() => setCycle('monthly')}
                  className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    cycle === 'monthly'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Mensuel
                </button>
                <button
                  type="button"
                  onClick={() => setCycle('annual')}
                  className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    cycle === 'annual'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Annuel · 2 mois offerts
                </button>
              </div>
            </div>

            {/* Pricing Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
              {SUBSCRIPTION_PLANS.map((plan) => {
                const price = getPlanDisplayPrice(plan, cycle);
                const isRecommended = Boolean(plan.recommended);
                return (
                  <div
                    key={plan.id}
                    className={`rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6 border ${
                      isRecommended
                        ? 'border-[#0F766E] bg-teal-50/30'
                        : 'border-slate-200 bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="space-y-5">
                      <div className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="text-lg font-bold text-slate-900">{plan.name}</h3>
                          {isRecommended && (
                            <span className="text-xs font-semibold text-[#0F766E]">
                              Recommandé
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">
                          {plan.tagline}
                        </p>
                      </div>

                      <div className="pt-4 border-t border-slate-200/80">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-3xl font-bold font-mono tabular-nums text-slate-900">
                            {price === 0 ? '0 FCFA' : formatFCFA(price)}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 mt-1">
                          {plan.id === 'trial'
                            ? plan.periodLabel
                            : cycle === 'annual'
                              ? `par an · soit ${formatFCFA(Math.round(price / 12))}/mois`
                              : plan.periodLabel}
                        </div>
                      </div>

                      <div className="space-y-2.5 text-sm">
                        <p className="text-xs font-semibold text-slate-800">
                          {plan.limits}
                        </p>
                        <ul className="space-y-2.5 pt-1">
                          {plan.features.map((feat) => (
                            <li
                              key={feat}
                              className="flex items-start gap-2.5 text-sm text-slate-700"
                            >
                              <Check className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handlePlanClick(plan)}
                      className={`w-full min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        isRecommended
                          ? 'bg-[#0F766E] hover:bg-[#115E59] text-white'
                          : 'bg-white border border-slate-300 hover:bg-slate-50 text-slate-900'
                      }`}
                    >
                      {plan.ctaLabel}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Payment Gateways Readiness Strip */}
            <div className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-600">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#0F766E] shrink-0" />
                <span>
                  Prêt pour l’encaissement d’abonnements via{' '}
                  <strong className="text-slate-900">CinetPay</strong>,{' '}
                  <strong className="text-slate-900">Campay</strong> et{' '}
                  <strong className="text-slate-900">Notch Pay</strong>
                </span>
              </div>
              <div className="flex items-center gap-2 text-slate-500">
                <Smartphone className="w-4 h-4 shrink-0" />
                <span>MTN MoMo · Orange Money · Carte bancaire</span>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-[#F8FAFC] border-t border-slate-200 py-8">
        <div className="max-w-[1200px] mx-auto px-5 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <BrandMark variant="emblem" className="w-7 h-7" />
            <span className="text-sm font-bold text-slate-900">SAARE JAM</span>
            <span className="text-xs text-slate-400">·</span>
            <span className="text-xs text-slate-500">
              Gestion immobilière au Cameroun
            </span>
          </div>
          <div className="flex items-center gap-6 text-xs font-medium text-slate-600">
            <button
              type="button"
              onClick={() => scrollTo('fonctionnalites')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Fonctionnalités
            </button>
            <button
              type="button"
              onClick={() => scrollTo('abonnements')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Abonnements
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="hover:text-slate-900 cursor-pointer"
            >
              Connexion
            </button>
          </div>
        </div>
      </footer>

      {/* Subscription Checkout Preparation Modal (ready for CinetPay / Campay / Notch Pay) */}
      <Modal
        open={Boolean(checkoutPlan)}
        onClose={() => setCheckoutPlan(null)}
        title={checkoutPlan ? `Souscrire à ${checkoutPlan.name}` : 'Abonnement'}
        subtitle={
          checkoutPlan
            ? `${formatFCFA(getPlanDisplayPrice(checkoutPlan, cycle))} · ${
                cycle === 'annual' ? 'Facturation annuelle (2 mois offerts)' : 'Facturation mensuelle'
              }`
            : undefined
        }
        size="md"
        footer={
          checkoutNotice ? (
            <>
              <button
                type="button"
                onClick={() => setCheckoutPlan(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 cursor-pointer"
              >
                Fermer
              </button>
              <button
                type="button"
                onClick={() => {
                  const chosen = checkoutPlan ?? SUBSCRIPTION_PLANS[0];
                  setCheckoutPlan(null);
                  onOpenAuth('register', chosen);
                }}
                className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold cursor-pointer"
              >
                Démarrer l’essai gratuit (14 jours)
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setCheckoutPlan(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                form="subscription-checkout-form"
                className="px-4 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold cursor-pointer"
              >
                Préparer le paiement
              </button>
            </>
          )
        }
      >
        <form id="subscription-checkout-form" onSubmit={handlePrepareCheckout} className="space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Passerelle de paiement Mobile Money
            </label>
            <div className="grid grid-cols-1 gap-2.5">
              {PAYMENT_GATEWAYS.map((gw) => {
                const active = selectedGateway === gw.id;
                return (
                  <button
                    key={gw.id}
                    type="button"
                    onClick={() => {
                      setSelectedGateway(gw.id);
                      setCheckoutNotice(null);
                    }}
                    className={`w-full text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#0F766E] bg-teal-50/50'
                        : 'border-slate-200 bg-white hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {gw.name}
                      </span>
                      <span className="text-xs font-medium text-slate-500">
                        {gw.subtitle}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">{gw.channels}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="checkout-phone"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              Numéro Mobile Money (+237)
            </label>
            <input
              id="checkout-phone"
              type="tel"
              required
              value={checkoutPhone}
              onChange={(e) => {
                setCheckoutPhone(e.target.value);
                setCheckoutNotice(null);
              }}
              placeholder="+237 6XX XXX XXX"
              className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
            />
          </div>

          {checkoutNotice && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
              {checkoutNotice}
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
};
