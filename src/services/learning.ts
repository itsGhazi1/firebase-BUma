import { getFirebaseServices, importFirebaseModule, isFirebaseConfigured } from './firebase';
import { DEVICE_PROMPT_LIMIT, chooseRoute, generateJson, generateText } from './ai';
import { BANK_SCHEMA, BankJson, CARDS_SCHEMA, CardsJson, LESSON_SCHEMA, LessonJson, QUIZ_SCHEMA, QuizJson } from './schemas';
import { FlashcardDeck, Lesson, PlanTask, Quiz, QuizQuestion, StudyPlan, UploadedMaterial, User } from '../types';
import { completeMatching } from './plan';
import { newCard } from './srs';
import { MAX_IMAGES, ReadProgress, imageFilesToPages, ocrPages, readFileAsArrayBuffer, renderPdfPages } from './ocr';

const requireFirebase = () => {
  if (!isFirebaseConfigured) throw new Error('Firebase is not connected yet. Add your Firebase web app values to .env.local.');
};

export async function signInStudent(email: string, password: string) {
  requireFirebase();
  const { signInWithEmailAndPassword } = await importFirebaseModule('firebase/auth');
  const { auth } = await getFirebaseServices();
  const credential = await signInWithEmailAndPassword(auth, email, password);
  const student = await syncStudent(credential.user.uid, credential.user.email || email, credential.user.displayName || 'Student');
  await syncFirebaseDisplayName(credential.user, student);
  return student;
}

export async function registerStudent(name: string, email: string, password: string, grade: string, role: 'student' | 'teacher' = 'student') {
  requireFirebase();
  const { createUserWithEmailAndPassword, updateProfile } = await importFirebaseModule('firebase/auth');
  const { doc, setDoc } = await importFirebaseModule('firebase/firestore');
  const { auth, db } = await getFirebaseServices();
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(credential.user, { displayName: name });
  const user: User = { id: credential.user.uid, role, name, email, avatar: '', grade, school: '', streak: 0, xp: 0, level: 1, quizzesCompleted: 0, coursesEnrolled: 0, studyHours: 0, bio: '', targetWeeklyHours: 5, joinedDate: new Date().toLocaleDateString() };
  await setDoc(doc(db, 'users', user.id), user);
  return user;
}

async function syncStudent(uid: string, email: string, name: string): Promise<User> {
  const { doc, getDoc, setDoc } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  const userRef = doc(db, 'users', uid);
  const existing = await getDoc(userRef);
  if (existing.exists()) {
    const data = existing.data() as unknown as User;
    return { ...data, level: Math.floor((data.xp || 0) / 500) + 1, achievementCount: data.achievementsEarned?.length ?? data.achievementCount };
  }
  const user: User = { id: uid, name, email, avatar: '', grade: '', school: '', streak: 0, xp: 0, level: 1, quizzesCompleted: 0, coursesEnrolled: 0, studyHours: 0, bio: '', targetWeeklyHours: 5, joinedDate: new Date().toLocaleDateString() };
  await setDoc(userRef, user);
  return user;
}

async function syncFirebaseDisplayName(firebaseUser: import('firebase/auth').User, student: User) {
  if (!student.name || firebaseUser.displayName === student.name) return;
  const { updateProfile } = await importFirebaseModule('firebase/auth');
  await updateProfile(firebaseUser, { displayName: student.name });
}

export async function syncStudentProfile(firebaseUser: import('firebase/auth').User) {
  requireFirebase();
  const student = await syncStudent(firebaseUser.uid, firebaseUser.email || '', firebaseUser.displayName || 'Student');
  await syncFirebaseDisplayName(firebaseUser, student);
  return student;
}

export async function resetStudentPassword(email: string) {
  requireFirebase();
  const { sendPasswordResetEmail } = await importFirebaseModule('firebase/auth');
  const { auth } = await getFirebaseServices();
  await sendPasswordResetEmail(auth, email);
}

export async function logoutStudent() { if (isFirebaseConfigured) { const { auth } = await getFirebaseServices(); const { signOut } = await importFirebaseModule('firebase/auth'); await signOut(auth); } }

