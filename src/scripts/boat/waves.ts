// The sea the boat sails on. No page in here: metres, seconds and radians, as in j24.ts, whose wind it shares.
//
// In deep water a wave travels twice as fast as the set it belongs to: it rises at the back, runs through, and goes under at
// the front. That is all that happens here. Whatever takes height from the water, a shore or a wake, cuts the wave there.

import { ease, findLee, type Lee } from './lee.ts';
import { cut, REACH, type MarkName } from './marks.ts';
import type { Chart, Point } from './water.ts';

const { PI, ceil, cos, exp, floor, hypot, max, min, round, sin, sqrt } = Math;
const RAD = PI / 180;

// What 10 knots of wind raises over about four miles of open water. The rest follows from the period, 2 s.
const PERIOD = 2;
export const WAVE_SPEED = 9.81 * PERIOD / (2 * PI);
export const SET_SPEED = WAVE_SPEED / 2;
export const WAVELENGTH = WAVE_SPEED * PERIOD;

interface Crest {
  mark: MarkName;
  /** Metres to the side of its place, and behind it. */
  aside: number;
  behind: number;
  /** Which way round it is drawn. */
  hand: 1 | -1;
}

const crest = (mark: MarkName, aside: number, behind: number, hand: 1 | -1 = 1): Crest => ({ mark, aside, behind, hand });

/** How the crests of a set may follow one another. */
const ORDERS = [
  [crest('long', 0, 0, -1), crest('chip', 9, 0.9), crest('tail', -4, 0), crest('chip', -7, -0.8, -1), crest('heel', 4, 0.3, -1)],
  [crest('pair', 0, 0, -1), crest('chip', -6, -0.5, -1), crest('ridge', 3, 0.4), crest('chip', 8, 0.7), crest('heel', -3, 0)],
  [crest('heel', 0, 0, -1), crest('tail', 7, 0.5), crest('chip', -6, 0.4), crest('ridge', 1, 0, -1), crest('chip', 11, -0.9, -1)],
];

// Judged
const SPREADS = [0.8 * WAVELENGTH, 1.7 * WAVELENGTH]; // from the middle of a set to where its waves are gone, in the least set and the greatest
const LASTS = 44, FORMS = 12; // seconds a set lives, and takes to come and to go
const FEWEST = 3;             // sets on the smallest page
const ROOM = 14000;           // and square metres of open water to each one more
const INSET = 14;             // metres from the sides at which a whole mark is still on the page
const LOW = 0.05;             // a wave this small is not looked at

interface WaveSet extends Point { // where it is in the middle of its life
  wind: number;
  age: number;
  order: Crest[];
  /** Which of the order comes first. */
  first: number;
  /** Its height at its best, up to 1. */
  full: number;
  spread: number;
}

/** From a set's middle, metres down its wind and to the side of it. */
const along = (set: WaveSet, far: number, aside: number, wind = set.wind): Point =>
  ({ x: set.x - far * sin(wind) + aside * cos(wind), y: set.y + far * cos(wind) + aside * sin(wind) });

const travelled = (set: WaveSet) => SET_SPEED * (set.age - LASTS / 2);
const heightOf = ({ age, full }: WaveSet) => full * ease(age / FORMS) * ease((LASTS - age) / FORMS);

/** Its waves are highest in its middle. */
const swell = ({ spread }: WaveSet, fromMiddle: number) => max(0, 1 - (fromMiddle / spread) ** 2);

/** The same numbers on every visit, so that the sea begins as it was composed. */
function createChance(seed: number) {
  return () => {
    seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 2 ** 32;
  };
}

/** How much of its height the water has lost at a place, from 0 to 1. */
export type Calm = (at: Point) => number;

export class Sea {
  private sets: WaveSet[] = [];
  private chance = createChance(5);
  private chart: Chart;
  private lee: Lee;
  private mean: number;
  private haven: Point;

  /** `mean` is where the wind blows from as a rule, and `haven` where the boat lies, which should have some of the waves. */
  constructor(chart: Chart, wind: number, mean: number, haven: Point) {
    this.chart = chart;
    this.lee = findLee(chart, mean);
    this.mean = mean;
    this.haven = haven;
    const many = FEWEST + round(this.lee.open / ROOM);
    for (let i = 0; i < many; i++) this.raise(wind, LASTS * (0.2 + 0.6 * ((i * 0.618) % 1)));
  }

