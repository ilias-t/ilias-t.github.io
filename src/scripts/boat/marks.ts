// The shapes the waves are drawn with, each a crest cut by hand, and how much of one stands above a level. A mark is never
// faded: as its height goes, it is cut thinner and shorter, and then it is gone. Metres, the wind blowing down the page.

import type { Point } from './water.ts';

/** A cut runs from left to right: the back of the wave, then its face. Each is a point, and then curves of three points. */
const CUTS = {
  long: [
    [-14, 0.5, -10, -0.6, -6, -0.75, -1.5, -0.25, 3, 0.25, 8, 0.5, 13, -0.4],
    [-14, 0.5, -10, 0.25, -6, 0.3, -1.5, 0.75, 3, 1.2, 8.5, 1.1, 13, -0.4],
  ],
  ridge: [
    [-12, -0.35, -9.4, -0.1, -6.8, 0.15, -4, 0.05, -0.6, -0.1, 1.8, -0.55, 5, -0.5, 7.6, -0.45, 9.6, -0.1, 11.4, -0.05],
    [-11.7, 0.2, -9.4, 0.55, -6.8, 0.75, -4, 0.72, -0.6, 0.7, 2, 0.42, 5, 0.5, 7.6, 0.55, 9.6, 0.5, 11.4, -0.05],
  ],
  heel: [
    [-8.5, -0.6, -5.5, -0.35, -2.5, -0.4, 1, -0.15, 4.5, 0.1, 7.5, 0.1, 11, -0.5],
    [-7.9, 0.35, -5.5, 0.55, -2.5, 0.72, 1, 0.75, 4.6, 0.78, 7.6, 0.5, 11, -0.5],
  ],
  pair: [
    [-11.6, 0.1, -9, -0.5, -6, -0.5, -2.4, 0.1, 0.4, 0.5, 5, -0.45, 9.6, 0.1],
    [-11.6, 0.1, -9, 0.5, -5.6, 0.6, -2.2, 0.18, 1, 0.9, 5.4, 0.75, 9.6, 0.1],
  ],
  chip: [
    [-4, 0.1, -2.4, -0.25, -0.8, -0.25, 0.6, -0.15, 1.8, -0.05, 3, -0.05, 4.4, -0.35],
    [-4, 0.1, -2.4, 0.35, -0.8, 0.5, 0.6, 0.55, 1.8, 0.6, 3.4, 0.3, 4.4, -0.35],
  ],
  tail: [
    [-11, -0.5, -7.5, 0.1, -4, -0.3, -0.5, -0.45, 2.5, -0.55, 5, -0.2, 7.6, 0.1],
    [-11, -0.5, -7.5, 0.3, -4, 0.2, -0.5, 0.35, 2.5, 0.5, 5, 0.7, 7.1, 0.95],
  ],
};

export type MarkName = keyof typeof CUTS;

export const REACH = 15;                // no mark reaches further than this from its middle
const LEAST = { long: 2, wide: 0.06 };  // a smaller piece would only be a speck
const POINTS = 16;                      // to a curve

interface Mark {
  back: Point[];
  face: Point[];
  /** From back to face, at each point. */
  widths: number[];
  widest: number;
}

const between = (a: Point, b: Point, part: number): Point => ({ x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part });
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** The points along a cut's curves. */
function trace(cut: number[]): Point[] {
  const points: Point[] = [];
  for (let c = 0; c + 7 < cut.length; c += 6) {
    for (let i = c ? 1 : 0; i <= POINTS; i++) {
      const t = i / POINTS, s = 1 - t;
      const at = (k: number) => s * s * s * cut[c + k] + 3 * s * s * t * cut[c + 2 + k] + 3 * s * t * t * cut[c + 4 + k] + t * t * t * cut[c + 6 + k];
      points.push({ x: at(0), y: at(1) });
    }
  }
  return points;
}

function carve(name: MarkName): Mark {
  const [back, face] = CUTS[name].map(trace);
  const widths = back.map((point, i) => distance(face[i], point));
  return { back, face, widths, widest: Math.max(...widths) };
}

const MARKS = Object.fromEntries(Object.keys(CUTS).map((name) => [name, carve(name as MarkName)])) as Record<MarkName, Mark>;

/** The outlines of what stands of a mark, once `place` has put it on the page and `standing` said, from 0 to 1, how high the
    water is at each point of it. */
export function cut(name: MarkName, place: (point: Point) => Point, standing: (at: Point) => number): Point[][] {
  const { back, face, widths, widest } = MARKS[name];
  const pieces: Point[][] = [];
  let upper: Point[] = [], lower: Point[] = [], deep = 0;
  let before: { back: Point; face: Point; left: number } | undefined;

  const finish = () => {
    if (upper.length > 1 && deep > LEAST.wide && distance(upper[0], upper.at(-1)!) > LEAST.long) pieces.push([...upper, ...lower.reverse()]);
    upper = [];
    lower = [];
    deep = 0;
  };

  for (let i = 0; i < back.length; i++) {
    const now = { back: place(back[i]), face: place(face[i]), left: 0 };
    now.left = widths[i] - (1 - standing(now.back)) * widest;
    if (before && before.left > 0 !== now.left > 0) { // it ends somewhere between the two points
      const end = between(between(before.back, before.face, 0.5), between(now.back, now.face, 0.5), before.left / (before.left - now.left));
      upper.push(end);
      lower.push(end);
    }
    if (now.left > 0) {
      const lost = (1 - now.left / widths[i]) / 2;
      deep = Math.max(deep, now.left);
      upper.push(between(now.back, now.face, lost));
      lower.push(between(now.face, now.back, lost));
    } else {
      finish();
    }
    before = now;
  }
  finish();
  return pieces;
}
