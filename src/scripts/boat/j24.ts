// The boat, a J/24, in numbers. No page in here: metres, seconds and radians, angles clockwise from straight up.
//
// Its speeds are the ones the Offshore Racing Congress predicts for the class, in 10 knots of wind:
// https://data.orc.org/public/od/2023/j24.od.html (a specimen certificate, VPP 2023 1.02), as are both best angles and the length.
// They are for the best sails on each course, so off the wind they count a spinnaker. What is marked "judged" is not from there.

import type { Point } from './water.ts';

const { PI, abs, cos, sin, atan2, min, max, sign, round } = Math;
export const RAD = PI / 180;
const KNOT = 1852 / 3600;

export const between = (low: number, x: number, high: number) => min(high, max(low, x));
export const turn = (angle: number) => angle - 2 * PI * round(angle / (2 * PI)); // the short way round, −π to π

export interface Boat extends Point {
  heading: number;
  speed: number;
  /** How fast it is turning. */
  rate: number;
  /** The angle of the sails to the middle of the boat, positive to the left. */
  boom: number;
  /** How far the bow points above the way it goes. */
  leeway: number;
}

export const boatAt = ({ x, y }: Point, heading: number, speed = 0): Boat =>
  ({ x, y, heading, speed, rate: 0, boom: 0, leeway: 0 });

export const LENGTH = 7.318;
export const TICK = 0.1; // seconds between two places on its track
export const BEAT = 39.6 * RAD; // the best angles up and down the wind: nothing is gained by pointing closer than either
export const RUN = 155 * RAD;
const WIND = 10 * KNOT;
export const KEEL = 4; // metres from a shore at which the boat, sail and all, would touch it. Judged

// [degrees off the wind, knots]. The certificate gives the first and last rows as speed made good, 4.09 up and 4.66 down.
const POLAR = [
  [26, 0], // judged: sails empty here, and the boat only carries its way
  [39.6, 4.09 / cos(BEAT)], [52, 5.83], [60, 5.97], [75, 6.07], [90, 6.14], [110, 6.21], [120, 6.12], [135, 5.85], [150, 5.35],
  [155, 4.66 / -cos(RUN)],
  [180.001, 4.5], // judged: slower dead before the wind than either side of it
].map(([angle, knots]) => [angle * RAD, knots * KNOT]);

export function speedAt(off: number): number {
  const angle = abs(turn(off));
  let i = 0;
  while (POLAR[i][0] < angle) i++;
  if (!i) return 0;
  const [a, u] = POLAR[i - 1], [b, v] = POLAR[i];
  return u + (v - u) * (angle - a) / (b - a);
}

/** The wind the boat feels is the wind less its own way. `off` is measured from the bow, positive over the right side. */
const apparent = (off: number, speed: number) => atan2(WIND * sin(off), WIND * cos(off) + speed);

/** Sails are let out until they just fill, 20° to the wind they feel; when that is nearly ahead they stream. Judged. */
export function trim(off: number, speed: number) {
  const felt = apparent(off, speed);
  return -sign(felt) * (abs(felt) < 24 * RAD ? min(abs(felt), 4 * RAD) : between(4 * RAD, abs(felt) - 20 * RAD, 80 * RAD));
}

/** Close to the wind a boat also slides a little sideways, so its bow points higher than it goes. Judged. */
export const slide = (off: number, speed: number) =>
  speed < 0.5 ? 0 : 4 * RAD * sign(off) * between(0, (110 * RAD - abs(off)) / (70 * RAD), 1);
