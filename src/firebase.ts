import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

// These configurations are sourced from firebase-applet-config.json
const firebaseConfig = {
  apiKey: "AIzaSyD9qOsOmQA0P5JjwXkQx9X40FjaQ5cGdgQ",
  authDomain: "vilaboulymart-83f71.firebaseapp.com",
  projectId: "vilaboulymart-83f71",
  storageBucket: "vilaboulymart-83f71.firebasestorage.app",
  messagingSenderId: "494914311630",
  appId: "1:494914311630:web:b2492e0a21ffe40c12079f"
};

const app = initializeApp(firebaseConfig);

// Initialize Firestore with the customized databaseId from AI Studio
const db = getFirestore(app, "ai-studio-vilaboulymart-7754c00f-2b1b-480a-8fa9-69b27e3ba51e");

const auth = getAuth(app);

// Standard provider with basic profile scopes only - allows ANY Gmail address to sign in instantly.
const googleProvider = new GoogleAuthProvider();

// Custom provider with additional sensitive Gmail scopes - only used when admins click 'Connect Gmail' to send PINs.
const googleGmailProvider = new GoogleAuthProvider();
googleGmailProvider.addScope('https://www.googleapis.com/auth/gmail.send');

// Cache the Google OAuth access token in-memory
let cachedAccessToken: string | null = null;

export const setAccessToken = (token: string | null) => {
  cachedAccessToken = token;
};

export const getAccessToken = () => {
  return cachedAccessToken;
};

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid || null,
      email: auth.currentUser?.email || null,
      emailVerified: auth.currentUser?.emailVerified || null,
      isAnonymous: auth.currentUser?.isAnonymous || null,
      tenantId: auth.currentUser?.tenantId || null,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export { app, db, auth, googleProvider, googleGmailProvider, signInWithPopup, signOut };
