// 6. The stabilizer's setting, apart from any airplane. While the vane reads falsely high, MCAS moves the setting by a fixed
// step from wherever it is. A correction stops it; letting go sets it off again five seconds later. (FAA, Return to Service, pp. 7-8.)
import { ease, mix, move, watch } from './stage';

const LEAST = 0, MOST = 10, NEEDED = 5.5; // the scale in degrees. Where the pilot needs it is an example
const STEP = 2.5, WAIT = 5000;            // degrees each time; milliseconds after the pilot lets go
const TRAVEL = STEP / 0.27 * 1000 / 4;    // the real motor turns 0.27 degrees a second. Shown four times as fast
const ROUNDS = 4;

const W = 344, x = (value: number) => +((value - LEAST) / (MOST - LEAST) * W).toFixed(1);

const scene = (from: number, to: number, named = true) => {
  const ticks = Array.from({ length: MOST - LEAST + 1 }, (_, i) => `M${x(i)} 68V${i % 5 ? 62 : 58}`).join('');
  return `<path class="seam" d="${ticks}"/><path class="needed" d="M${x(NEEDED)} 28V72"/><g transform="translate(${x(NEEDED)} 12)"><text class="pixels under" y="5">where the pilot needs it</text></g>`
    + (from > to ? `<path class="mark short" d="M${x(from)} 68H${x(to)}"/>${named ? `<g transform="translate(${(x(from) + x(to)) / 2} 48)"><text class="pixels under" y="4">2.5°</text></g>` : ''}` : '');
};

const words = 'The setting of a stabilizer as a mark on a scale. MCAS has moved it 2.5 degrees away from where the pilot needs it, toward nose down. Each time the pilot resets it and lets go, MCAS undoes it five seconds later.';
export const still = () => `<svg class="plane" viewBox="0 0 ${W} 72" style="--w:${W}" role="img" aria-label="${words}">${scene(NEEDED, NEEDED - STEP)}<rect class="unscripted" x="${x(NEEDED - STEP) - 4}" y="56" width="8" height="16"/></svg>`;

export const start = (figure: HTMLElement) => {
  const svg = figure.querySelector('svg')!, slider = figure.querySelector('input')!, said = figure.querySelector('output')!, again = figure.querySelector('button')!;
  let moves = 0, moving = false, going: ReturnType<typeof move> | undefined, timer = 0; // how often MCAS has acted, and whether it is acting now

  const put = (value: number) => {
    slider.value = String(value);
    const off = NEEDED - value;
    slider.setAttribute('aria-valuetext', Math.abs(off) < 0.15 ? 'where the pilot needs it' : `${Math.abs(off).toFixed(1)} degrees too far nose ${off > 0 ? 'down' : 'up'}`);
  };
  const over = () => moves > ROUNDS;
  const rest = () => { clearTimeout(timer); going?.stop(); moving = false; };

  const act = async () => {
    slider.step = 'any'; // the motor does not stop at the slider's steps. finer.ts has read those by now
    const from = +slider.value, to = Math.max(LEAST, from - STEP);
    moving = true;
    said.value = moves++ ? 'MCAS undoes it.' : 'MCAS moves the stabilizer.';
    going = move(TRAVEL, t => { const now = mix(from, to, ease(t)); put(now); svg.innerHTML = scene(from, now, t === 1 && from - to > STEP - 0.01); });
    if (!await going.done) return;
    moving = false;
    said.value = over() ? 'It would go on like this.' : 'Reset the stabilizer, and let go.';
    again.hidden = !over();
  };
  const letGo = () => {
    if (over()) return;
    said.value = 'Five seconds.';
    clearTimeout(timer);
    timer = window.setTimeout(act, WAIT);
  };
  const ready = () => { rest(); moves = 0; again.hidden = true; put(NEEDED); svg.innerHTML = scene(0, 0); said.value = 'The vane reads falsely high.'; };
  const begin = () => { ready(); timer = window.setTimeout(act, 1400); };

  // The pilot's own switch comes first: MCAS stops at once, and waits until it is let go.
  slider.closest('label')!.addEventListener('pointerdown', () => {
    if (!moving) return;
    rest();
    said.value = 'Now let go.';
    const free = () => { for (const end of ['pointerup', 'pointercancel']) removeEventListener(end, free); letGo(); };
    for (const end of ['pointerup', 'pointercancel']) addEventListener(end, free);
  });
  slider.addEventListener('input', () => {
    rest();
    put(Number(slider.value));
    svg.innerHTML = scene(0, 0);
    if (!over()) said.value = 'Now let go.';
  });
  slider.addEventListener('change', letGo);
  again.addEventListener('click', () => { slider.focus({ preventScroll: true }); begin(); });

  let begun = false;
  ready();
  watch(figure, { enter() { if (!begun) { begun = true; begin(); } }, leave() { if (begun && again.hidden) { rest(); begun = false; } } });
};
