/**
 * Spaced repetition (Leitner boxes). Each card sits in a box; a correct answer
 * moves it up and pushes its next review further away, a miss sends it back
 * to box 0 to be seen again in the same session.
 */
import type { Flashcard, FlashcardDeck } from '../types';
import { dayKey } from './studyStats';

/** Days until the next review for each box. */
export const BOX_DAYS = [0, 1, 3, 7, 16, 35];
const TOP_BOX = BOX_DAYS.length - 1;

export type Rating = 'again' | 'good' | 'easy';

const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

export function nextBox(card: Flashcard, rating: Rating): number {
  if (rating === 'again') return 0;
  return Math.min(TOP_BOX, card.box + (rating === 'easy' ? 2 : 1));
}

/** Days until the card comes back for this rating (0 = later in this session). */
export const daysFor = (card: Flashcard, rating: Rating) => (rating === 'again' ? 0 : BOX_DAYS[nextBox(card, rating)]);

export function review(card: Flashcard, rating: Rating, today = new Date()): Flashcard {
  const box = nextBox(card, rating);
  return { ...card, box, due: dayKey(addDays(today, daysFor(card, rating))), reps: card.reps + 1 };
}

export const isDue = (card: Flashcard, today = new Date()) => card.due <= dayKey(today);

export const dueCount = (decks: FlashcardDeck[], today = new Date()) =>
  decks.reduce((n, d) => n + d.cards.filter((c) => isDue(c, today)).length, 0);

/** Cards in the top boxes count as learned. */
export const learnedCount = (deck: FlashcardDeck) => deck.cards.filter((c) => c.box >= 3).length;

export const newCard = (id: string, front: string, back: string, today = new Date()): Flashcard => ({
  id, front, back, box: 0, due: dayKey(today), reps: 0,
});
