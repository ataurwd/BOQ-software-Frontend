import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider, Auth } from 'firebase/auth';
import devFallbackConfig from '../../firebase-applet-config.json';

function resolveFirebaseConfig() {
  const envCfg = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: import.meta.env.VITE_FIREBASE_APP_ID,
  };
  if (envCfg.apiKey && envCfg.projectId) {
    return envCfg;
  }
  if (import.meta.env.DEV && devFallbackConfig?.apiKey) {
    return devFallbackConfig;
  }
  return null;
}

const config = resolveFirebaseConfig();
export const isFirebaseClientConfigured = Boolean(config);

let authInstance: Auth | null = null;
if (config) {
  const app = getApps().length ? getApps()[0] : initializeApp(config);
  authInstance = getAuth(app);
}

export const auth = authInstance;
export const googleAuthProvider = new GoogleAuthProvider();
