// One fault, two versions of MCAS. The same vane reads falsely high; the first version stops there, the one delivered moves the tail.
import { airplane, outlines, path, round } from './plane';
import { calm, during, ease, mix, move } from './stage';

const p = airplane({ model: 2, noseStance: 0, mainStance: 0 }), o = outlines(p), [hx, hy] = o.hinge;
const W = 344, FROM = 552, SPAN = 236, SCALE = W / SPAN, FOOT = 394, HIGH = FOOT + hy * SCALE; // the tail's window: where it starts, its width in inches; the belly's and the hinge's place in the drawing
const STEP = 2.5;                         // degrees
const REACHED = 0.4, RUN = 2200;          // how much of a run the reading takes to get to MCAS; milliseconds for a whole one
const LOW = 104, TAIL = HIGH - 34;        // the foot of MCAS, and where its wire meets the tail

const label = (x: number, y: number, text: string, name = '') => `<g transform="translate(${x} ${y})"><text class="pixels ${name}" y="5">${text}</text></g>`;

/** `dropped`: how far the second condition is gone, 0 in the first version and 1 in the one delivered. `run`: how far the false reading has got. */
const scene = (dropped: number, run: number) => {
  const reading = during(run, 0, REACHED), command = during(run, REACHED, 0.55), degrees = STEP * during(run, 0.55, 1);
  // The nose from above, with a vane on each side. One is wired to MCAS; the other is not. (Which one changes from flight to flight.)
  const fin = (side: number, name: string) => `<path class="${name}" d="M66 ${66 + side * 34}L82 ${66 + side * 50}H90L80 ${66 + side * 34}Z"/>`;
  const nose = `<path class="body" d="M112 32H74C44 32 14 50 8 66C14 82 44 100 74 100H112"/>${fin(-1, run > 0 ? 'moved' : 'tire')}${fin(1, 'tire')}`
    + label(56, 16, 'vane', 'end') + label(56, 116, 'vane', 'end');
  const wire = (d: string, lit: boolean) => `<path${lit ? ' class="mark"' : ''} d="${d}"/>`;
  const wires = wire('M74 32V42H262', false) + (run ? wire(`M74 32V42H${mix(74, 262, reading)}`, true) : '') + label(187, 28, 'steep angle', 'under')
    + (dropped < 1 ? wire(`M146 84H${mix(262, 146, dropped)}`, false) : '') + (dropped < 0.5 ? '<circle class="box" cx="146" cy="84" r="4"/>' : '') + label(204, 70, 'hard turn', `under${dropped > 0.5 ? ' gone' : ''}`);
  const down = wire(`M300 ${LOW}V${TAIL}`, false) + (command ? wire(`M300 ${LOW}V${mix(LOW, TAIL, command)}`, true) : '');
  const box = `<rect class="box" x="262" y="22" width="76" height="${LOW - 22}"/>${label(300, 63, 'MCAS', 'under')}`;

  const left = FROM - 10, outline = path('stabilizer', o.stabilizer, degrees ? 'moved' : 'surface');
  const stabilizer = degrees
    ? `<path class="moved" d="M${hx} ${hy}L${left} ${hy}V${round(hy - (hx - left) * Math.tan(degrees * Math.PI / 180))}Z"/><g transform="rotate(${degrees.toFixed(2)} ${hx} ${hy})">${outline}</g>${path('stabilizer', o.stabilizer, 'was')}`
    : outline;
  const tail = `<clipPath id="tail-window"><rect y="130" width="${W}" height="138"/></clipPath><g clip-path="url(#tail-window)"><g transform="translate(${-FROM * SCALE} ${FOOT}) scale(${round(SCALE)})">`
    + `${path('fin', o.fin)}${path('body', o.body)}${stabilizer}<circle class="tire" cx="${hx}" cy="${hy}" r="2"/></g></g>`;
  return nose + wires + down + tail + box + (run === 1 ? label(4, HIGH - 20, `${STEP}°`) : '');
};

const says = {
  rest: 'The airplane flies level, and the vane reads true.',
  fired: ['There is no hard turn, so the stabilizer stays still.', 'The angle alone is enough, and the stabilizer turns 2.5°.'],
};
const words = (version: number, fired: boolean) => (version
  ? 'MCAS as delivered. A steep angle from one of the two vanes on the nose is enough; a hard turn is no longer asked for.'
  : 'MCAS as first designed. It needs two things at once: a steep angle, from one of the two vanes on the nose, and a hard turn.')
  + ` The other vane is not used on this flight. ${fired ? `That one vane reads falsely high. ${says.fired[version]}` : says.rest}`;

export const still = () => `<svg class="plane" viewBox="0 0 ${W} 268" style="--w:${W}" role="img" aria-label="${words(1, true)}">${scene(1, 1)}</svg>`;

export const start = (figure: HTMLElement) => {
  const svg = figure.querySelector('svg')!, versions = figure.querySelectorAll<HTMLButtonElement>('.switch button'), fault = figure.querySelector('.fault')!, said = figure.querySelector('output')!;
  let version = 1, dropped = 1, fired = true, going: ReturnType<typeof move> | undefined;

  const name = () => {
    svg.setAttribute('aria-label', words(version, fired));
    for (const button of versions) button.setAttribute('aria-pressed', String(+button.value === version));
  };
  const fire = async () => {
    going?.stop();
    fired = true;
    dropped = version;
    said.value = 'The vane reads falsely high.';
    const end = version ? 1 : REACHED;
    going = move(RUN * end, t => { svg.innerHTML = scene(dropped, end * t); });
    if (!await going.done) return;
    said.value = says.fired[version];
    name();
  };
  const pick = async (next: number) => {
    going?.stop();
    version = next;
    name();
    const from = dropped;
    going = move(600, t => { dropped = mix(from, next, ease(t)); svg.innerHTML = scene(dropped, 0); });
    if (await going.done && fired) fire(); // the same fault, in the other version
  };

  for (const button of versions) button.addEventListener('click', () => pick(+button.value));
  fault.addEventListener('click', fire);
  if (calm.matches) return;
  version = dropped = 0;
  fired = false;
  name();
  said.value = says.rest;
  svg.innerHTML = scene(0, 0);
};
