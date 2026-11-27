/**
 * JSON Schemas for structured output. Passed to Firebase AI Logic as
 * `responseJsonSchema` (cloud) and `responseConstraint` (on-device), so both
 * models return JSON in exactly this shape.
 */
const str = { type: 'string' };

export const SUBJECTS = ['Mathematics', 'Computer Science', 'Physics', 'Biology', 'Chemistry', 'AI & Data'];

export const LESSON_SCHEMA = {
  type: 'object',
  properties: {
    title: str,
    subject: { type: 'string', enum: SUBJECTS },
    summary: str,
    content: str,
    keyPoints: { type: 'array', items: str, minItems: 3, maxItems: 6 },
    aiNotes: str,
  },
  required: ['title', 'subject', 'summary', 'content', 'keyPoints', 'aiNotes'],
};

const QUESTION = {
  type: 'object',
  properties: {
    question: str,
    options: { type: 'array', items: str, minItems: 4, maxItems: 4 },
    correctAnswer: { type: 'integer', minimum: 0, maximum: 3 },
    explanation: str,
  },
  required: ['question', 'options', 'correctAnswer', 'explanation'],
};

export const QUIZ_SCHEMA = {
  type: 'object',
  properties: {
    title: str,
    questions: { type: 'array', items: QUESTION, minItems: 3, maxItems: 10 },
  },
  required: ['title', 'questions'],
};

/**
 * A professor's question bank, copied as written. Options may be 2 (true/false)
 * to 6 (trimmed in code). "answerFromBank" is false when the bank gives no answer and the AI chose it.
 */
export const BANK_SCHEMA = {
  type: 'object',
  properties: {
    title: str,
    subject: { type: 'string', enum: SUBJECTS },
    // No length or number bounds here: on a long nested array they make the
    // constraint too large for the model to serve. The code trims instead.
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          question: str,
          options: { type: 'array', items: str },
          correctAnswer: { type: 'integer' },
          answerFromBank: { type: 'boolean' },
          explanation: str,
        },
        required: ['question', 'options', 'correctAnswer', 'answerFromBank', 'explanation'],
      },
    },
  },
  required: ['title', 'subject', 'questions'],
};

export const CARDS_SCHEMA = {
  type: 'object',
  properties: {
    cards: {
      type: 'array',
      minItems: 4,
      maxItems: 12,
      items: { type: 'object', properties: { front: str, back: str }, required: ['front', 'back'] },
    },
  },
  required: ['cards'],
};

export type LessonJson = { title: string; subject: string; summary: string; content: string; keyPoints: string[]; aiNotes: string };
export type QuizJson = { title: string; questions: { question: string; options: string[]; correctAnswer: number; explanation: string }[] };
export type BankJson = { title: string; subject: string; questions: { question: string; options: string[]; correctAnswer: number; answerFromBank: boolean; explanation: string }[] };
export type CardsJson = { cards: { front: string; back: string }[] };
