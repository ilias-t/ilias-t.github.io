// What the boat leaves behind it: a line on the water, and to either side of it the small waves flattened.

import type { Point } from './water.ts';
import type { Calm } from './waves.ts';

export const FADES = 14; // seconds a wake lasts
const SLICK = 5;         // metres to either side that are flat at first. The waves close in again from both sides
const APART = 2;         // metres between the places it is remembered by

export interface Trace extends Point {
  time: number;
}

export class Wake {
  line: Trace[] = [];
  private slick: Trace[] = [];

  /** The boat is here now, making way or lying still. */
  mark({ x, y }: Point, time: number, makesWay: boolean) {
    const recent = ({ time: then }: Trace) => time - then < FADES;
    this.line = this.line.filter(recent);
    this.slick = this.slick.filter(recent);
    if (makesWay) this.line.push({ x, y, time });
    const last = this.slick.at(-1);
    if (last && Math.hypot(last.x - x, last.y - y) <= APART) last.time = time;
    else this.slick.push({ x, y, time });
  }

  clear() {
    this.line = [];
    this.slick = [];
  }

  calmNear({ x, y }: Point, reach: number, time: number): Calm {
    const near = this.slick.filter((at) => Math.abs(at.x - x) < reach + SLICK && Math.abs(at.y - y) < reach + SLICK);
    return (at) => {
      let most = 0;
      for (const trace of near) {
        const wide = SLICK * (1 - (time - trace.time) / FADES), away = Math.hypot(at.x - trace.x, at.y - trace.y);
        if (away < wide) most = Math.max(most, 1 - (away / wide) ** 4);
      }
      return most;
    };
  }
}
