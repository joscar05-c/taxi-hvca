import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';

const DOMINIOS_PROXY_AUTH_MISMO_ORIGEN = new Set([
  'taxi-hvca.vercel.app',
  'taxi-hvca-jose-carlos-projects-f033200f.vercel.app',
]);

function resolverAuthDomain(): string {
  const configurado = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '';
  if (
    typeof window !== 'undefined' &&
    window.location.protocol === 'https:' &&
    DOMINIOS_PROXY_AUTH_MISMO_ORIGEN.has(window.location.host)
  ) {
    // Evita el bloqueo de cookies de terceros en Chrome/Safari al usar /__/auth/* en el mismo origen
    return window.location.host;
  }
  return configurado;
}

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY ?? '',
  authDomain: resolverAuthDomain(),
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ?? '',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID ?? '',
};

if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
  console.warn(
    '[panel-admin] Configuración de Firebase incompleta: verifica las variables NEXT_PUBLIC_FIREBASE_* en .env.local',
  );
}

export const app: FirebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth: Auth = getAuth(app);
export const db: Firestore = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();