/** Saves only the given fields, so an older copy of the profile open elsewhere cannot overwrite the rest (photo, name…). */
export async function saveStudentFields(uid: string, fields: Partial<User>, add: { xp?: number; quizzesCompleted?: number } = {}) {
  requireFirebase();
  const { doc, setDoc, increment } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  // XP and quiz count are added on the server, so two open tabs never undo each other's points
  const adds = Object.fromEntries(Object.entries(add).filter(([, n]) => n).map(([k, n]) => [k, increment(n as number)]));
  await setDoc(doc(db, 'users', uid), { ...fields, ...adds }, { merge: true });
}

/**
 * Adds achievements on the server (never removes any, so an older copy open in
 * another tab cannot shrink the list), then stores the new total. Returns the full list.
 */
export async function addStudentAchievements(uid: string, ids: string[]): Promise<string[]> {
  requireFirebase();
  const { arrayUnion, doc, getDoc, setDoc } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  const ref = doc(db, 'users', uid);
  if (ids.length) await setDoc(ref, { achievementsEarned: arrayUnion(...ids) }, { merge: true });
  const all = ((await getDoc(ref)).data()?.achievementsEarned ?? []) as string[];
  await setDoc(ref, { achievementCount: all.length }, { merge: true });
  return all;
}

export async function saveStudent(user: User) {
  requireFirebase();
  const { doc, setDoc } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  await setDoc(doc(db, 'users', user.id), user, { merge: true });
}

export async function getStudentMaterials(uid: string): Promise<UploadedMaterial[]> {
  requireFirebase();
  const { collection, getDocs, query } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  const snap = await getDocs(query(collection(db, 'users', uid, 'materials')));
  return snap.docs.map((item: { id: string; data(): Record<string, unknown> }) => ({ id: item.id, ...item.data() }) as unknown as UploadedMaterial);
}

export async function getStudentLessons(uid: string): Promise<Lesson[]> {
  requireFirebase();
  const { collection, getDocs, query } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  const snap = await getDocs(query(collection(db, 'users', uid, 'lessons')));
  return snap.docs.map((item: { id: string; data(): Record<string, unknown> }) => item.data() as unknown as Lesson);
}

export async function getStudentQuiz(uid: string, id: string): Promise<Quiz | undefined> {
  requireFirebase();
  const { doc, getDoc } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  const result = await getDoc(doc(db, 'users', uid, 'quizzes', id));
  return result.exists() ? result.data() as unknown as Quiz : undefined;
}

export async function saveStudentLesson(uid: string, lesson: Lesson) {
  requireFirebase();
  const { doc, setDoc } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  await setDoc(doc(db, 'users', uid, 'lessons', lesson.id), lesson, { merge: true });
}

/**
 * The tutor. On-device inference answers single prompts only (no multi-turn
 * chat), so each question is sent on its own with the last few messages
 * written into the prompt. Short lessons go to Gemini Nano first; long ones to
 * the cloud, which can read more of the lesson.
 */
export async function getStudentAIResponse(queryText: string, context = '', history: { sender: 'user' | 'ai'; text: string }[] = [], deviceOnly = false) {
  const recent = history.slice(-6).map((m) => `${m.sender === 'user' ? 'Student' : 'Shifu'}: ${m.text.slice(0, 600)}`).join('\n');
  const build = (material: string) =>
    `You are Master Shifu (in Arabic: المعلّم شيفو), BUma's wise and patient tutor. Answer the student's question in the language they wrote in (Arabic by default), clearly and briefly, using Markdown for lists and **bold** key terms, and LaTeX between $...$ for maths. Base claims about the lesson only on the study material below; if it does not cover the question, say so.\n` +
    (material ? `STUDY MATERIAL:\n${material}\n\n` : '') +
    (recent ? `CONVERSATION SO FAR:\n${recent}\n\n` : '') +
    `STUDENT QUESTION:\n${queryText}`;
  // Fits on the device with the whole lesson? Then try on-device first; otherwise use the cloud with more of the lesson.
  const short = build(context);
  if (deviceOnly) {
    // Daily cloud limit used up: answer on Gemini Nano only, with as much of the lesson as fits
    const room = Math.max(0, DEVICE_PROMPT_LIMIT - build('').length - 20);
    const res = await generateText(short.length <= DEVICE_PROMPT_LIMIT ? short : build(context.slice(0, room)), 'device-only');
    return { text: res.text, inferenceSource: res.source };
  }
  const prompt = short.length <= DEVICE_PROMPT_LIMIT ? short : build(context.slice(0, 12000));
  const res = await generateText(prompt, chooseRoute(prompt.length));
  return { text: res.text, inferenceSource: res.source };
}

