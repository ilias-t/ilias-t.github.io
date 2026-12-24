// 5. MCAS as first designed and as delivered: what sets it off, and how far it moves the stabilizer.
import { airplane, outlines, path, round } from './plane';
import { ease, mix, move } from './stage';

const p = airplane({ model: 2, noseStance: 0, mainStance: 0 }), o = outlines(p), [hx, hy] = o.hinge;
const W = 344, FROM = 552, SPAN = 236, SCALE = W / SPAN, FOOT = 394, HIGH = FOOT + hy * SCALE; // the tail's window: where it starts, its width in inches; the belly's and the hinge's place in the drawing
const label = (x: number, y: number, text: string, name = '') => `<g transform="translate(${x} ${y})"><text class="pixels ${name}" y="5">${text}</text></g>`;

const scene = (t: number) => {
  const degrees = mix(0.6, 2.5, t), left = FROM - 10, rad = degrees * Math.PI / 180;
  // The nose from above, with a vane on each side. One is wired to MCAS; the other is not. (Which one changes from flight to flight.)
  const fin = (side: number) => `<path class="tire" d="M66 ${66 + side * 34}L82 ${66 + side * 50}H90L80 ${66 + side * 34}Z"/>`;
  const nose = `<path class="body" d="M112 32H74C44 32 14 50 8 66C14 82 44 100 74 100H112"/>${fin(-1)}${fin(1)}`
    + label(56, 16, 'vane', 'end') + label(56, 116, 'vane', 'end');
  const wires = `<path d="M74 32V42H262"/>${label(187, 30, 'steep angle', 'under')}`
    + (t < 1 ? `<path d="M146 84H${round(262 - 116 * t)}"/>` : '') + (t < 0.5 ? '<circle class="tire" cx="146" cy="84" r="2"/>' : '') + `${label(193, 72, 'heavy load', `under${t > 0.5 ? ' gone' : ''}`)}`;
  // Down from MCAS to the tail.
  const box = `<path d="M300 104V${round(HIGH - 34)}"/><rect class="box" x="262" y="22" width="76" height="82"/>${label(300, 63, 'MCAS', 'under')}`;
  const tail = `<clipPath id="tail-window"><rect y="130" width="${W}" height="138"/></clipPath><g clip-path="url(#tail-window)"><g transform="translate(${-FROM * SCALE} ${FOOT}) scale(${round(SCALE * 100) / 100})">`
    + path('fin', o.fin) + path('body', o.body)
    + `<path class="moved" d="M${hx} ${hy}L${left} ${hy}V${round(hy - (hx - left) * Math.tan(rad))}Z"/>`
    + `<path class="moved" transform="rotate(${degrees.toFixed(2)} ${hx} ${hy})" d="${path('stabilizer', o.stabilizer).match(/ d="([^"]+)/)![1]}"/>`
    + `${path('stabilizer', o.stabilizer, 'was')}<circle class="tire" cx="${hx}" cy="${hy}" r="2"/></g></g>`;
  return nose + wires + tail + box + (t === 0 || t === 1 ? label(4, FOOT + hy * SCALE - 20, t ? '2.5°' : '0.6°') : '');
};

const says = ['Both are needed. The stabilizer moves about 0.6°.', 'The angle is enough. The stabilizer moves up to 2.5°, each time.'];
const words = (t: number) => t < 0.5
  ? 'MCAS as first designed. It needs two things at once: a steep angle, from one of the two vanes on the nose, and a heavy load. It turns the stabilizer about 0.6 degrees.'
  : 'MCAS as delivered. The heavy load is no longer asked for. A steep angle from one of the two vanes on the nose is enough; the other vane is not connected. It turns the stabilizer up to 2.5 degrees each time, about four times as far.';

export const still = () => `<svg class="plane" viewBox="0 0 ${W} 268" style="--w:${W}" role="img" aria-label="${words(1)}">${scene(1)}</svg>`;

export const start = (figure: HTMLElement) => {
  const svg = figure.querySelector('svg')!, buttons = figure.querySelectorAll('button'), said = figure.querySelector('output')!;
  let state = 1, going: ReturnType<typeof move> | undefined;
  for (const button of buttons) button.addEventListener('click', () => {
    const target = +button.value, from = state;
    for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
    svg.setAttribute('aria-label', words(target));
    said.value = says[target];
    going?.stop();
    going = move(900, t => { state = mix(from, target, ease(t)); svg.innerHTML = scene(state); });
  });
};
