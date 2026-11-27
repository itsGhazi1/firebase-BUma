import { getFirebaseServices, importFirebaseModule } from './firebase';

/**
 * Daily allowances, so one student cannot use up the AI quota the whole
 * project shares. They reset at midnight, Cairo time. Answers Gemini Nano
 * gives on the device are free and are not counted.
 *
 * The counter lives in users/{uid}/usage/{day}; firestore.rules only lets it
 * go up by one at a time, never past the limit, and only for today's date.
 */
export const DAILY_LIMITS = { chat: 50, uploads: 10 } as const;
export type LimitKind = keyof typeof DAILY_LIMITS;
export type Usage = Record<LimitKind, number>;

/** Fired after a counter changes, so open pages can update "N left today". */
export const USAGE_EVENT = 'eduai:usage';

export class LimitReachedError extends Error {
  constructor(public kind: LimitKind) { super(`Daily ${kind} limit reached`); }
}

/** Today's Cairo date as "Y-M-D" without leading zeros, matching the date check in firestore.rules. */
export function usageDay(d = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Africa/Cairo', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(d);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export async function getUsage(uid: string): Promise<Usage> {
  const { doc, getDoc } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  const snap = await getDoc(doc(db, 'users', uid, 'usage', usageDay()));
  const data = (snap.exists() ? snap.data() : {}) as Partial<Usage>;
  return { chat: Number(data.chat) || 0, uploads: Number(data.uploads) || 0 };
}

/** How many uses are left today. */
export async function remaining(uid: string, kind: LimitKind) {
  return Math.max(0, DAILY_LIMITS[kind] - (await getUsage(uid))[kind]);
}

/** Throws LimitReachedError when today's allowance is used up. */
export async function checkAllowance(uid: string, kind: LimitKind) {
  if ((await remaining(uid, kind)) <= 0) throw new LimitReachedError(kind);
}

/** Counts one use of today's allowance. */
export async function spendAllowance(uid: string, kind: LimitKind) {
  const { doc, runTransaction } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  const ref = doc(db, 'users', uid, 'usage', usageDay());
  await runTransaction(db, async (tx: { get(r: unknown): Promise<{ exists(): boolean; data(): Record<string, unknown> }>; set(r: unknown, d: unknown): void }) => {
    const snap = await tx.get(ref);
    const cur = snap.exists() ? (snap.data() as Partial<Usage>) : {};
    const next: Usage = { chat: Number(cur.chat) || 0, uploads: Number(cur.uploads) || 0 };
    if (next[kind] >= DAILY_LIMITS[kind]) throw new LimitReachedError(kind);
    next[kind] += 1;
    tx.set(ref, next);
  });
  window.dispatchEvent(new Event(USAGE_EVENT));
}
