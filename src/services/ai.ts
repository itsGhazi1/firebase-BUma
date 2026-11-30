/**
 * BUma's AI layer: every prompt goes through Firebase AI Logic hybrid
 * inference.
 *
 * How work is routed
 *   - Short work (a tutor question, a short PDF, review cards, OCR of one page)
 *     is sent with PREFER_ON_DEVICE on desktop: Gemini Nano in Chrome answers
 *     when it is available, and the SDK falls back to the cloud model when it
 *     isn't. Mobile devices use the cloud model.
 *   - Long work (a long PDF) is sent with PREFER_IN_CLOUD, because the
 *     on-device model has a ~9k token window.
 *   - Settings → "Always in the cloud" sends everything with PREFER_IN_CLOUD.
 * Every result reports where it ran ("on_device" or "in_cloud"), and the UI
 * shows it to the student.
 */
import { getFirebaseServices, importFirebaseModule, isFirebaseConfigured } from './firebase';

/** Default cloud model of Firebase AI Logic; override with VITE_FIREBASE_AI_MODEL. */
export const CLOUD_MODEL = import.meta.env.VITE_FIREBASE_AI_MODEL || 'gemini-3.5-flash-lite';

/**
 * Prompts longer than this go to the cloud first. The on-device window is
 * 9216 tokens; Arabic text runs at roughly 2–3 characters per token, and the
 * model also needs room for its answer.
 */
export const DEVICE_PROMPT_LIMIT = 6000;

export type InferenceSource = 'on_device' | 'in_cloud';
/** 'device-only' never touches the cloud (used once the daily cloud allowance is spent). */
export type Route = 'device-first' | 'cloud-first' | 'device-only';
type JsonSchema = Record<string, unknown>;

function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
    || (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

/** The student can force the cloud in Settings; otherwise length decides. */
export function chooseRoute(promptLength: number): Route {
  if (isMobileDevice() || localStorage.getItem('eduai_aiMode') === 'cloud') return 'cloud-first';
  return promptLength <= DEVICE_PROMPT_LIMIT ? 'device-first' : 'cloud-first';
}

let aiInstance: unknown = null;
async function getAi() {
  if (!isFirebaseConfigured) throw new Error('Connect a Firebase project by filling in the VITE_FIREBASE_* values in .env.local.');
  const { getAI, GoogleAIBackend } = await importFirebaseModule('firebase/ai');
  if (!aiInstance) {
    const { app } = await getFirebaseServices();
    aiInstance = getAI(app, { backend: new GoogleAIBackend() });
  }
  return aiInstance;
}

/** A hybrid model. With a schema, both the cloud and the on-device model must answer with JSON that matches it. */
async function hybridModel(route: Route, schema?: JsonSchema) {
  const { getGenerativeModel, InferenceMode } = await importFirebaseModule('firebase/ai');
  const ai = await getAi();
  return getGenerativeModel(ai, {
    mode: route === 'device-only' ? InferenceMode.ONLY_ON_DEVICE : route === 'device-first' ? InferenceMode.PREFER_ON_DEVICE : InferenceMode.PREFER_IN_CLOUD,
    inCloudParams: {
      model: CLOUD_MODEL,
      ...(schema ? { generationConfig: { responseMimeType: 'application/json', responseJsonSchema: schema } } : {}),
    },
    ...(schema ? { onDeviceParams: { promptOptions: { responseConstraint: schema } } } : {}),
  });
}

const sourceOf = (response: { inferenceSource?: string }): InferenceSource =>
  String(response.inferenceSource ?? '').toLowerCase().includes('device') ? 'on_device' : 'in_cloud';

/** Text from a text prompt. */
export async function generateText(prompt: string, route: Route = chooseRoute(prompt.length)) {
  const model = await hybridModel(route);
  const res = await model.generateContent(prompt);
  notifyUse();
  return { text: res.response.text() as string, source: sourceOf(res.response) };
}

/** JSON that matches `schema`. Falls back to pulling JSON out of the text if a model wraps it in ``` fences. */
export async function generateJson<T>(prompt: string, schema: JsonSchema, route: Route = chooseRoute(prompt.length)) {
  const model = await hybridModel(route, schema);
  const res = await model.generateContent(prompt);
  notifyUse();
  const raw = (res.response.text() as string).trim().replace(/^```(?:json)?\s*|\s*```$/g, '');
  return { data: JSON.parse(raw) as T, source: sourceOf(res.response) };
}

/** Text from a prompt plus one JPEG image (used to read page photos). JPEG is supported on-device. */
export async function generateFromImage(prompt: string, jpegBase64: string, route: Route = chooseRoute(prompt.length)) {
  const model = await hybridModel(route);
  const res = await model.generateContent([prompt, { inlineData: { data: jpegBase64, mimeType: 'image/jpeg' } }]);
  notifyUse();
  return { text: res.response.text() as string, source: sourceOf(res.response) };
}

/* ------------------------------------------------------------------------
 * On-device model status (Gemini Nano through Chrome's Prompt API)
 * --------------------------------------------------------------------- */

export type DeviceStatus = 'unsupported' | 'unavailable' | 'downloadable' | 'downloading' | 'available' | 'unknown';
type Listener = (s: { status: DeviceStatus; progress: number }) => void;

let deviceStatus: DeviceStatus = 'unknown';
let downloadProgress = 0;
let prepared = false;
const listeners = new Set<Listener>();
const emit = () => listeners.forEach((l) => l({ status: deviceStatus, progress: downloadProgress }));

export function onDeviceStatus(l: Listener) {
  listeners.add(l);
  l({ status: deviceStatus, progress: downloadProgress });
  return () => { listeners.delete(l); };
}

type ChromeLanguageModel = { availability: (opts?: unknown) => Promise<string> };
const chromeModel = () => (globalThis as unknown as { LanguageModel?: ChromeLanguageModel }).LanguageModel;

/** Asks Chrome whether Gemini Nano is ready, can be downloaded, or is missing. */
export async function checkDeviceModel(): Promise<DeviceStatus> {
  const lm = chromeModel();
  if (!lm) { deviceStatus = 'unsupported'; emit(); return deviceStatus; }
  try {
    const a = await lm.availability();
    deviceStatus = (['unavailable', 'downloadable', 'downloading', 'available'].includes(a) ? a : 'unknown') as DeviceStatus;
  } catch { deviceStatus = 'unknown'; }
  emit();
  return deviceStatus;
}

/**
 * Starts loading the on-device model. Chrome only allows this after a user
 * gesture (a tap or key press), so it is called from the first interaction.
 * Until the download finishes, PREFER_ON_DEVICE requests use the cloud.
 */
export async function prepareDeviceModel() {
  if (prepared || !isFirebaseConfigured || !chromeModel()) return;
  prepared = true;
  try {
    const model = await hybridModel('device-first');
    await checkDeviceModel();
    if (deviceStatus === 'downloadable' || deviceStatus === 'downloading') { deviceStatus = 'downloading'; emit(); }
    await model.initializeDeviceModel((p: number) => { downloadProgress = p; deviceStatus = p >= 1 ? 'available' : 'downloading'; emit(); });
    await checkDeviceModel();
  } catch (e) {
    console.warn('On-device model could not be prepared; the cloud model will be used.', e);
    prepared = false;
    await checkDeviceModel();
  }
}

/** After a request, refresh the status (the first on-device prompt can finish a download). */
function notifyUse() { if (deviceStatus !== 'available') void checkDeviceModel(); }
