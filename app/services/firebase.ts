import { initializeApp } from 'firebase/app';
import { getAuth, signInWithPhoneNumber, RecaptchaVerifier, connectAuthEmulator, onAuthStateChanged, signOut } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, collection, query, where, getDocs, limit, onSnapshot, doc, orderBy, addDoc, deleteDoc, updateDoc, setDoc, serverTimestamp, Timestamp, startAfter, endBefore, limitToLast, arrayUnion, startAt, getCountFromServer, getDoc, getDocsFromServer, writeBatch } from 'firebase/firestore';
import { getStorage, connectStorageEmulator, ref, uploadBytes, uploadBytesResumable, getDownloadURL, deleteObject } from 'firebase/storage';
import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'firebase/functions';
import { Platform } from 'react-native';

// Firebase configuration from environment variables
const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || '',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN || '',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID || '',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID || '',
  measurementId: process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID || '',
};

// Initialize Firebase
export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app, `gs://${firebaseConfig.storageBucket}`);
export const functions = getFunctions(app, 'us-central1');

// --- Emulator Connections ---
// Use one host for all emulators. Override with EXPO_PUBLIC_FIREBASE_EMULATOR_HOST
// when running on a physical device or remote simulator.
const emulatorHost =
  process.env.EXPO_PUBLIC_FIREBASE_EMULATOR_HOST ||
  (Platform.OS === 'android' ? '10.0.2.2' : 'localhost');

// Emulator ports are configurable so multiple sibling projects can run their
// emulators side by side without collisions. Defaults match a standard
// single-project Firebase setup.
const emulatorPort = (envVar: string | undefined, fallback: number) => {
  const parsed = parseInt(envVar || '', 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};
const functionsPort = emulatorPort(process.env.EXPO_PUBLIC_EMULATOR_FUNCTIONS_PORT, 5001);
const firestorePort = emulatorPort(process.env.EXPO_PUBLIC_EMULATOR_FIRESTORE_PORT, 8080);
const authPort = emulatorPort(process.env.EXPO_PUBLIC_EMULATOR_AUTH_PORT, 9099);
const storagePort = emulatorPort(process.env.EXPO_PUBLIC_EMULATOR_STORAGE_PORT, 9199);

const isLocalFunctionsEnabled = process.env.EXPO_PUBLIC_LOCAL_FUNCTIONS === 'true';
if (isLocalFunctionsEnabled) {
  connectFunctionsEmulator(functions, emulatorHost, functionsPort);
}

const isLocalFirestoreEnabled = process.env.EXPO_PUBLIC_LOCAL_FIRESTORE === 'true';
if (isLocalFirestoreEnabled) {
  connectFirestoreEmulator(db, emulatorHost, firestorePort);
}

const isLocalAuthEnabled = process.env.EXPO_PUBLIC_LOCAL_AUTH === 'true';
if (isLocalAuthEnabled) {
  connectAuthEmulator(auth, `http://${emulatorHost}:${authPort}`);
}

const isLocalStorageEnabled = process.env.EXPO_PUBLIC_LOCAL_STORAGE === 'true';
if (isLocalStorageEnabled) {
  connectStorageEmulator(storage, emulatorHost, storagePort);
}

// --- App Check (disabled until production) ---
// TODO: Enable App Check with reCAPTCHA site key for production
// import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
// if (process.env.NODE_ENV === 'development') {
//   (self as any).FIREBASE_APPCHECK_DEBUG_TOKEN = 'your-debug-token';
// }
// const appCheck = initializeAppCheck(app, {
//   provider: new ReCaptchaV3Provider('your-recaptcha-site-key'),
//   isTokenAutoRefreshEnabled: true,
// });

// Debug logging
console.log('🔥 Firebase initialized:', {
  projectId: firebaseConfig.projectId,
  localFunctions: isLocalFunctionsEnabled,
  localFirestore: isLocalFirestoreEnabled,
  localAuth: isLocalAuthEnabled,
  localStorage: isLocalStorageEnabled,
  emulatorHost: (isLocalFunctionsEnabled || isLocalFirestoreEnabled) ? emulatorHost : 'N/A',
  platform: Platform.OS,
});

// --- Phone Auth ---
// sendPhoneOtp has the same signature in firebase.native.ts, so screens never
// touch reCAPTCHA or SDK-specific confirmation objects directly.
let recaptchaVerifier: RecaptchaVerifier | null = null;

const getRecaptchaVerifier = () => {
  if (!recaptchaVerifier) {
    recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
      size: 'invisible',
      callback: () => {
        console.log('reCAPTCHA solved');
      },
      'expired-callback': () => {
        console.log('reCAPTCHA expired');
      }
    });
  }
  return recaptchaVerifier;
};

export const sendPhoneOtp = async (phoneNumber: string, options: { skipCaptcha?: boolean } = {}) => {
  const appVerifier = options.skipCaptcha ? undefined : getRecaptchaVerifier();
  return signInWithPhoneNumber(auth, phoneNumber, appVerifier);
};

// --- Re-exports for convenience ---
// Import these from '@/services/firebase' instead of directly from firebase packages
export {
  // Auth
  onAuthStateChanged,
  signOut,
  // Firestore
  collection, query, where, getDocs, getDocsFromServer, limit, onSnapshot, doc, orderBy,
  addDoc, deleteDoc, updateDoc, setDoc, serverTimestamp, Timestamp,
  startAfter, endBefore, limitToLast, arrayUnion, startAt,
  getCountFromServer, getDoc, writeBatch,
  // Functions
  httpsCallable,
  // Storage
  ref, uploadBytes, uploadBytesResumable, getDownloadURL, deleteObject,
};
export type { User as FirebaseUser, ConfirmationResult } from 'firebase/auth';
export type { DocumentData, DocumentSnapshot, QueryConstraint, QuerySnapshot } from 'firebase/firestore';

export default app;
