const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId);
export { firebaseConfig };
/** In development App Check uses the debug provider; deployed builds need a reCAPTCHA Enterprise site key. */
export const isAppCheckConfigured = Boolean(import.meta.env.DEV || import.meta.env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY);
export let firebaseApp: unknown = null;
export let auth: unknown = null;
export let db: unknown = null;
export let storage: unknown = null;

export const getFirebaseServices = async () => {
  if (!isFirebaseConfigured) throw new Error('Add Firebase project settings to .env.local.');
  if (!firebaseApp) {
    const [{ initializeApp, getApps, getApp }, { getAuth }, { getFirestore }, { getStorage }] = await Promise.all([importFirebaseModule('firebase/app'), importFirebaseModule('firebase/auth'), importFirebaseModule('firebase/firestore'), importFirebaseModule('firebase/storage')]);
    firebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);
    auth = getAuth(firebaseApp);
    db = getFirestore(firebaseApp);
    storage = getStorage(firebaseApp);
    // App Check (required by Firebase AI Logic), as in the official guide:
    // in development the debug provider is turned on before initializeAppCheck.
    // With no token in .env.local, the SDK prints a new debug token in the
    // console; register it in Firebase console > App Check > Manage debug tokens.
    if (import.meta.env.DEV) {
      (self as typeof self & { FIREBASE_APPCHECK_DEBUG_TOKEN: string | boolean }).FIREBASE_APPCHECK_DEBUG_TOKEN = import.meta.env.VITE_FIREBASE_APPCHECK_DEBUG_TOKEN || true;
    }
    try {
      const { initializeAppCheck, ReCaptchaEnterpriseProvider } = await importFirebaseModule('firebase/app-check');
      const siteKey = import.meta.env.VITE_RECAPTCHA_ENTERPRISE_SITE_KEY;
      if (siteKey || import.meta.env.DEV) {
        // In debug mode the provider is bypassed, so a placeholder key is fine in development
        initializeAppCheck(firebaseApp, { provider: new ReCaptchaEnterpriseProvider(siteKey || 'debug-mode-placeholder'), isTokenAutoRefreshEnabled: true });
      } else {
        console.warn('App Check is not set up: add VITE_RECAPTCHA_ENTERPRISE_SITE_KEY for deployed builds. Firebase AI Logic requests will be rejected.');
      }
    } catch (error) { console.warn('App Check initialization failed. Check your reCAPTCHA or debug token setup.', error); }
  }
  return { app: firebaseApp as import('firebase/app').FirebaseApp, auth: auth as import('firebase/auth').Auth, db: db as import('firebase/firestore').Firestore, storage: storage as import('firebase/storage').FirebaseStorage };
};

export const onFirebaseAuthStateChanged = async (callback: (user: import('firebase/auth').User | null) => void) => {
  const { auth } = await getFirebaseServices();
  const { onAuthStateChanged } = await importFirebaseModule('firebase/auth');
  return onAuthStateChanged(auth, callback);
};

/**
 * Firebase is loaded on demand, one module at a time. Each import is written
 * out literally so Vite can bundle it; an import of a variable path cannot be
 * resolved by the browser ("Failed to resolve module specifier").
 */
const firebaseModules: Record<string, () => Promise<unknown>> = {
  'firebase/app': () => import('firebase/app'),
  'firebase/auth': () => import('firebase/auth'),
  'firebase/firestore': () => import('firebase/firestore'),
  'firebase/storage': () => import('firebase/storage'),
  'firebase/ai': () => import('firebase/ai'),
  'firebase/app-check': () => import('firebase/app-check'),
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const importFirebaseModule = (path: string): Promise<any> => {
  const load = firebaseModules[path];
  if (!load) return Promise.reject(new Error(`Unknown Firebase module: ${path}`));
  return load();
};
