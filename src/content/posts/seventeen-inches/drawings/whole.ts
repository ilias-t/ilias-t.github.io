// 7. Everything the essay named, on one airplane. Nothing here moves.
import { airplane, derive, drawing, ground, place, type Point } from './plane';

const label = 'The 737 MAX 8 standing on the ground, seen from the side, with five things named: the ground, the fan, the engine around it, the stabilizer at the tail, and the vane on the nose.';

export const still = () => {
  const p = airplane({ model: 2 }), { main } = derive(p), to = place(p);
  const note = ([x, y]: Point, [lx, ly]: Point, text: string, name = 'under') => `<path class="seam" d="M${x} ${y}L${lx} ${ly}"/><g transform="translate(${lx} ${ly})"><text class="pixels ${name}" y="${ly < y ? -6 : 16}">${text}</text></g>`;
  const fan = to(p.lip + 39 - main, -p.engineHeight - p.fan / 2), engine = to(p.lip + 100 - main, 28);
  return `<svg class="plane mark-all" viewBox="-800 -520 1600 676" style="--w:1600" role="img" aria-label="${label}">${ground}${drawing(p, { open: true, vane: true })}`
    + note(to(144 - main, -86), [-600, -300], 'vane') + note(fan, [fan[0], -300], 'fan') + note(engine, [engine[0] + 30, 50], 'engine')
    + note(to(1440 - main, -118), [706, 50], 'stabilizer', 'end') + `<g transform="translate(-706 50)"><text class="pixels" y="16">ground</text></g></svg>`;
};
