// Asking the pilot. Only the last question counts: when another is asked, or it no longer matters, the one before is dropped.

import type { Answer, Question } from './pilot.ts';
import type { Order, Route, Scene } from './routes.ts';

/** `undefined` if there is no way, `null` if the question was dropped. */
export type Found = Route | undefined | null;

let pilot = hire();
let questions = 0;
let answer: ((found: Found) => void) | null = null;

/** Without a pilot there is no way to anywhere, and the boat stays where it lies. */
function hire(): Worker | null {
  try {
    const worker = new Worker(new URL('./pilot.ts', import.meta.url), { type: 'module' });
    worker.addEventListener('message', ({ data: { id, route } }: MessageEvent<Answer>) => { if (id === questions) reply(route); });
    worker.addEventListener('error', () => {
      pilot = null;
      reply(undefined);
    });
    return worker;
  } catch {
    return null;
  }
}

function reply(found: Found) {
  answer?.(found);
  answer = null;
}

export const isAsking = () => answer !== null;

export const drop = () => reply(null);

export function ask(order: Order, scene: Scene): Promise<Found> {
  drop();
  return new Promise((resolve) => {
    answer = resolve;
    const question: Question = { id: ++questions, order, scene };
    if (pilot) pilot.postMessage(question);
    else reply(undefined);
  });
}
