declare module 'firebase/app' {
  export interface FirebaseApp { name: string }
  export function initializeApp(config: Record<string, unknown>): FirebaseApp;
  export function getApps(): FirebaseApp[];
  export function getApp(): FirebaseApp;
}
declare module 'firebase/auth' {
  export interface Auth { currentUser: User | null }
  export interface User { uid: string; email: string | null; displayName: string | null }
  export function getAuth(app: unknown): Auth;
  export function onAuthStateChanged(auth: Auth, callback: (user: User | null) => void): () => void;
  export function signInWithEmailAndPassword(auth: Auth, email: string, password: string): Promise<{ user: User }>;
  export function createUserWithEmailAndPassword(auth: Auth, email: string, password: string): Promise<{ user: User }>;
  export function updateProfile(user: User, profile: { displayName: string }): Promise<void>;
  export function sendPasswordResetEmail(auth: Auth, email: string): Promise<void>;
  export function signOut(auth: Auth): Promise<void>;
}
declare module 'firebase/firestore' {
  export interface Firestore {}
  export function getFirestore(app: unknown): Firestore;
  export function collection(db: Firestore, ...path: string[]): unknown;
  export function doc(db: Firestore, ...path: string[]): unknown;
  export function getDoc(ref: unknown): Promise<{ exists(): boolean; data(): Record<string, unknown> }>;
  export function getDocs(query: unknown): Promise<{ docs: Array<{ id: string; data(): Record<string, unknown> }> }>;
  export function query(collection: unknown, ...constraints: unknown[]): unknown;
  export function setDoc(ref: unknown, data: unknown, options?: unknown): Promise<void>;
  export function addDoc(collection: unknown, data: unknown): Promise<{ id: string }>;
  export function updateDoc(ref: unknown, data: unknown): Promise<void>;
  export function serverTimestamp(): unknown;
  export function increment(value: number): unknown;
}
declare module 'firebase/storage' {
  export interface FirebaseStorage {}
  export function getStorage(app: unknown): FirebaseStorage;
  export function ref(storage: FirebaseStorage, path: string): { fullPath: string };
  export function uploadBytes(ref: unknown, data: File, metadata?: unknown): Promise<unknown>;
}
declare module 'firebase/app-check' {
  export function initializeAppCheck(app: unknown, options: unknown): unknown;
  export class ReCaptchaEnterpriseProvider { constructor(siteKey: string) }
}
declare module 'firebase/ai' {
  export enum InferenceMode { PREFER_ON_DEVICE, ONLY_ON_DEVICE, PREFER_IN_CLOUD, ONLY_IN_CLOUD }
  export class GoogleAIBackend {}
  export function getAI(app: unknown, options?: unknown): unknown;
  export function getGenerativeModel(ai: unknown, options: unknown): unknown;
  export function generateContent(model: unknown, prompt: string): Promise<{ response: { text(): string; inferenceSource?: string } }>;
  export function startChat(model: unknown): { sendMessage(prompt: string): Promise<{ response: { text(): string; inferenceSource?: string } }> };
}
declare module 'pdfjs-dist' {
  export const GlobalWorkerOptions: { workerSrc: string };
  export interface PageViewport { width: number; height: number }
  export interface PDFPageProxy {
    getTextContent(): Promise<{ items: Array<{ str?: string }> }>;
    getViewport(options: { scale: number }): PageViewport;
    render(options: { canvasContext: CanvasRenderingContext2D; viewport: PageViewport; canvas?: HTMLCanvasElement }): { promise: Promise<void> };
  }
  export function getDocument(options: { data: ArrayBuffer }): { promise: Promise<{ numPages: number; getPage(page: number): Promise<PDFPageProxy> }> };
}
declare module 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url' { const url: string; export default url }
