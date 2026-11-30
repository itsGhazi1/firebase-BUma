# BUma: your own notes, taught back to you

**BUma turns a student's own study material (a PDF, a scanned PDF, or photos of notebook pages) into a clear lesson, a quiz on exactly that material, review cards, and a study plan up to the exam.** The AI runs through **Firebase AI Logic hybrid inference**: Gemini Nano on the student's device when Chrome has it, the cloud model when it doesn't.

Built for the **#BuildHybridAI 2026** hackathon, Web (Chrome) platform.

---

## The problem

Students revise from material their teacher gave them: handouts, slides, photocopied pages, notes in a notebook. Generic AI tutors explain *a* topic, not *their* lesson, and they invent facts the exam won't ask about. Many students also study on shared or low-end laptops, with patchy internet and no budget for AI subscriptions, and they don't want their notes sent to a server for every small question.

## What BUma does

1. **Upload what you study from.** A PDF, a scanned PDF, or up to 10 phone photos of pages. Scanned pages and photos are read with AI (OCR).
2. **Get a lesson made from it.** A structured explanation in clear Arabic (or the material's language), with headings, key points, and formulas rendered properly (LaTeX).
3. **Take a quiz on that same material.** Five questions, with the explanation for every answer.
4. **Practise your professor's question bank.** Upload the bank (PDF or photos) and solve it here as a quiz. Questions and options are kept exactly as written; answers given in the bank are used, and any question without one is answered by the AI and clearly marked *AI-suggested answer*.
5. **Practise your mistakes.** One tap makes a new quiz with *different* questions on the ideas you got wrong.
6. **Ask Master Shifu, the tutor.** Select any sentence in the lesson and ask about it; answers stay grounded in your material.
7. **Remember it.** Review cards with spaced repetition (Leitner boxes), swipe or keyboard.
8. **Plan to the exam.** Pick the exam date and lessons; BUma spreads reading, cards and quizzes over the days left, and ticks tasks off as you finish them.
9. **Stay motivated.** Real study-time tracking, streaks, achievements, and a class code so a teacher can see the class's progress.

Arabic and English UI (right-to-left aware), light and dark themes, responsive from phone to desktop, read-aloud for lessons. Lessons and question banks can be deleted along with everything made from them (quizzes, cards, plan tasks).

---

## How Firebase AI Logic hybrid inference is used

All AI calls go through one module: [`src/services/ai.ts`](src/services/ai.ts). It creates `GenerativeModel`s with `getGenerativeModel(ai, { mode, inCloudParams, onDeviceParams })` from `firebase/ai`, and every call reports where it ran (`response.inferenceSource`: `on_device` or `in_cloud`), which the UI shows to the student.

**Routing, by what fits where**

| Task | Mode | Why |
| --- | --- | --- |
| Tutor question (lesson fits in the window) | `PREFER_ON_DEVICE` | Private, instant, free; works offline once Gemini Nano is downloaded |
| Lesson + quiz from a **short** PDF (≤ 4,500 chars) | `PREFER_ON_DEVICE` | Fits Gemini Nano's ~9k-token window |
| Lesson + quiz from a **long** PDF | `PREFER_IN_CLOUD` | The cloud model can read up to 20,000 chars of it |
| Reading scanned pages / photos (OCR) | `PREFER_ON_DEVICE` | JPEG input is supported on-device, so photos of private notes can stay on the device |
| Review cards, "practise my mistakes" quiz | by prompt length | Same rule |
| Settings → "Always in the cloud" | `PREFER_IN_CLOUD` for everything | Student choice, e.g. on battery or for hard maths |

**Making it work well on-device**

- **Structured output on both sides.** Lessons, quizzes, question banks and cards use a JSON Schema ([`src/services/schemas.ts`](src/services/schemas.ts)) passed as `responseJsonSchema` to the cloud model *and* as `onDeviceParams.promptOptions.responseConstraint` to Gemini Nano, so both return valid JSON in the same shape.
- **Single-turn tutor.** On-device inference answers single prompts, not multi-turn chats, so the tutor sends each question on its own with the last few messages written into the prompt ([`getStudentAIResponse`](src/services/learning.ts)). Multi-turn `startChat` would always fall back to the cloud.
- **Loading the model correctly.** Chrome requires a user gesture before the on-device model is initialised, so `model.initializeDeviceModel()` runs on the student's first tap ([`src/components/DeviceModel.tsx`](src/components/DeviceModel.tsx)). Download progress and status (ready / downloading / cloud only) are shown in the tutor header and in Settings. Until the download completes, `PREFER_ON_DEVICE` requests fall back to the cloud automatically.
- **Visible to the user.** Each tutor answer and each lesson carries a chip: *Answered on this device* or *in the cloud*.

**Other Firebase products**

- **App Check** (required by AI Logic): reCAPTCHA Enterprise in production, the debug provider in development ([`src/services/firebase.ts`](src/services/firebase.ts)).
- **Authentication** (email/password).
- **Firestore**: lessons, quizzes, results, review decks, study plan, classes. Rules in [`firestore.rules`](firestore.rules).
- **Cloud Storage** (optional, Blaze plan): keeps the original files when `VITE_FIREBASE_STORAGE_ENABLED=true`. Off by default, so the app runs on the free Spark plan; lessons are saved in Firestore either way.
- **Hosting**: [`firebase.json`](firebase.json).

---

## Run it locally

Requirements: Node 20+, a Firebase project, and for on-device AI **Chrome 139+ on desktop**.

1. **Firebase project.** In the [Firebase console](https://console.firebase.google.com): create a project → **AI Services → AI Logic → Get started** and choose the **Gemini Developer API** (free tier). This also enforces App Check for AI Logic. Then enable **Authentication → Email/Password** and create a **Firestore** database.
2. **Web app config.** Project settings → Your apps → add a Web app. Copy `.env.example` to `.env.local` and fill in the `VITE_FIREBASE_*` values.
3. **Install and start.**
   ```bash
   npm install
   npm run dev
   ```
4. **App Check debug token (development).** Open the app, open DevTools → Console, and copy the line `AppCheck debug token: "…"`. In the console go to **App Check → Apps → ⋮ → Manage debug tokens** and add it. Optionally paste it into `VITE_FIREBASE_APPCHECK_DEBUG_TOKEN` in `.env.local` so it stays the same.
5. **On-device model (Chrome).** Enable `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input`, restart Chrome. The model downloads in the background after your first tap in the app (Settings shows progress).
6. **Rules.**
   ```bash
   npm run deploy:rules
   ```

## Deploy

1. Create a score-based **reCAPTCHA Enterprise** web key in Google Cloud Fraud Defense for your deployed domain (leave checkbox challenge off). Register the key in **Firebase App Check → Apps → Fraud Defense**, then set `VITE_RECAPTCHA_ENTERPRISE_SITE_KEY` in your deployment environment.
2. `npm install -g firebase-tools`, `firebase login`, `firebase use <project-id>`.
3. `npm run deploy` (builds and deploys Hosting).

## Testing guide for judges

1. Open the app in **Chrome 139+ on desktop** with the flag above enabled, and create an account.
2. Click anywhere once: Settings → *How the tutor answers* shows the on-device model status.
3. **Upload** a short text PDF → the lesson and quiz are written; the lesson header says *Written on this device* (or *in the cloud* if Gemini Nano is not ready yet).
4. Open the **Tutor**, ask a question: the answer chip shows where it ran. Select a sentence in a lesson and press *Ask the tutor about this*.
5. Upload **photos** of a page: each page is read (OCR) and turned into a lesson.
6. Take the quiz, get something wrong, and press **Practise my mistakes**.
7. **Review**, **Study plan** and **My class** are in the navigation and account menu.
8. Settings → *Always in the cloud* switches every request to `PREFER_IN_CLOUD` for comparison.

## Project layout

```
src/
  services/ai.ts          Firebase AI Logic hybrid layer (routing, schemas, device model)
  services/learning.ts    Lessons, quizzes, tutor, cards, plan (Firestore + AI calls)
  services/ocr.ts         Page rendering (pdf.js) and photo OCR through the hybrid model
  services/schemas.ts     JSON Schemas for structured output
  components/DeviceModel.tsx   initializeDeviceModel on first tap, status UI
  pages/                  Upload, Lessons, Lesson, Tutor, Quiz, Review, Plan, Class, …
```

Stack: React 19, TypeScript, Vite, Tailwind CSS 4, Motion, Firebase JS SDK 12 (`firebase/ai`, App Check, Auth, Firestore, Storage), pdf.js, KaTeX.

## License

[Apache License 2.0](LICENSE)
