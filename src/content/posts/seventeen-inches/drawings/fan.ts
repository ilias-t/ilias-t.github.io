// 2. An engine cut open. The core stays as it is; the wider the fan, the more air goes around it.
// Not one engine in particular, and to no scale. The core takes in the same rows of air at any width.
import type { Point } from './plane';
import { calm, move, watch } from './stage';

const CORE = 23, FAN = 92, EXIT = 226, TAIL = 256, END = 270; // half the core's mouth; where the fan stands, the nacelle ends, the core ends, the air stops
const ROW = 9.2, MARK = 11, GAP = 46;                         // between two rows of air, the length of a mark, and from one mark to the next
const PACE = 0.052;                                           // units a millisecond
const RUN = 4200;                                             // milliseconds the air moves before it comes to rest

const smooth = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const through = (x: number, ...points: Point[]) => { // a smooth height through [x, y] points
  const i = points.findIndex(point => x < point[0]);
  if (i === 0) return points[0][1];
  if (i < 0) return points.at(-1)![1];
  const [x0, y0] = points[i - 1], [x1, y1] = points[i];
  return y0 + (y1 - y0) * smooth((x - x0) / (x1 - x0));
};
const core = (x: number) => through(x, [108, CORE], [160, 15], [196, 14], [TAIL, 17]);          // the passage through the core
const shaft = (x: number) => through(x, [74, 0], [92, 7], [240, 7], [256, 0]);                 // which has a shaft down its middle
const casing = (x: number) => through(x, [108, CORE], [156, 35], [TAIL, 21], [END, 19]);        // the outside of the core
const wall = (x: number, r: number) => through(x, [FAN, r], [150, r + 1], [EXIT, r - 5], [END, r - 8]); // the inside of the nacelle, and the air behind it

const along = (from: number, to: number, height: (x: number) => number, step = 4) => Array.from({ length: Math.ceil((to - from) / step) + 1 }, (_, i) => { const x = Math.min(to, from + i * step); return `${x} ${height(x).toFixed(1)}`; });
const both = (draw: (side: number) => string) => draw(1) + draw(-1); // everything is drawn above the axis and below it

/** Where a row of air that comes in at height y has got to at x. */
const flow = (y: number, x: number, r: number) => y <= CORE ? shaft(x) + y * (core(x) - shaft(x)) / CORE : casing(x) + (y - CORE) * (wall(x, r) - casing(x)) / (r - CORE);

const air = (r: number, time: number) => {
  let inner = '', outer = '';
  const rows = [6, 15];
  for (let y = CORE + ROW * 0.7; y < r - 3; y += ROW) rows.push(y);
  rows.forEach((y, i) => {
    const phase = (i * 0.618 % 1) * GAP + time * PACE;
    for (let x = phase % GAP - GAP; x < END; x += GAP) {
      const from = Math.max(2, x), to = Math.min(END, x + MARK);
      if (to - from < 2) continue;
      const d = both(side => `M${from.toFixed(1)} ${(side * flow(y, from, r)).toFixed(1)}L${to.toFixed(1)} ${(side * flow(y, to, r)).toFixed(1)}`);
      if (y <= CORE) inner += d; else outer += d;
    }
  });
  return { inner, outer };
};

const parts = (r: number, time: number) => {
  const nacelle = both(side => {
    const lip = `${64} ${side * (r + 5)}`;
    return `M${lip}C${64} ${side * (r + 1)} ${76} ${side * r} ${FAN} ${side * r}L${along(FAN, EXIT, x => side * wall(x, r)).join('L')}C200 ${side * (r + 6)} 170 ${side * (r + 14)} 120 ${side * (r + 14)}C90 ${side * (r + 14)} 66 ${side * (r + 11)} ${lip}Z`;
  });
  const shell = both(side => `M${along(108, TAIL, x => side * core(x)).join('L')}L${along(108, TAIL, x => side * casing(x)).reverse().join('L')}Z`);
  const blades = both(side => `M${FAN} ${side * 7}V${side * (r - 1.5)}H${FAN + 6}V${side * 7}Z`);
  const hub = 'M74 0C80 -5 86 -7 92 -7H240L256 0L240 7H92C86 7 80 5 74 0Z';
  return { nacelle, shell, blades, hub, ...air(r, time) };
};

const NARROW = 40, WIDE = 92, FIRST = 52;
const radius = (value: number) => NARROW + (WIDE - NARROW) * value / 100;
const words = (value: number) => {
  const more = value < 25 ? 'A little of the air goes' : value < 60 ? 'Much of the air goes' : 'Most of the air goes';
  return `An engine cut open from front to back, with a ${value < 25 ? 'narrow' : value < 60 ? 'wider' : 'wide'} fan. Some of the air passes through the core in the middle. ${more} around it.`;
};

export const still = () => {
  const p = parts(radius(FIRST), 900);
  const names = [['nacelle', 'solid'], ['shell', 'solid core-shell'], ['blades', 'solid'], ['hub', 'solid'], ['inner', 'air'], ['outer', 'air around']];
  return `<svg class="plane" viewBox="0 -110 356 220" style="--w:356" role="img" aria-label="${words(FIRST)}">${names.map(([key, name]) => `<path data-part="${key}" class="${name}" d="${p[key as keyof typeof p]}"/>`).join('')}`
    + `<g transform="translate(280 0)"><text class="pixels" y="5">core</text></g><g data-part="beside" transform="translate(280 ${(-(casing(END) + wall(END, radius(FIRST))) / 2).toFixed(1)})"><text class="pixels" y="5">around</text></g></svg>`;
};

export const start = (figure: HTMLElement) => {
  const svg = figure.querySelector('svg')!, slider = figure.querySelector('input')!, part = (name: string) => svg.querySelector(`[data-part="${name}"]`)!;
  let time = 900, running: ReturnType<typeof move> | undefined, r = radius(Number(slider.value)), inside = false;
  const draw = () => {
    for (const [name, d] of Object.entries(parts(r, time))) part(name).setAttribute('d', d);
    part('beside').setAttribute('transform', `translate(280 ${(-(casing(END) + wall(END, r)) / 2).toFixed(1)})`);
  };
  const blow = () => {
    if (calm.matches || !inside) return draw();
    running?.stop();
    const began = time;
    running = move(RUN, t => { time = began + RUN * (t < 0.6 ? t : 0.6 + 0.4 * (1 - (1 - (t - 0.6) / 0.4) ** 2) / 2); draw(); }); // full pace, then slowing to a stand
  };
  slider.addEventListener('input', () => {
    const value = Number(slider.value);
    r = radius(value);
    svg.setAttribute('aria-label', words(value));
    slider.setAttribute('aria-valuetext', value < 25 ? 'narrow' : value < 60 ? 'wider' : 'wide');
    blow();
    draw();
  });
  watch(svg, { enter() { inside = true; blow(); }, leave() { inside = false; running?.stop(); } });
  draw();
};