export async function saveStudentQuizResult(uid: string, result: import('../types').QuizAttemptResult) {
  requireFirebase();
  const { addDoc, collection, serverTimestamp } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  // XP and quiz count are saved on the user by the study tracker (StudyTracker.tsx)
  await addDoc(collection(db, 'users', uid, 'quizResults'), { ...result, createdAt: serverTimestamp() });
}

/** Reads the selectable text of every page in the browser. */
export async function extractPdfText(file: File): Promise<string> {
  // Loaded on demand; written literally so Vite bundles pdf.js and its worker
  const { getDocument, GlobalWorkerOptions } = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const worker = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url');
  GlobalWorkerOptions.workerSrc = worker.default;
  const pdf = await getDocument({ data: await readFileAsArrayBuffer(file) }).promise;
  if (pdf.numPages > 60) throw new Error('This demo supports PDFs up to 60 pages.');
  let sourceText = '';
  for (let pageNo = 1; pageNo <= pdf.numPages; pageNo += 1) {
    const page = await pdf.getPage(pageNo);
    sourceText += `\n[Page ${pageNo}]\n${(await page.getTextContent()).items.map((item: { str?: string }) => item.str || '').join(' ')}\n`;
  }
  return sourceText.trim();
}

/** Fewer letters than this means the PDF is scanned (its pages are pictures). */
const MIN_TEXT = 80;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const isImageFile = (f: File) => IMAGE_TYPES.includes(f.type);

/** One PDF up to 20 MB, or 1–10 photos up to 10 MB each. Returns an error key, or null when fine. */
export function checkStudyFiles(files: File[]): 'type' | 'mixed' | 'pdfSize' | 'imageSize' | 'tooMany' | null {
  if (!files.length) return 'type';
  const pdfs = files.filter((f) => f.type === 'application/pdf');
  const images = files.filter(isImageFile);
  if (pdfs.length + images.length !== files.length) return 'type';
  if (pdfs.length && (images.length || pdfs.length > 1)) return 'mixed';
  if (pdfs.length && pdfs[0].size > 20 * 1024 * 1024) return 'pdfSize';
  if (images.length > MAX_IMAGES) return 'tooMany';
  if (images.some((f) => f.size > 10 * 1024 * 1024)) return 'imageSize';
  return null;
}

/**
 * The text of the student's material: the selectable text of a PDF, or, for a
 * scanned PDF or photos, the text the AI reads from each page.
 */
export async function readStudyText(files: File[], onProgress?: (p: ReadProgress) => void): Promise<{ text: string; ocr: boolean }> {
  let text = '';
  let ocr = false;
  if (files[0].type === 'application/pdf') {
    onProgress?.({ stage: 'text', done: 0, total: 1 });
    text = await extractPdfText(files[0]);
    if (text.replace(/\[Page \d+\]|\s/g, '').length < MIN_TEXT) {
      const { pages, total } = await renderPdfPages(files[0], onProgress);
      text = await ocrPages(pages, total, onProgress);
      ocr = true;
    }
  } else {
    const pages = await imageFilesToPages(files, onProgress);
    text = await ocrPages(pages, pages.length, onProgress);
    ocr = true;
  }
  if (text.replace(/\[Page \d+\]|\s/g, '').length < 40) throw new Error('No readable text was found in these pages.');
  return { text, ocr };
}

