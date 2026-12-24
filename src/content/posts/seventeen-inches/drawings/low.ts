// 1. The first 737 stood low.
import { airplane, derive, drawing, ground, measureGap, person, place } from './plane';

export const label = 'The first 737 from the side, on the ground, with a person standing in front of its engine. The engine hangs so low that the gap beneath it, marked at least about 20 inches, reaches the person’s knee.';

export const still = () => {
  const p = airplane({ model: 0 }), { main, lowest } = derive(p), [x] = place(p)(lowest - main, 0);
  return `<svg class="plane mark-gap" viewBox="-590 -462 1180 562" style="--w:1180" role="img" aria-label="${label}">${ground}${drawing(p)}${person(p.lip - main - 40)}${measureGap(p, x)}</svg>`;
};