  pass(seconds: number, wind: number) {
    for (const set of this.sets) set.age += seconds;
    const over = this.sets.filter(({ age }) => age >= LASTS).length;
    this.sets = this.sets.filter(({ age }) => age < LASTS);
    for (let i = 0; i < over; i++) this.raise(wind);
  }

  /** What can be seen of each wave. `calmNear` gives the calm in the water around a place. */
  outlines(calmNear: (at: Point, reach: number) => Calm = () => () => 0): Point[][] {
    const { width, height } = this.chart, outlines: Point[][] = [];
    for (const { mark, hand, high, wind, ...middle } of this.crests()) {
      if (middle.x < -REACH || middle.y < -REACH || middle.x > width + REACH || middle.y > height + REACH) continue;
      const c = cos(wind), s = sin(wind), calm = calmNear(middle, REACH);
      const place = ({ x, y }: Point) => ({ x: middle.x + hand * x * c - y * s, y: middle.y + hand * x * s + y * c });
      outlines.push(...cut(mark, place, (at) => high * this.lee.height(at) * (1 - calm(at))));
    }
    return outlines;
  }

  /** How far up or down the water is at a place, −1 to 1. */
  lift(at: Point): number {
    let sum = 0;
    for (const set of this.sets) {
      const dx = at.x - set.x, dy = at.y - set.y;
      const far = dy * cos(set.wind) - dx * sin(set.wind) - travelled(set), aside = dx * cos(set.wind) + dy * sin(set.wind);
      const phase = 2 * PI * (far - (WAVE_SPEED - SET_SPEED) * set.age) / WAVELENGTH;
      sum += heightOf(set) * swell(set, far) * exp(-((aside / 12) ** 2)) * cos(phase);
    }
    return max(-1, min(1, sum)) * this.lee.height(at);
  }

  /** The crests now above water, each with its place on the page and its height. */
  private *crests() {
    for (const set of this.sets) {
      const gone = (WAVE_SPEED - SET_SPEED) * set.age, tall = heightOf(set); // how far its waves have run ahead of it
      for (let k = ceil((gone - set.spread) / WAVELENGTH); k * WAVELENGTH < gone + set.spread; k++) {
        const fromMiddle = gone - k * WAVELENGTH, high = tall * swell(set, fromMiddle);
        if (high < LOW) continue;
        const { order, first, wind } = set, { mark, hand, aside, behind } = order[(k + first + 10 * order.length) % order.length];
        yield { ...along(set, travelled(set) + fromMiddle - behind, aside), mark, hand, high, wind };
      }
    }
  }

  /** A new set comes where there is open water for the best of its run, and no other near. The places are chosen for the mean
      wind, so that the sea begins as it was composed, whatever the wind is just now. */
  private raise(wind: number, age = 0) {
    const tries = Array.from({ length: 40 }, () => this.propose(wind, age));
    const worths = tries.map((set) => this.worth(set));
    this.sets.push(tries[worths.indexOf(max(...worths))]);
  }

  private propose(wind: number, age: number): WaveSet {
    const { chance } = this, { width, height } = this.chart, great = sqrt(chance());
    return {
      x: INSET + chance() * (width - 2 * INSET),
      y: chance() * height,
      wind: wind + (chance() - 0.5) * 8 * RAD,
      age,
      order: ORDERS[floor(chance() * ORDERS.length)],
      first: floor(chance() * 5),
      full: 0.6 + 0.4 * great,
      spread: SPREADS[0] + (SPREADS[1] - SPREADS[0]) * great,
    };
  }

  private worth(set: WaveSet): number {
    const { width, height } = this.chart, { mean, haven } = this;
    const middle = (set: WaveSet) => along(set, travelled(set), 0, mean);
    let worth = 0;
    for (const part of [-0.15, 0, 0.15]) {
      for (const aside of [-8, 0, 8]) {
        const at = along(set, part * SET_SPEED * LASTS, aside, mean);
        if (at.x > 0 && at.y > 0 && at.x < width && at.y < height) worth += this.lee.height(at) ** 2;
      }
    }
    const here = middle(set);
    for (const other of this.sets) { // all go at one speed, so those apart now stay apart
      const there = middle(other);
      worth *= min(1, hypot(there.x - here.x, there.y - here.y) / 60);
    }
    return worth * (1 + exp(-((set.x - haven.x) ** 2 + (set.y - haven.y) ** 2) / 900));
  }
}