export async function processStudyMaterial(files: File[], action: UploadedMaterial['aiAction'], uid: string, onProgress?: (p: ReadProgress) => void): Promise<{ material: UploadedMaterial; lesson: Lesson; quiz?: Quiz; inferenceSource?: string; ocr: boolean }> {
  if (checkStudyFiles(files)) throw new Error('Choose one PDF up to 20 MB, or up to 10 photos.');
  requireFirebase();
  const file = files[0];
  const isPdf = file.type === 'application/pdf';
  const totalSize = files.reduce((n, f) => n + f.size, 0);
  // A name for the material: the PDF's, or the first photo's with "+N" for the rest
  const displayName = isPdf || files.length === 1 ? file.name : `${file.name} (+${files.length - 1})`;
  const { text: sourceText, ocr } = await readStudyText(files, onProgress);
  onProgress?.({ stage: 'write', done: 0, total: 1 });

  const { addDoc, collection, doc, serverTimestamp, setDoc } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();

  // Hybrid routing: a short PDF fits Gemini Nano's window, so it is taught on-device
  // first; a long one goes to the cloud, which can read much more of it.
  const DEVICE_MATERIAL = 4500;
  const onDeviceSized = sourceText.length <= DEVICE_MATERIAL;
  const route = onDeviceSized ? chooseRoute(0) : 'cloud-first';
  const material = sourceText.slice(0, onDeviceSized ? DEVICE_MATERIAL : 20000);
  const lessonPrompt = `Teach a student from their own study material. Use the material as the only factual source. Explain in clear Arabic (keep important technical terms), organised into headings, short paragraphs and examples. "content" is the full lesson in Markdown (## headings, bullet lists, **bold** key terms); write any maths as LaTeX between $...$ (inline) or $$...$$ (display). "summary" is 1–2 sentences. "keyPoints" are the 3–6 ideas to remember. "aiNotes" is one short study tip. "subject" is the closest of the allowed values.\nMATERIAL:\n${material}`;
  const quizPrompt = `Write a quiz of 5 multiple-choice questions on this study material, in the language of the material (Arabic by default). Each question has 4 options, exactly one correct; "correctAnswer" is its index (0–3). Mix the position of the correct answer. "explanation" says briefly why the answer is right, from the material.\nMATERIAL:\n${material}`;

  let lessonOut: Partial<LessonJson> = {};
  let quizOut: QuizJson | null = null;
  let inferenceSource: string = 'in_cloud';
  if (action === 'quiz') {
    const q = await generateJson<QuizJson>(quizPrompt, QUIZ_SCHEMA, route);
    quizOut = q.data; inferenceSource = q.source;
    lessonOut = { title: q.data.title };
  } else {
    const l = await generateJson<LessonJson>(lessonPrompt, LESSON_SCHEMA, route);
    lessonOut = l.data; inferenceSource = l.source;
    try { quizOut = (await generateJson<QuizJson>(quizPrompt, QUIZ_SCHEMA, route)).data; } catch { quizOut = null; }
  }
  const output = lessonOut;
  const quizOutput = quizOut;
  const now = Date.now();
  const title = String(output.title || file.name.replace(/\.(pdf|jpe?g|png|webp)$/i, '')).slice(0, 100);
  onProgress?.({ stage: 'save', done: 0, total: 1 });
  // Keep the original file(s) when Cloud Storage is available (it needs the Blaze plan);
  // without it the lesson is still saved, only the original file is not.
  const paths: string[] = [];
  // Off unless VITE_FIREBASE_STORAGE_ENABLED=true: without a Storage bucket the SDK
  // keeps retrying an upload for minutes instead of failing.
  if (import.meta.env.VITE_FIREBASE_STORAGE_ENABLED === 'true') try {
    const { ref, uploadBytes } = await importFirebaseModule('firebase/storage');
    const { storage } = await getFirebaseServices();
    const withTimeout = <T,>(p: Promise<T>) => Promise.race([p, new Promise<T>((_, no) => setTimeout(() => no(new Error('Storage upload timed out')), 20000))]);
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const folder = ref(storage, `users/${uid}/materials/${now}-${i}-${f.name.replace(/[^\w.-]/g, '_')}`);
      await withTimeout(uploadBytes(folder, f, { contentType: f.type }));
      paths.push(folder.fullPath);
    }
  } catch (e) { console.warn('The original file was not stored (Cloud Storage unavailable); the lesson is saved anyway.', e); }
  const materialDoc: UploadedMaterial = { id: '', fileName: displayName, fileSize: `${(totalSize / 1048576).toFixed(2)} MB`, fileType: isPdf ? 'pdf' : 'image', uploadDate: new Date().toLocaleDateString(), status: 'ready', aiAction: action, extractedTextPreview: sourceText.slice(0, 1000), storagePath: paths.join(',') };
  const materialRef = await addDoc(collection(db, 'users', uid, 'materials'), { ...materialDoc, createdAt: serverTimestamp() });
  materialDoc.id = materialRef.id;
  const lesson: Lesson = { id: `lesson_${materialRef.id}`, title, subject: normalizeSubject(output.subject), level: 'Intermediate', duration: `${Math.max(5, Math.ceil(sourceText.split(/\s+/).length / 180))} mins`, progress: 0, thumbnail: '', summary: String(output.summary || ''), content: String(output.content || (action === 'quiz' ? sourceText : '')), keyPoints: Array.isArray(output.keyPoints) ? output.keyPoints.map(String).slice(0, 6) : [], aiNotes: String(output.aiNotes || ''), hasQuiz: Boolean(quizOutput?.questions?.length), quizId: quizOutput?.questions?.length ? `quiz_${materialRef.id}` : undefined, uploadedBy: uid, dateAdded: new Date().toLocaleDateString(), sourceMaterialId: materialRef.id, madeWith: inferenceSource };
  await setDoc(doc(db, 'users', uid, 'lessons', lesson.id), lesson);
  let quiz: Quiz | undefined;
  if (Array.isArray(quizOutput?.questions) && quizOutput.questions.length) {
    quiz = { id: `quiz_${materialRef.id}`, lessonId: lesson.id, title: String(quizOutput.title || title), subject: lesson.subject, timeLimitMinutes: 10, xpReward: 100, questions: quizOutput.questions.slice(0, 10).map((q: Record<string, unknown>, index: number) => ({ id: `q${index + 1}`, question: String(q.question), type: 'multiple-choice', options: Array.isArray(q.options) ? q.options.map(String).slice(0, 4) : [], correctAnswer: Math.max(0, Math.min(3, Number(q.correctAnswer) || 0)), explanation: String(q.explanation || '') })) };
    await setDoc(doc(db, 'users', uid, 'quizzes', quiz.id), quiz);
  }
  window.dispatchEvent(new Event(LIBRARY_EVENT));
  return { material: materialDoc, lesson, quiz, inferenceSource, ocr };
}

