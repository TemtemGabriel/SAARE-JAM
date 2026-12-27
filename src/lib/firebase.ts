import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  RecaptchaVerifier,
  signInWithPopup,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  signOut,
  type ConfirmationResult,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
auth.languageCode = 'fr';
export const googleAuthProvider = new GoogleAuthProvider();

export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);

export const signInWithEmail = (email: string, password: string) =>
  signInWithEmailAndPassword(auth, email.trim(), password);

export const registerWithEmail = async (
  email: string,
  password: string,
  displayName: string
) => {
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (displayName.trim()) {
    await updateProfile(credential.user, { displayName: displayName.trim() });
  }
  return credential;
};

export const createInvisibleRecaptcha = (container: HTMLElement): RecaptchaVerifier =>
  new RecaptchaVerifier(auth, container, {
    size: 'invisible',
  });

export const sendPhoneVerificationCode = (
  phoneE164: string,
  verifier: RecaptchaVerifier
): Promise<ConfirmationResult> => signInWithPhoneNumber(auth, phoneE164, verifier);

export const confirmPhoneVerificationCode = async (
  confirmation: ConfirmationResult,
  code: string,
  displayName?: string
) => {
  const credential = await confirmation.confirm(code);
  if (displayName && displayName.trim() && !credential.user.displayName) {
    await updateProfile(credential.user, { displayName: displayName.trim() });
  }
  return credential;
};

export const requestPasswordReset = (email: string) =>
  sendPasswordResetEmail(auth, email.trim());

export const logOut = () => signOut(auth);

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Utilisateur non connecté.');
  }
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}
