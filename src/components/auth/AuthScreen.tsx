import React, { useEffect, useRef, useState } from 'react';
import type { ConfirmationResult, RecaptchaVerifier } from 'firebase/auth';
import {
  Mail,
  Lock,
  User,
  Building2,
  Phone,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { BrandMark } from '../layout/AppShell';
import {
  confirmPhoneVerificationCode,
  createInvisibleRecaptcha,
  registerWithEmail,
  requestPasswordReset,
  sendPhoneVerificationCode,
  signInWithEmail,
  signInWithGoogle,
} from '../../lib/firebase';
import {
  formatE164Phone,
  formatResendCountdown,
  normalizePhoneToE164,
  sanitizeOtpInput,
  validateOtpCode,
} from '../../utils/phoneAuth';

export interface SignupProfileDraft {
  fullName: string;
  agencyName: string;
  phone: string;
}

interface AuthScreenProps {
  initialMode?: 'login' | 'register';
  selectedPlanLabel?: string | null;
  onBackToLanding?: () => void;
  onSignupProfileReady?: (draft: SignupProfileDraft) => void;
}

type AuthMode = 'login' | 'register' | 'forgot';
type AuthMethod = 'phone' | 'email';
type PhoneStep = 'phone' | 'otp';

const RESEND_DELAY_SECONDS = 60;

function translateAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error && 'code' in error
      ? String((error as { code?: string }).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Adresse email ou mot de passe incorrect.';
    case 'auth/email-already-in-use':
      return 'Un compte existe déjà avec cette adresse email.';
    case 'auth/weak-password':
      return 'Le mot de passe doit contenir au moins 6 caractères.';
    case 'auth/invalid-email':
      return 'Veuillez saisir une adresse email valide.';
    case 'auth/invalid-phone-number':
    case 'auth/missing-phone-number':
      return 'Numéro de téléphone invalide. Vérifiez l’indicatif pays (ex. +237 6XX XXX XXX).';
    case 'auth/invalid-verification-code':
      return 'Le code SMS saisi est incorrect. Vérifiez les 6 chiffres reçus.';
    case 'auth/code-expired':
      return 'Ce code SMS a expiré. Veuillez demander un nouveau code.';
    case 'auth/quota-exceeded':
      return 'Le quota d’envoi de SMS est temporairement atteint. Réessayez plus tard ou utilisez l’email / Google.';
    case 'auth/billing-not-enabled':
      return 'L’envoi de SMS réels nécessite l’activation de la facturation SMS Firebase (ou un numéro de test configuré dans la console Firebase).';
    case 'auth/captcha-check-failed':
      return 'La vérification anti-robot a échoué. Rechargez la page et réessayez.';
    case 'auth/unauthorized-domain':
      return 'Ce domaine n’est pas encore autorisé pour la connexion SMS dans la console Firebase.';
    case 'auth/too-many-requests':
      return 'Trop de tentatives. Veuillez patienter quelques instants avant de réessayer.';
    case 'auth/popup-closed-by-user':
      return 'La fenêtre de connexion Google a été fermée.';
    case 'auth/operation-not-allowed':
      return 'Cette méthode de connexion n’est pas encore activée dans la console Firebase. Activez « Téléphone » ou utilisez « Continuer avec Google » ci-dessous.';
    default:
      return 'Impossible de finaliser la connexion. Vérifiez vos informations et réessayez.';
  }
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  initialMode = 'login',
  selectedPlanLabel,
  onBackToLanding,
  onSignupProfileReady,
}) => {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [method, setMethod] = useState<AuthMethod>('phone');
  const [phoneStep, setPhoneStep] = useState<PhoneStep>('phone');

  const [fullName, setFullName] = useState('');
  const [agencyName, setAgencyName] = useState('');
  const [phone, setPhone] = useState('');
  const [confirmedPhoneE164, setConfirmedPhoneE164] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);
  const confirmationResultRef = useRef<ConfirmationResult | null>(null);

  const clearRecaptcha = () => {
    if (recaptchaVerifierRef.current) {
      try {
        recaptchaVerifierRef.current.clear();
      } catch {
        // Ignore cleanup errors on detached nodes
      }
      recaptchaVerifierRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearRecaptcha();
    };
  }, []);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setResendSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendSeconds]);

  const resetPhoneFlow = () => {
    setPhoneStep('phone');
    setOtpCode('');
    setResendSeconds(0);
    confirmationResultRef.current = null;
    clearRecaptcha();
  };

  const switchMode = (next: AuthMode) => {
    setMode(next);
    if (next === 'forgot') {
      setMethod('email');
      resetPhoneFlow();
    } else if (next !== mode) {
      resetPhoneFlow();
    }
    setError(null);
    setSuccessMsg(null);
  };

  const switchMethod = (next: AuthMethod) => {
    setMethod(next);
    resetPhoneFlow();
    setError(null);
    setSuccessMsg(null);
  };

  const sendSmsCode = async (targetE164: string) => {
    const container = recaptchaContainerRef.current;
    if (!container) {
      throw new Error('Conteneur de vérification indisponible.');
    }
    clearRecaptcha();
    const verifier = createInvisibleRecaptcha(container);
    recaptchaVerifierRef.current = verifier;
    const confirmation = await sendPhoneVerificationCode(targetE164, verifier);
    confirmationResultRef.current = confirmation;
    setConfirmedPhoneE164(targetE164);
    setPhoneStep('otp');
    setOtpCode('');
    setResendSeconds(RESEND_DELAY_SECONDS);
    setSuccessMsg(`Un code SMS à 6 chiffres a été envoyé au ${formatE164Phone(targetE164)}.`);
  };

  const handlePhoneSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (phoneStep === 'phone') {
      const normalized = normalizePhoneToE164(phone);
      if (!normalized.valid) {
        setError(normalized.error ?? 'Numéro de téléphone invalide.');
        return;
      }

      if (mode === 'register' && !fullName.trim()) {
        setError('Veuillez renseigner votre nom complet.');
        return;
      }

      setSubmitting(true);
      try {
        await sendSmsCode(normalized.e164);
      } catch (err) {
        clearRecaptcha();
        setError(translateAuthError(err));
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const otpCheck = validateOtpCode(otpCode);
    if (!otpCheck.valid) {
      setError(otpCheck.error ?? 'Code SMS invalide.');
      return;
    }

    const confirmation = confirmationResultRef.current;
    if (!confirmation) {
      setError('Votre session SMS a expiré. Demandez un nouveau code.');
      resetPhoneFlow();
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'register' && onSignupProfileReady) {
        onSignupProfileReady({
          fullName: fullName.trim(),
          agencyName: agencyName.trim() || 'SAARE JAM',
          phone: confirmedPhoneE164,
        });
      }
      await confirmPhoneVerificationCode(
        confirmation,
        otpCheck.code,
        mode === 'register' ? fullName.trim() || agencyName.trim() : undefined
      );
    } catch (err) {
      setError(translateAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendSms = async () => {
    if (resendSeconds > 0 || !confirmedPhoneE164 || submitting) return;
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      await sendSmsCode(confirmedPhoneE164);
    } catch (err) {
      clearRecaptcha();
      setError(translateAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await signInWithEmail(email, password);
      } else if (mode === 'register') {
        const normalizedPhone = phone.trim() ? normalizePhoneToE164(phone) : null;
        if (normalizedPhone && !normalizedPhone.valid) {
          setError(normalizedPhone.error ?? 'Numéro de téléphone invalide.');
          return;
        }
        if (onSignupProfileReady) {
          onSignupProfileReady({
            fullName: fullName.trim(),
            agencyName: agencyName.trim() || 'SAARE JAM',
            phone: normalizedPhone?.e164 ?? '',
          });
        }
        await registerWithEmail(email, password, fullName.trim() || agencyName.trim());
      } else {
        await requestPasswordReset(email);
        setSuccessMsg(
          'Un email de réinitialisation a été envoyé si ce compte existe. Pensez à vérifier vos courriers indésirables.'
        );
      }
    } catch (err) {
      setError(translateAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setSuccessMsg(null);
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(translateAuthError(err));
    } finally {
      setGoogleLoading(false);
    }
  };

  const showMethodTabs = mode !== 'forgot' && !(method === 'phone' && phoneStep === 'otp');

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex lg:w-[44%] bg-[#0F766E] text-white p-12 flex-col justify-between relative overflow-hidden">
        <div className="absolute -right-24 -top-24 w-72 h-72 rounded-full bg-[#D97706]/20 blur-3xl pointer-events-none" />
        <div className="absolute -left-20 bottom-10 w-64 h-64 rounded-full bg-teal-300/15 blur-3xl pointer-events-none" />

        <div className="relative flex items-center gap-3.5">
          <BrandMark variant="emblem" className="w-12 h-12 ring-white/25" />
          <div>
            <div className="text-xl font-bold tracking-tight">SAARE JAM</div>
            <div className="text-xs text-teal-100">Gestion Immobilière · Cameroun</div>
          </div>
        </div>

        <div className="relative max-w-md space-y-6">
          <h1 className="text-3xl font-bold leading-tight tracking-tight">
            Pilotez vos immeubles, loyers et quittances en toute sérénité.
          </h1>
          <p className="text-sm text-teal-100 leading-relaxed">
            Suivez vos encaissements en FCFA, vos locataires, vos compteurs Eneo / Camwater et vos rapports mensuels diaspora depuis un seul espace sécurisé.
          </p>
          <div className="grid grid-cols-1 gap-3 pt-2 text-sm text-teal-50">
            <div className="flex items-center gap-3">
              <span className="w-2 h-2 rounded-full bg-[#D97706]" />
              Connexion rapide par téléphone (SMS), email ou Google
            </div>
            <div className="flex items-center gap-3">
              <span className="w-2 h-2 rounded-full bg-[#D97706]" />
              Quittances PDF et relances WhatsApp instantanées
            </div>
            <div className="flex items-center gap-3">
              <span className="w-2 h-2 rounded-full bg-[#D97706]" />
              Espace privé isolé pour chaque bailleur ou agence
            </div>
          </div>
        </div>

        <div className="relative text-xs text-teal-200/90">
          SAARE JAM · Devise Franc CFA (XAF)
        </div>
      </div>

      {/* Right Auth Form */}
      <div className="flex-1 flex flex-col justify-center items-center px-5 py-10 sm:px-8">
        <div className="w-full max-w-[430px] space-y-5">
          {onBackToLanding && (
            <button
              type="button"
              onClick={onBackToLanding}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0F766E] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Retour à l’accueil
            </button>
          )}

          {/* Mobile Brand Header */}
          <div className="flex flex-col items-center lg:hidden">
            <BrandMark variant="full" className="w-28 h-28" />
            <p className="text-xs text-slate-500 mt-1">
              Gestion Immobilière au Cameroun
            </p>
          </div>

          {selectedPlanLabel && mode === 'register' && (
            <p className="text-xs font-medium text-[#0F766E] bg-teal-50 border border-teal-200/80 rounded-xl px-3.5 py-2.5 text-center">
              Formule sélectionnée : <strong>{selectedPlanLabel}</strong> · 14 jours d’essai gratuit inclus
            </p>
          )}

          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-8 space-y-5">
            {mode !== 'forgot' && (
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                    mode === 'login'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Connexion
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                    mode === 'register'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Inscription
                </button>
              </div>
            )}

            <div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                {mode === 'forgot'
                  ? 'Mot de passe oublié'
                  : method === 'phone' && phoneStep === 'otp'
                    ? 'Vérification du code SMS'
                    : mode === 'login'
                      ? 'Accéder à votre espace'
                      : 'Créer votre compte SAARE JAM'}
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                {mode === 'forgot'
                  ? 'Saisissez votre email pour recevoir un lien de réinitialisation.'
                  : method === 'phone' && phoneStep === 'otp'
                    ? `Saisissez le code à 6 chiffres envoyé au ${formatE164Phone(confirmedPhoneE164)}.`
                    : mode === 'login'
                      ? 'Connectez-vous par numéro de téléphone ou par email.'
                      : 'Configurez votre profil bailleur ou agence immobilière.'}
              </p>
            </div>

            {showMethodTabs && (
              <div
                role="tablist"
                aria-label="Méthode de connexion"
                className="grid grid-cols-2 border-b border-slate-200"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={method === 'phone'}
                  onClick={() => switchMethod('phone')}
                  className={`pb-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 border-b-2 transition-colors cursor-pointer ${
                    method === 'phone'
                      ? 'border-[#0F766E] text-[#0F766E]'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Phone className="w-4 h-4" />
                  Téléphone
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={method === 'email'}
                  onClick={() => switchMethod('email')}
                  className={`pb-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 border-b-2 transition-colors cursor-pointer ${
                    method === 'email'
                      ? 'border-[#0F766E] text-[#0F766E]'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <Mail className="w-4 h-4" />
                  Email
                </button>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 leading-relaxed"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 leading-relaxed"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* PHONE AUTH FORM */}
            {method === 'phone' && mode !== 'forgot' && (
              <form onSubmit={handlePhoneSubmit} noValidate className="space-y-4">
                {phoneStep === 'phone' ? (
                  <>
                    {mode === 'register' && (
                      <>
                        <div>
                          <label
                            htmlFor="auth-fullname-phone"
                            className="block text-xs font-semibold text-slate-700 mb-1.5"
                          >
                            Nom complet
                          </label>
                          <div className="relative">
                            <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              id="auth-fullname-phone"
                              type="text"
                              required
                              autoComplete="name"
                              value={fullName}
                              onChange={(e) => setFullName(e.target.value)}
                              placeholder="Ex. Jean-Paul Nkodo"
                              className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
                            />
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor="auth-agency-phone"
                            className="block text-xs font-semibold text-slate-700 mb-1.5"
                          >
                            Nom de l’agence ou du patrimoine
                          </label>
                          <div className="relative">
                            <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              id="auth-agency-phone"
                              type="text"
                              value={agencyName}
                              onChange={(e) => setAgencyName(e.target.value)}
                              placeholder="Ex. SAARE JAM Immobilier"
                              className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
                            />
                          </div>
                        </div>
                      </>
                    )}

                    <div>
                      <label
                        htmlFor="auth-login-phone"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Numéro de téléphone
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          id="auth-login-phone"
                          type="tel"
                          inputMode="tel"
                          required
                          autoComplete="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+237 6XX XXX XXX"
                          className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
                        />
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                        Numéro camerounais (+237 ou 9 chiffres) ou international. Un code de vérification à 6 chiffres sera envoyé par SMS.
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting || googleLoading}
                      className="w-full h-11 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      {submitting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <span>Recevoir le code SMS</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-xs font-mono font-medium text-slate-800">
                        {formatE164Phone(confirmedPhoneE164)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          resetPhoneFlow();
                          setError(null);
                          setSuccessMsg(null);
                        }}
                        className="text-xs font-semibold text-[#0F766E] hover:text-[#115E59] cursor-pointer"
                      >
                        Modifier
                      </button>
                    </div>

                    <div>
                      <label
                        htmlFor="auth-otp-code"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Code de vérification (6 chiffres)
                      </label>
                      <div className="relative">
                        <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          id="auth-otp-code"
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          maxLength={6}
                          required
                          value={otpCode}
                          onChange={(e) => setOtpCode(sanitizeOtpInput(e.target.value))}
                          placeholder="••••••"
                          className="w-full h-12 pl-10 pr-3 rounded-xl border border-slate-200 text-lg font-mono tracking-[0.35em] text-center focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full h-11 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      {submitting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <span>
                            {mode === 'login'
                              ? 'Vérifier et se connecter'
                              : 'Vérifier et créer mon compte'}
                          </span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>

                    <div className="flex items-center justify-center pt-1">
                      <button
                        type="button"
                        onClick={handleResendSms}
                        disabled={resendSeconds > 0 || submitting}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0F766E] disabled:text-slate-400 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        {resendSeconds > 0
                          ? `Renvoyer le code (${formatResendCountdown(resendSeconds)})`
                          : 'Renvoyer le code SMS'}
                      </button>
                    </div>
                  </>
                )}
              </form>
            )}

            {/* EMAIL AUTH FORM */}
            {(method === 'email' || mode === 'forgot') && (
              <form onSubmit={handleEmailSubmit} className="space-y-4">
                {mode === 'register' && (
                  <>
                    <div>
                      <label
                        htmlFor="auth-fullname"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Nom complet
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          id="auth-fullname"
                          type="text"
                          required
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Ex. Jean-Paul Nkodo"
                          className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="auth-agency"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Nom de l’agence ou du patrimoine
                      </label>
                      <div className="relative">
                        <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          id="auth-agency"
                          type="text"
                          value={agencyName}
                          onChange={(e) => setAgencyName(e.target.value)}
                          placeholder="Ex. SAARE JAM Immobilier"
                          className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="auth-phone"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Téléphone (+237)
                      </label>
                      <div className="relative">
                        <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          id="auth-phone"
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+237 6XX XXX XXX"
                          className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Adresse email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="contact@exemple.cm"
                      className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
                    />
                  </div>
                </div>

                {mode !== 'forgot' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="auth-password"
                        className="block text-xs font-semibold text-slate-700"
                      >
                        Mot de passe
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          className="text-xs font-medium text-[#D97706] hover:text-amber-700 cursor-pointer"
                        >
                          Mot de passe oublié ?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        id="auth-password"
                        type="password"
                        required
                        minLength={6}
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full h-11 pl-10 pr-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]/25 focus:border-[#0F766E]"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting || googleLoading}
                  className="w-full h-11 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <span>
                        {mode === 'login'
                          ? 'Se connecter'
                          : mode === 'register'
                            ? 'Créer mon compte'
                            : 'Envoyer le lien'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            )}

            {/* Invisible reCAPTCHA mount point for Firebase Phone Auth */}
            <div ref={recaptchaContainerRef} className="sr-only" aria-hidden="true" />

            {mode !== 'forgot' && !(method === 'phone' && phoneStep === 'otp') ? (
              <>
                <div className="relative py-1">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-200" />
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="bg-white px-3 text-slate-400">ou</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleGoogle}
                  disabled={googleLoading || submitting}
                  className="w-full h-11 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-60 text-slate-800 text-sm font-semibold inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                >
                  {googleLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        />
                      </svg>
                      <span>Continuer avec Google</span>
                    </>
                  )}
                </button>
              </>
            ) : mode === 'forgot' ? (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="w-full inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Retour à la connexion
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};