/* ---------------- Question bank (the professor's own questions) ---------------- */

/**
 * Turns a question bank (PDF or photos) into a quiz. The questions are copied
 * as written; where the bank gives the answer it is used, otherwise the AI
 * answers it and the question is marked as an AI-suggested answer.
 */
export async function processQuestionBank(files: File[], uid: string, onProgress?: (p: ReadProgress) => void): Promise<{ quiz: Quiz; inferenceSource: string; ocr: boolean }> {
  if (checkStudyFiles(files)) throw new Error('Choose one PDF up to 20 MB, or up to 10 photos.');
  requireFirebase();
  const { text, ocr } = await readStudyText(files, onProgress);
  onProgress?.({ stage: 'write', done: 0, total: 1 });
  // Short banks fit Gemini Nano; long ones go to the cloud, which reads up to 30k characters
  const onDeviceSized = text.length <= 4500;
  const route = onDeviceSized ? chooseRoute(0) : 'cloud-first';
  const prompt = `Below is a professor's question bank. Copy every question you find (up to 60) EXACTLY as written, in its original language, with its options in their original order. A true/false question has the two options "True"/"False" (or "صح"/"خطأ" in Arabic). If a question has no options (short answer), write 4 plausible options yourself with exactly one correct. "correctAnswer" is the index of the right option. "answerFromBank" is true only when the bank itself states or marks the answer (an answer key, a marked option, "Answer: b"); otherwise solve it yourself and set it to false. "explanation" says briefly why the answer is right. Do not include the answer key itself as a question. "title" names the bank; "subject" is the closest allowed value.\nQUESTION BANK:\n${text.slice(0, onDeviceSized ? 4500 : 30000)}`;
  const { data, source } = await generateJson<BankJson>(prompt, BANK_SCHEMA, route);
  const questions: QuizQuestion[] = (Array.isArray(data?.questions) ? data.questions : []).slice(0, 60).map((q, i) => {
    const options = Array.isArray(q.options) ? q.options.map((o) => String(o).trim()).filter(Boolean).slice(0, 6) : [];
    return {
      id: `b${i + 1}`,
      question: String(q.question || '').trim(),
      type: options.length === 2 ? 'true-false' as const : 'multiple-choice' as const,
      options,
      correctAnswer: Math.max(0, Math.min(options.length - 1, Number(q.correctAnswer) || 0)),
      explanation: String(q.explanation || ''),
      ...(q.answerFromBank ? {} : { aiAnswer: true }),
    };
  }).filter((q) => q.question && q.options.length >= 2);
  if (!questions.length) throw new Error('No questions were found in this file.');
  const file = files[0];
  const id = `bank_${Date.now()}`;
  const quiz: Quiz = {
    id,
    lessonId: '',
    title: String(data.title || file.name.replace(/\.(pdf|jpe?g|png|webp)$/i, '')).slice(0, 100),
    subject: normalizeSubject(data.subject),
    timeLimitMinutes: Math.max(5, Math.ceil(questions.length * 1.2)),
    xpReward: Math.min(300, 10 * questions.length),
    questions,
    kind: 'bank',
    createdAt: new Date().toISOString(),
  };
  onProgress?.({ stage: 'save', done: 0, total: 1 });
  const { doc, setDoc } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  await setDoc(doc(db, 'users', uid, 'quizzes', id), quiz);

  // Also save in materials collection so it appears under uploaded materials
  const isPdf = file.type === 'application/pdf';
  const totalSize = files.reduce((n, f) => n + f.size, 0);
  const displayName = isPdf || files.length === 1 ? file.name : `${file.name} (+${files.length - 1})`;
  const materialDoc: UploadedMaterial = {
    id: `mat_${id}`,
    fileName: displayName,
    fileSize: `${(totalSize / 1048576).toFixed(2)} MB`,
    fileType: isPdf ? 'pdf' : 'image',
    uploadDate: new Date().toLocaleDateString(),
    status: 'ready',
    aiAction: 'quiz',
    extractedTextPreview: text.slice(0, 1000),
  };
  await setDoc(doc(db, 'users', uid, 'materials', materialDoc.id), { ...materialDoc, quizId: id, createdAt: new Date().toISOString() });
  window.dispatchEvent(new Event(LIBRARY_EVENT));

  return { quiz, inferenceSource: source, ocr };
}

