// Typing speed test: the passages, and how speed and accuracy are worked out.
// Speed uses the usual rule that a "word" is five characters, spaces included, so
// results compare with other typing tests.

export const DURATIONS = [15, 30, 60, 120] as const;
export type Duration = (typeof DURATIONS)[number];
export const DEFAULT_DURATION: Duration = 60;

/** Plain passages written for this page. No rare words or symbols. */
export const PASSAGES = [
  'The morning train was late again, so she opened her notebook and started planning the week. There were letters to answer, a birthday to remember and a garden that needed water before the weekend.',
  'A good cup of tea needs fresh water, a warm pot and a little patience. Let the leaves sit for three or four minutes, then pour slowly and enjoy the quiet moment before the day begins.',
  'The library on the corner opens at nine and closes at six. Children come in after school to read comics, while older visitors sit by the window with newspapers and long novels.',
  'Learning to type well is mostly about rhythm. Keep your eyes on the screen, rest your fingers on the home row and let each key come from the finger closest to it.',
  'Our team met on Friday to review the plan. We agreed to finish the design first, test it with five people and then decide which features matter most for the first release.',
  'The river was calm that evening. A few boats drifted past the old bridge, and the lights from the houses along the bank made long yellow lines across the dark water.',
  'When you pack for a short trip, start with a list. Choose clothes that match each other, bring one warm layer and leave room in the bag for anything you buy along the way.',
  'Every small habit adds up over time. Reading ten pages a day, walking after lunch or writing one honest sentence in a journal can change a year more than one big promise.',
  'The bakery smelled of fresh bread and cinnamon. A line of people waited by the door, and the baker smiled as she wrapped warm rolls in brown paper for each customer.',
  'Rain tapped on the roof all afternoon. Inside, the family played cards at the kitchen table, laughed at old stories and forgot about the clock until the soup was ready.',
  'A clear email has one main point. Put it in the first line, add only the details the reader needs, and end with the question you want answered or the date you need it by.',
  'The hikers reached the top just before noon. Below them the valley spread out in green and gold, and a small village sat beside a lake that looked like a piece of sky.',
] as const;

/** A long text from shuffled passages, so fast typists never run out. */
export function buildText(random: () => number = Math.random, passages: readonly string[] = PASSAGES, count = 6): string {
  const order = [...passages];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const picked: string[] = [];
  for (let i = 0; i < count; i++) picked.push(order[i % order.length]);
  return picked.join(' ');
}

export type CharState = 'correct' | 'wrong' | 'pending';

/** The state of each target character for what has been typed so far. */
export function charStates(target: string, typed: string): CharState[] {
  return [...target].map((ch, i) => (i >= typed.length ? 'pending' : typed[i] === ch ? 'correct' : 'wrong'));
}

export interface Score {
  /** Net words per minute: correct characters / 5 per minute. */
  wpm: number;
  /** Everything typed / 5 per minute, mistakes included. */
  raw: number;
  /** Share of keystrokes that were right the first time, 0-100. */
  accuracy: number;
  correct: number;
  wrong: number;
}

/**
 * Score a run. `keys` and `misses` count every character typed (insertions) and
 * the ones that didn't match, so mistakes fixed with Backspace still lower accuracy.
 */
export function score(target: string, typed: string, ms: number, keys: number, misses: number): Score {
  let correct = 0;
  let wrong = 0;
  for (let i = 0; i < typed.length && i < target.length; i++) {
    if (typed[i] === target[i]) correct++;
    else wrong++;
  }
  const minutes = ms / 60_000;
  const wpm = minutes > 0 ? Math.round(correct / 5 / minutes) : 0;
  const raw = minutes > 0 ? Math.round(typed.length / 5 / minutes) : 0;
  const accuracy = keys > 0 ? Math.round(((keys - Math.min(misses, keys)) / keys) * 1000) / 10 : 100;
  return { wpm, raw, accuracy, correct, wrong };
}

/** A friendly word for a speed, for the result card. */
export function band(wpm: number): string {
  if (wpm < 25) return 'Getting started';
  if (wpm < 40) return 'Steady';
  if (wpm < 55) return 'Average';
  if (wpm < 75) return 'Fast';
  if (wpm < 100) return 'Very fast';
  return 'Expert';
}
