/**
 * Classes: a teacher creates one and shares its code; students join with it.
 *
 * Firestore layout
 *   classes/{classId}                  Classroom (code, name, teacher, memberIds)
 *   classes/{classId}/members/{uid}    ClassMember (each student writes their own)
 */
import type { ClassMember, Classroom, User } from '../types';
import { getFirebaseServices, importFirebaseModule, isFirebaseConfigured } from './firebase';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;
export const makeCode = () => Array.from({ length: CODE_LENGTH }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
/** Upper-case letters and digits only, so "ab3-x9k" and "AB3X9K" are the same code. */
export const normaliseCode = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);

/** Fired after joining, creating, leaving or deleting a class. */
export const CLASSES_CHANGED = 'eduai:classes';

export class ClassError extends Error {
  constructor(public reason: 'not-found' | 'already-member' | 'own-class' | 'offline') { super(reason); }
}

const memberFrom = (u: User): ClassMember => ({
  uid: u.id, name: u.name, avatar: u.avatar, xp: u.xp, streak: u.streak,
  quizzesCompleted: u.quizzesCompleted, studyHours: u.studyHours, achievements: u.achievementCount ?? 0, updatedAt: new Date().toISOString(),
});

export async function getMyClasses(uid: string): Promise<Classroom[]> {
  if (!isFirebaseConfigured) return [];
  const { collection, getDocs, query, where } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  const [asStudent, asTeacher] = await Promise.all([
    getDocs(query(collection(db, 'classes'), where('memberIds', 'array-contains', uid))),
    getDocs(query(collection(db, 'classes'), where('teacherId', '==', uid))),
  ]);
  const all = [...asStudent.docs, ...asTeacher.docs].map((d: { id: string; data(): Record<string, unknown> }) => ({ ...(d.data() as unknown as Classroom), id: d.id }));
  return all.filter((c, i) => all.findIndex((x) => x.id === c.id) === i);
}

export async function getClassMembers(classId: string): Promise<ClassMember[]> {
  const { collection, getDocs } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  const snap = await getDocs(collection(db, 'classes', classId, 'members'));
  return snap.docs.map((d: { data(): Record<string, unknown> }) => d.data() as unknown as ClassMember);
}

export async function createClass(user: User, name: string): Promise<Classroom> {
  const base = { name: name.trim(), teacherId: user.id, teacherName: user.name, memberIds: [] as string[], createdAt: new Date().toISOString() };
  const { addDoc, collection, getDocs, query, where, limit } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  // Pick a code nobody else uses
  let code = makeCode();
  for (let i = 0; i < 5; i++) {
    const taken = await getDocs(query(collection(db, 'classes'), where('code', '==', code), limit(1)));
    if (taken.empty) break;
    code = makeCode();
  }
  const ref = await addDoc(collection(db, 'classes'), { ...base, code });
  return { ...base, code, id: ref.id };
}

export async function joinClass(user: User, rawCode: string): Promise<Classroom> {
  const code = normaliseCode(rawCode);
  const { arrayUnion, collection, doc, getDocs, limit, query, setDoc, updateDoc, where } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  const found = await getDocs(query(collection(db, 'classes'), where('code', '==', code), limit(1)));
  if (found.empty) throw new ClassError('not-found');
  const snap = found.docs[0];
  const cls = { ...(snap.data() as Classroom), id: snap.id };
  if (cls.teacherId === user.id) throw new ClassError('own-class');
  if (cls.memberIds.includes(user.id)) throw new ClassError('already-member');
  await updateDoc(doc(db, 'classes', cls.id), { memberIds: arrayUnion(user.id) });
  await setDoc(doc(db, 'classes', cls.id, 'members', user.id), memberFrom(user));
  return { ...cls, memberIds: [...cls.memberIds, user.id] };
}

export async function leaveClass(uid: string, classId: string) {
  const { arrayRemove, deleteDoc, doc, updateDoc } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  await deleteDoc(doc(db, 'classes', classId, 'members', uid));
  await updateDoc(doc(db, 'classes', classId), { memberIds: arrayRemove(uid) });
}

/** Teacher only. The members' own entries stay in Firestore until removed by an admin script. */
export async function deleteClass(classId: string) {
  const { deleteDoc, doc } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  await deleteDoc(doc(db, 'classes', classId));
}

/** Writes the student's current stats into every class they belong to. */
export async function syncMemberStats(user: User, classes: Classroom[]) {
  const mine = classes.filter((c) => c.memberIds.includes(user.id));
  if (!mine.length) return;
  const { doc, setDoc } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  await Promise.all(mine.map((c) => setDoc(doc(db, 'classes', c.id, 'members', user.id), memberFrom(user))));
}