/** The student's question banks, newest first. */
export async function getStudentBanks(uid: string): Promise<Quiz[]> {
  requireFirebase();
  const { collection, getDocs, query, where } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  const snap = await getDocs(query(collection(db, 'users', uid, 'quizzes'), where('kind', '==', 'bank')));
  return snap.docs.map((d: { data(): Record<string, unknown> }) => d.data() as unknown as Quiz).sort((a: Quiz, b: Quiz) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

/* ---------------- Deleting ---------------- */

/** Fired after a lesson or bank is deleted, so open pages can refresh. */
export const LIBRARY_EVENT = 'eduai:library';

/** Removes a lesson's tasks from the plan (and the lesson from its list). */
async function dropFromPlan(uid: string, lessonId: string, quizIds: string[]) {
  const plan = await getStudentPlan(uid).catch(() => null);
  if (!plan) return;
  const tasks = plan.tasks.filter((t) => t.lessonId !== lessonId && !(t.quizId && quizIds.includes(t.quizId)));
  const lessonIds = plan.lessonIds.filter((id) => id !== lessonId);
  if (tasks.length === plan.tasks.length && lessonIds.length === plan.lessonIds.length) return;
  await saveStudentPlan(uid, lessonIds.length || tasks.length ? { ...plan, tasks, lessonIds } : null);
}

/** Deletes a lesson with its quiz, practice-my-mistakes quizzes, cards, source material and plan tasks. */
export async function deleteStudentLesson(uid: string, lesson: Lesson) {
  requireFirebase();
  const { collection, deleteDoc, doc, getDocs, query, where } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  const quizzes = await getDocs(query(collection(db, 'users', uid, 'quizzes'), where('lessonId', '==', lesson.id)));
  const quizIds: string[] = quizzes.docs.map((d: { id: string }) => d.id);
  if (lesson.quizId && !quizIds.includes(lesson.quizId)) quizIds.push(lesson.quizId);
  await Promise.all([
    ...quizIds.map((id) => deleteDoc(doc(db, 'users', uid, 'quizzes', id))),
    deleteDoc(doc(db, 'users', uid, 'decks', lesson.id)),
    ...(lesson.sourceMaterialId ? [deleteDoc(doc(db, 'users', uid, 'materials', lesson.sourceMaterialId))] : []),
  ]);
  await dropFromPlan(uid, lesson.id, quizIds);
  await deleteDoc(doc(db, 'users', uid, 'lessons', lesson.id));
  window.dispatchEvent(new Event(LIBRARY_EVENT));
}

/** Deletes a question bank and the practice-my-mistakes quizzes made from it. */
export async function deleteStudentQuiz(uid: string, quizId: string) {
  requireFirebase();
  const { collection, deleteDoc, doc, getDocs, query, where } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  const reviews = await getDocs(query(collection(db, 'users', uid, 'quizzes'), where('reviewOf', '==', quizId)));
  await Promise.all([
    ...reviews.docs.map((d: { id: string }) => deleteDoc(doc(db, 'users', uid, 'quizzes', d.id))),
    deleteDoc(doc(db, 'users', uid, 'quizzes', quizId)),
    deleteDoc(doc(db, 'users', uid, 'materials', `mat_${quizId}`)),
  ]);
  window.dispatchEvent(new Event(LIBRARY_EVENT));
}

/* ---------------- Flashcard decks (one per lesson) ---------------- */

export async function getStudentDecks(uid: string): Promise<FlashcardDeck[]> {
  requireFirebase();
  const { collection, getDocs } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  const snap = await getDocs(collection(db, 'users', uid, 'decks'));
  return snap.docs.map((item: { data(): Record<string, unknown> }) => item.data() as unknown as FlashcardDeck);
}

export async function saveStudentDeck(uid: string, deck: FlashcardDeck) {
  requireFirebase();
  const { doc, setDoc } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  await setDoc(doc(db, 'users', uid, 'decks', deck.id), deck);
}


/**
 * Makes a deck from a lesson: the AI writes question/answer cards from the
 * lesson text; if that fails, the lesson's quiz questions become the cards.
 */
export async function createDeckForLesson(uid: string, lesson: Lesson): Promise<FlashcardDeck> {
  let pairs: { front: string; back: string }[] = [];
  try {
    // Short lessons are turned into cards on-device first
    const text = lesson.content.length <= 4500 ? lesson.content : lesson.content.slice(0, 12000);
    const prompt = `Make 8 flashcards from this lesson to help a student memorise it, in the lesson's language (Arabic by default), keeping technical terms. Front: a short question or term. Back: a short answer of one or two sentences. Use only facts from the lesson; write maths as LaTeX between $...$.\nLESSON TITLE: ${lesson.title}\nLESSON:\n${text}`;
    const { data } = await generateJson<CardsJson>(prompt, CARDS_SCHEMA, chooseRoute(prompt.length));
    pairs = data.cards.map((c) => ({ front: String(c.front || '').trim(), back: String(c.back || '').trim() }));
  } catch { pairs = []; }
  if (pairs.filter((p) => p.front && p.back).length === 0 && lesson.quizId) {
    const quiz = await getStudentQuiz(uid, lesson.quizId).catch(() => undefined);
    pairs = (quiz?.questions ?? []).map((q) => ({ front: q.question, back: `${q.options[q.correctAnswer] ?? ''}. ${q.explanation}`.trim() }));
  }
  pairs = pairs.filter((p) => p.front && p.back).slice(0, 12);
  if (!pairs.length) throw new Error('Could not make cards from this lesson.');
  const deck: FlashcardDeck = {
    id: lesson.id,
    lessonId: lesson.id,
    title: lesson.title,
    subject: lesson.subject,
    cards: pairs.map((p, i) => newCard(`${lesson.id}_c${i + 1}`, p.front, p.back)),
    createdAt: new Date().toISOString(),
  };
  await saveStudentDeck(uid, deck);
  return deck;
}

/* ---------------- Practice my mistakes ---------------- */

/** Same question with its options in a new order; the answer index follows its option. */
function shuffleOptions(q: QuizQuestion): QuizQuestion {
  const order = q.options.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return { ...q, options: order.map((i) => q.options[i]), correctAnswer: order.indexOf(q.correctAnswer) };
}

/**
 * Builds a short quiz on the questions the student got wrong. The AI writes new
 * questions on the same ideas; if it can't, the missed questions come back with
 * their options reshuffled.
 */
export async function createMistakesQuiz(uid: string, source: Quiz, wrongIds: string[]): Promise<Quiz> {
  const wrong = source.questions.filter((q) => wrongIds.includes(q.id));
  if (!wrong.length) throw new Error('There are no mistakes to practise.');
  let questions: QuizQuestion[] = [];
  {
    try {
      const listed = wrong.map((q, i) => `${i + 1}. ${q.question}\n   Correct answer: ${q.options[q.correctAnswer]}\n   Why: ${q.explanation}`).join('\n');
      const prompt = `A student answered these quiz questions wrongly. Write ${Math.min(8, wrong.length * 2)} NEW multiple-choice questions that test the same ideas from a different angle, so the student can practise them. Write in the language of the questions (Arabic by default), four options each, exactly one correct; "correctAnswer" is its index (0–3). Do not copy the original wording. "title" is a short title for this practice set.\nMISSED QUESTIONS:\n${listed}`;
      const { data: out } = await generateJson<QuizJson>(prompt, QUIZ_SCHEMA, chooseRoute(prompt.length));
      if (Array.isArray(out?.questions)) {
        questions = out.questions.slice(0, 8).map((q, i) => ({
          id: `r${i + 1}`, type: 'multiple-choice' as const, question: String(q.question || ''),
          options: Array.isArray(q.options) ? q.options.map(String).slice(0, 4) : [],
          correctAnswer: Math.max(0, Math.min(3, Number(q.correctAnswer) || 0)), explanation: String(q.explanation || ''),
        })).filter((q) => q.question && q.options.length >= 2);
      }
    } catch { questions = []; }
  }
  if (!questions.length) questions = wrong.map((q, i) => ({ ...shuffleOptions(q), id: `r${i + 1}` }));

  const quiz: Quiz = {
    id: `${source.reviewOf ?? source.id}_review_${Date.now()}`,
    lessonId: source.lessonId,
    title: source.title,
    subject: source.subject,
    timeLimitMinutes: Math.max(2, Math.ceil(questions.length * 1.5)),
    xpReward: 50,
    questions,
    reviewOf: source.reviewOf ?? source.id,
    kind: 'review',
  };
  const { doc, setDoc } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  await setDoc(doc(db, 'users', uid, 'quizzes', quiz.id), quiz);
  return quiz;
}

/* ---------------- Study plan (one active plan per student) ---------------- */

/** Fired after the plan changes, so open pages can refresh. */
export const PLAN_EVENT = 'eduai:plan';

export async function getStudentPlan(uid: string): Promise<StudyPlan | null> {
  requireFirebase();
  const { doc, getDoc } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  const snap = await getDoc(doc(db, 'users', uid, 'plans', 'current'));
  return snap.exists() ? (snap.data() as unknown as StudyPlan) : null;
}

export async function saveStudentPlan(uid: string, plan: StudyPlan | null) {
  requireFirebase();
  const { deleteDoc, doc, setDoc } = await importFirebaseModule('firebase/firestore');
  const { db } = await getFirebaseServices();
  const ref = doc(db, 'users', uid, 'plans', 'current');
  if (plan) await setDoc(ref, plan); else await deleteDoc(ref);
  window.dispatchEvent(new Event(PLAN_EVENT));
}

/** Ticks off the matching plan task after a lesson, quiz or card review is finished. Quietly does nothing without a plan. */
export async function completePlanTask(uid: string, kind: PlanTask['kind'], lessonId?: string) {
  try {
    const plan = await getStudentPlan(uid);
    const next = plan && completeMatching(plan, kind, lessonId);
    if (next) await saveStudentPlan(uid, next);
  } catch { /* no plan or offline: nothing to tick */ }
}

function normalizeSubject(subject: unknown): Lesson['subject'] {
  const value = String(subject || '').toLowerCase();
  if (value.includes('math') || value.includes('رياض')) return 'Mathematics';
  if (value.includes('physics') || value.includes('فيزياء')) return 'Physics';
  if (value.includes('biology') || value.includes('أحياء')) return 'Biology';
  if (value.includes('chemistry') || value.includes('كيمياء')) return 'Chemistry';
  if (value.includes('computer') || value.includes('program') || value.includes('حاسب')) return 'Computer Science';
  return 'AI & Data';
}

