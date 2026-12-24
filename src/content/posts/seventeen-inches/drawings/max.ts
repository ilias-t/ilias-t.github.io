// 3. The 737-800 becomes the MAX 8. Two windows on one airplane, at one scale: the nose leg, and the engine under the wing.
import { airplane, derive, drawing, ground, type Measure, measureGap, outlines, path, place, stand } from './plane';
import { calm, during, mix, move, watch } from './stage';

const before = airplane({ model: 1 }), after = airplane({ model: 2 });

/** The change in the order the essay gives it: a bigger engine; up and forward, out of the way; and a longer nose leg. */
const at = (t: number) => {
  const grow = during(t, 0, 0.42), shift = during(t, 0.3, 0.75), lift = during(t, 0.6, 1);
  const turn = { fan: grow, flat: grow, lip: shift, nacelle: shift, engineHeight: shift };
  return airplane({ model: 1 + lift, ...Object.fromEntries(Object.entries(turn).map(([key, part]) => [key, mix(before[key as Measure], after[key as Measure], part)])) });
};

// Where the 737-800 had them. The new engine is wider, so it covers most of the old one: the ghost is drawn on top.
const old = outlines(before), ghost = (part: 'body' | 'cowl') => `<g transform="${stand(before)}">${path(part, old[part], 'was')}</g>`;

const words = (t: number) => t < 1
  ? 'The nose leg and the engine of the 737-800, the 737 before the MAX, standing on the ground.'
  : 'The nose leg and the engine of the 737 MAX 8, over a faint outline of the 737 before it. The engine is bigger and sits farther forward and higher, the nose leg is longer, and the gap to the ground is at least about 17 inches.';

const TOP = -180, LEFT = [-646, 78], RIGHT = [-296, 330], SPACE = 8, WIDTH = LEFT[1] + SPACE + RIGHT[1];
const view = (id: string, [from, width]: number[], x: number, inside: string) => `<g transform="translate(${x - from} 0)"><clipPath id="${id}"><rect x="${from}" y="${TOP}" width="${width}" height="300"/></clipPath><g clip-path="url(#${id})">${inside}</g></g>`;

const scene = (t: number) => {
  const p = at(t), { main, lowest } = derive(p), airframe = ground + drawing(p);
  const [x] = place(p)(lowest - main, 0), settled = t === 0 || t === 1;
  return view('nose-window', LEFT, 0, airframe + (t > 0 ? ghost('body') : '')) + view('engine-window', RIGHT, LEFT[1] + SPACE, airframe + (t > 0 ? ghost('cowl') : '') + `<g class="${settled ? '' : 'unsettled'}">${measureGap(p, x)}</g>`);
};

export const still = () => `<svg class="plane mark-gap" viewBox="0 ${TOP} ${WIDTH} ${-TOP + 40}" style="--w:${WIDTH}" role="img" aria-label="${words(1)}">${scene(1)}</svg>`;

export const start = (figure: HTMLElement) => {
  const svg = figure.querySelector('svg')!, buttons = figure.querySelectorAll('button');
  let going: ReturnType<typeof move> | undefined, waiting = 0, state = 1, aim = 1;
  const show = (t: number) => { state = t; svg.innerHTML = scene(t); };
  const name = (target: number) => {
    aim = target;
    svg.setAttribute('aria-label', words(target));
    for (const button of buttons) button.setAttribute('aria-pressed', String(+button.value === target));
  };
  const go = (target: number) => {
    clearTimeout(waiting);
    going?.stop();
    if (target === state) show(1 - target); // pressed again: see it again
    name(target);
    const from = state;
    going = move(target ? 3600 : 1600, t => show(t === 1 ? target : mix(from, target, t)));
  };
  for (const button of buttons) button.addEventListener('click', () => go(+button.value));
  if (calm.matches) { name(1); return show(1); }

  // It becomes the MAX by itself once, when it is first seen. Out of sight, it is simply finished.
  let seen = false;
  name(0); show(0);
  watch(svg, {
    enter() { if (!seen) waiting = window.setTimeout(() => { seen = true; go(1); }, 600); },
    leave() { clearTimeout(waiting); going?.stop(); if (state !== aim) show(aim); },
  });
};
