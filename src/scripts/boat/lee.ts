// How high the sea can stand at each place. What reaches it comes from the directions that are open to the wind, so behind the
// words there is a lee, and it closes again further on.

import type { Chart, Point, Shore } from './water.ts';

const { cos, exp, floor, hypot, max, min, sin, sqrt } = Math;
const RAD = Math.PI / 180;

const CELL = 4;       // metres between the places it is worked out for
const SHY = [5, 13];  // metres from the words: no water moves nearer than the first, nor is hindered beyond the second
const BENDS = 30;     // metres past an end at which most of the sea has closed in again. Judged
const RAYS = Array.from({ length: 13 }, (_, i) => (i - 6) * 12 * RAD); // the directions looked in, either side of the wind
const FROM = RAYS.map((angle) => cos(angle) ** 2);                     // and how much of the sea comes from each

/** From 0 to 1, slowly at both ends. */
export function ease(x: number) {
  const part = min(1, max(0, x));
  return part * part * (3 - 2 * part);
}

export interface Lee {
  /** From 0, where no wave can stand, to 1 in open water. */
  height(at: Point): number;
  /** Square metres of open water, counting what is sheltered for less. */
  open: number;
}

const toShore = ({ left, top, right, bottom }: Shore, x: number, y: number) =>
  hypot(max(left - x, 0, x - right), max(top - y, 0, y - bottom));

/** Metres to the first shore in a direction. */
function sight(shores: Shore[], x: number, y: number, dx: number, dy: number) {
  let first = Infinity;
  for (const { left, top, right, bottom } of shores) {
    const a = (left - x) / dx, b = (right - x) / dx, c = (top - y) / dy, d = (bottom - y) / dy;
    const enters = max(min(a, b), min(c, d)), leaves = min(max(a, b), max(c, d));
    if (leaves > max(0, enters)) first = min(first, max(0, enters));
  }
  return first;
}

export function findLee({ width, height, shores }: Chart, wind: number): Lee {
  const w = Math.ceil(width / CELL) + 2, h = Math.ceil(height / CELL) + 2, heights = new Float32Array(w * h);
  const ways = RAYS.map((angle) => [sin(wind + angle), -cos(wind + angle)]);
  const all = FROM.reduce((sum, part) => sum + part, 0);

  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = i * CELL, y = j * CELL;
      const room = shores.reduce((least, shore) => min(least, toShore(shore, x, y)), Infinity);
      const comes = ways.reduce((sum, [dx, dy], n) => sum + FROM[n] * (1 - exp(-sight(shores, x, y, dx, dy) / BENDS)), 0);
      heights[j * w + i] = sqrt(comes / all) * ease((room - SHY[0]) / (SHY[1] - SHY[0]));
    }
  }

  return {
    height(at) {
      const x = min(w - 1.001, max(0, at.x / CELL)), y = min(h - 1.001, max(0, at.y / CELL));
      const i = floor(x), j = floor(y), a = x - i, b = y - j, here = j * w + i;
      return (heights[here] * (1 - a) + heights[here + 1] * a) * (1 - b) + (heights[here + w] * (1 - a) + heights[here + w + 1] * a) * b;
    },
    open: heights.reduce((sum, high) => sum + high * CELL * CELL, 0),
  };
}
