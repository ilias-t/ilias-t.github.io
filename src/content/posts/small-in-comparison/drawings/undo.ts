// The stabilizer's setting, apart from any airplane. While the vane reads falsely high, MCAS moves the setting by a fixed
// step from wherever it is. A correction stops it; letting go sets it off again five seconds later. (FAA, Return to Service, pp. 7-8.)
import { calm, ease, mix, move, watch } from './stage';

const LEAST = 0, MOST = 10, NEEDED = 5.5; // the scale in degrees. Where the pilot needs it is an example
const STEP = 2.5, WAIT = 5;               // degrees each time; seconds after the pilot lets go
const TRAVEL = STEP / 0.27 * 1000 / 4;    // the real motor turns 0.27 degrees a second. Shown four times as fast
const ROUNDS = 4;                         // after the first push

interface Push { from: number; to: number }
interface Moment { pushes: Push[]; fresh?: boolean; from?: number; seconds?: number }

const W = 344, SCALE = 112, ROW = 11, HEIGHT = 116; // the scale's place, and the distance between two earlier pushes above it
const x = (value: number) => +((value - LEAST) / (MOST - LEAST) * W).toFixed(1);

/** Every push so far, the newest lowest. A `fresh` one is on the scale itself; so is the wait for the next, `seconds` long still, `from` where the pilot let go. */
const scene = ({ pushes, fresh = false, from = 0, seconds = 0 }: Moment) => {
  const ticks = Array.from({ length: MOST - LEAST + 1 }, (_, i) => `M${x(i)} ${SCALE}V${SCALE - (i % 5 ? 6 : 10)}`).join('');
  const past = fresh ? pushes.slice(0, -1) : pushes, last = pushes.at(-1);
  const trace = past.map((push, i) => { const y = SCALE - 22 - ROW * (past.length - i); return `<path class="air" d="M${x(push.from)} ${y - 4}V${y + 4}M${x(push.from)} ${y}H${x(push.to)}"/>`; }).join('');
  const coming = Array.from({ length: WAIT }, (_, i) => `<g transform="translate(${x(from - STEP * (i + 1) / WAIT)} ${SCALE})"><circle class="pixels dot${i < WAIT - seconds ? ' mark' : ' faint'}" r="3"/></g>`).join('');
  const label = (value: number, y: number, text: string) => `<g transform="translate(${x(value)} ${y})"><text class="pixels under over" y="5">${text}</text></g>`;
  return `<path class="seam" d="${ticks}"/><path class="needed" d="M${x(NEEDED)} 26V${HEIGHT}"/>${label(NEEDED, 10, 'where the pilot needs it')}${trace}`
    + (fresh && last ? `<path class="mark short" d="M${x(last.from)} ${SCALE}H${x(last.to)}"/>${last.from - last.to > STEP - 0.01 ? label(last.from - STEP / 2, SCALE - 17, `${STEP}°`) : ''}` : '')
    + (seconds ? `${coming}${label(from - STEP / 2, SCALE - 17, `${seconds} s`)}` : '');
};

// A pilot who puts back a little less than was taken, each time.
const EXAMPLE = [5.5, 4.9, 4.3, 3.7, 3.1].map(from => ({ from, to: from - STEP })), END = EXAMPLE.at(-1)!.to;

export const summary = 'Each time the pilot puts the stabilizer back and lets go, MCAS moves it again five seconds later. Whatever was not put back adds up.';
const words = `The setting of a stabilizer as a mark on a scale. ${summary}`;
export const still = () => `<svg class="plane" viewBox="0 0 ${W} ${HEIGHT}" style="--w:${W}" role="img" aria-label="${words}">${scene({ pushes: EXAMPLE, fresh: true })}<rect class="unscripted" x="${x(END) - 4}" y="${HEIGHT - 16}" width="8" height="16"/></svg>`;

export const start = (figure: HTMLElement) => {
  const svg = figure.querySelector('svg')!, slider = figure.querySelector('input')!, said = figure.querySelector('output')!, again = figure.querySelector('button')!;
  let pushes: Push[] = [], moving = false, going: ReturnType<typeof move> | undefined, clock = 0;

  const draw = (moment: Partial<Moment> = {}) => { svg.innerHTML = scene({ pushes, ...moment }); };
  const tell = () => {
    const off = NEEDED - +slider.value;
    slider.setAttribute('aria-valuetext', Math.abs(off) < 0.15 ? 'where the pilot needs it' : `${Math.abs(off).toFixed(1)} degrees too far nose ${off > 0 ? 'down' : 'up'}`);
  };
  const over = () => pushes.length > ROUNDS;
  const rest = () => { clearTimeout(clock); going?.stop(); clock = 0; moving = false; };

  const ask = () => {
    said.value = over() ? 'It would go on like this.' : pushes.length > 1 ? 'Slide it back, and let go.' : 'MCAS has moved the stabilizer. Slide it back, and let go.';
    again.hidden = !over();
  };
  const push = async () => {
    rest();
    slider.step = 'any'; // the motor does not stop at the slider's steps. finer.ts has read those by now
    const from = +slider.value, to = Math.max(LEAST, from - STEP), latest = { from, to: from };
    said.value = pushes.length ? 'MCAS moves it 2.5° again, from where it was left.' : 'MCAS moves it 2.5° toward nose down.';
    pushes.push(latest);
    moving = true;
    going = move(TRAVEL, t => { latest.to = mix(from, to, ease(t)); slider.value = String(latest.to); draw({ fresh: true }); });
    if (!await going.done) return;
    moving = false;
    tell();
    ask();
  };
  const wait = (seconds: number) => {
    if (!seconds) return push();
    draw({ from: +slider.value, seconds });
    clock = window.setTimeout(wait, 1000, seconds - 1);
  };
  const letGo = () => {
    if (over()) return ask();
    rest();
    said.value = 'In five seconds MCAS moves it again.';
    wait(WAIT);
  };
  const begin = () => {
    rest();
    pushes = [];
    again.hidden = true;
    slider.value = String(NEEDED);
    tell();
    draw();
    said.value = 'This is where the pilot needs it. The vane reads falsely high.';
    clock = window.setTimeout(push, 2400);
  };

  // The pilot's own switch comes first: MCAS stops at once, and waits until it is let go.
  slider.closest('label')!.addEventListener('pointerdown', () => {
    if (!moving && !clock) return;
    rest();
    draw();
    said.value = 'Now let go.';
    const free = () => { for (const end of ['pointerup', 'pointercancel']) removeEventListener(end, free); letGo(); };
    for (const end of ['pointerup', 'pointercancel']) addEventListener(end, free);
  });
  slider.addEventListener('input', () => {
    rest();
    tell();
    draw();
    if (!over()) said.value = 'Now let go.';
  });
  slider.addEventListener('change', letGo);
  again.addEventListener('click', () => { slider.focus({ preventScroll: true }); again.textContent = 'Again'; begin(); });

  let begun = calm.matches;
  if (begun) { // nothing moves by itself: the still stands, finished, until the reader asks
    pushes = EXAMPLE;
    slider.step = 'any';
    slider.value = String(END);
    tell();
    said.value = summary;
    again.textContent = 'Try it';
    again.hidden = false;
  }
  watch(figure, { enter() { if (!begun) { begun = true; begin(); } }, leave() { if (again.hidden) { rest(); begun = false; } } });
};
