// The 737-800 becomes the MAX 8 in two steps: a wider engine, and then room for it.
// Two windows on one airplane, at one scale: the nose leg, and the engine under the wing.
import { airplane, clearance, derive, drawing, ground, type Measure, measureGap, outlines, path, place, stand } from './plane';
import { calm, during, ease, mix, move, watch } from './stage';

const LAST = 2, PACE = 1700; // the steps are 0, 1 and 2; milliseconds from one to the next
const REST = 1000;           // and how long it stands at the middle one when it plays by itself

const before = airplane({ model: 1 }), after = airplane({ model: 2 });

/** The airplane at a step, or between two. The engine moves up and forward first, and the longer nose leg follows. */
const at = (step: number) => {
  const grow = ease(step), shift = during(step, 1, 1.6), lift = during(step, 1.4, 2);
  const turn = { fan: grow, flat: grow, lip: shift, nacelle: shift, engineHeight: shift };
  return airplane({ model: 1 + lift, ...Object.fromEntries(Object.entries(turn).map(([key, part]) => [key, mix(before[key as Measure], after[key as Measure], part)])) });
};

// Where the 737-800 had them. The new engine is wider, so it covers most of the old one: the ghost is drawn on top.
const old = outlines(before), ghost = (part: 'body' | 'cowl') => `<g transform="${stand(before)}">${path(part, old[part], 'was')}</g>`;

const words = [
  'The nose leg and the engine of the 737-800, the 737 before the MAX, standing on the ground. The gap under the engine is at least about 19 inches.',
  'The same airplane with the wider engine of the MAX in the old place, over a dashed outline of the old engine. The gap has shrunk to about 14 inches.',
  'The 737 MAX 8, over a dashed outline of the 737-800. The wider engine sits farther forward and higher, the nose leg is longer, and the gap is at least about 17 inches.',
];

const TOP = -152, FOOT = 32, NOSE = [-642, 64], ENGINE = [-288, 250], SPACE = 8, WIDTH = NOSE[1] + SPACE + ENGINE[1];
const view = (id: string, [from, width]: number[], x: number, inside: string) => `<g transform="translate(${x - from} 0)"><clipPath id="${id}"><rect x="${from}" y="${TOP}" width="${width}" height="${FOOT - TOP}"/></clipPath><g clip-path="url(#${id})">${inside}</g></g>`;

const scene = (step: number) => {
  const p = at(step), { main, lowest } = derive(p), airframe = ground + drawing(p);
  const [x] = place(p)(lowest - main, 0);
  const gap = step === 1 ? measureGap(p, x, `about ${clearance(p).toFixed(0)} in`) : measureGap(p, x); // Boeing gives the other two
  return view('nose-window', NOSE, 0, airframe + (step > 0 ? ghost('body') : ''))
    + view('engine-window', ENGINE, NOSE[1] + SPACE, airframe + (step > 0 ? ghost('cowl') : '') + `<g class="${Number.isInteger(step) ? '' : 'unsettled'}">${gap}</g>`);
};

export const still = () => `<svg class="plane mark-gap" viewBox="0 ${TOP} ${WIDTH} ${FOOT - TOP}" style="--w:${WIDTH}" role="img" aria-label="${words[LAST]}">${scene(LAST)}</svg>`;

export const start = (figure: HTMLElement) => {
  const svg = figure.querySelector('svg')!, buttons = figure.querySelectorAll('button');
  let step = LAST, going: ReturnType<typeof move> | undefined, waiting = 0;
  const show = (to: number) => { step = to; svg.innerHTML = scene(to); };
  const name = (target: number) => {
    svg.setAttribute('aria-label', words[target]);
    for (const button of buttons) button.setAttribute('aria-pressed', String(+button.value === target));
  };
  const rest = () => { clearTimeout(waiting); going?.stop(); };
  const go = (target: number) => {
    rest();
    if (target === step) show(target ? target - 1 : 1); // pressed again: see it again
    name(target);
    const from = step;
    going = move(PACE * Math.abs(target - from), t => show(t === 1 ? target : mix(from, target, t)));
    return going.done;
  };
  // It plays by itself once, when it is first seen. Out of sight, it is simply finished.
  let played = false, aim = LAST;
  const play = async () => { played = true; if (await go(1)) waiting = window.setTimeout(go, REST, LAST); };
  for (const button of buttons) button.addEventListener('click', () => { played = true; aim = +button.value; go(aim); });
  if (calm.matches) return;
  name(0); show(0);
  watch(svg, {
    enter() { if (!played) waiting = window.setTimeout(play, 600); },
    leave() { rest(); if (played && step !== aim) { name(aim); show(aim); } },
  });
};
