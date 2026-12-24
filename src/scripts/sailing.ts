// A small keelboat, sailed by its numbers. No page in here: metres, seconds and radians, angles clockwise from straight up.
//
// The boat is a J/24. Its speeds are the ones the Offshore Racing Congress predicts for the class, in 10 knots of wind:
// https://data.orc.org/public/od/2023/j24.od.html (a specimen certificate, VPP 2023 1.02), as are both best angles and the length.
// They are for the best sails on each course, so off the wind they count a spinnaker. What is marked "judged" is not from there.

import type { Point, Water } from './water.ts';

const { PI, abs, cos, sin, tan, atan2, exp, hypot, min, max, sign, round } = Math;
const RAD = PI / 180, KNOT = 1852 / 3600;
const between = (low: number, x: number, high: number) => min(high, max(low, x));
const turn = (angle: number) => angle - 2 * PI * round(angle / (2 * PI)); // the short way round, −π to π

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

/** Where to turn, and the course that leads there. */
export interface Mark extends Point {
  course: number;
}

export interface Passage {
  /** The turns on the way, the last being into the wind. */
  marks: Mark[];
  /** The boat at every `TICK` of the way. */
  track: Boat[];
}

export const boatAt = ({ x, y }: Point, heading: number, speed = 0): Boat =>
  ({ x, y, heading, speed, rate: 0, boom: 0, leeway: 0 });

// The numbers

export const LENGTH = 7.318;
export const TICK = 0.1;
export const BEAT = 39.6 * RAD; // the best angles up and down the wind: nothing is gained by pointing closer than either
const RUN = 155 * RAD;
const WIND = 10 * KNOT;
const KEEL = 4; // metres from a shore at which the boat, sail and all, would touch it. Judged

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
function trim(off: number, speed: number) {
  const felt = apparent(off, speed);
  return -sign(felt) * (abs(felt) < 24 * RAD ? min(abs(felt), 4 * RAD) : between(4 * RAD, abs(felt) - 20 * RAD, 80 * RAD));
}

/** Close to the wind a boat also slides a little sideways, so its bow points higher than it goes. Judged. */
const slide = (off: number, speed: number) =>
  speed < 0.5 ? 0 : 4 * RAD * sign(off) * between(0, (110 * RAD - abs(off)) / (70 * RAD), 1);

/** Seconds from here to there with nothing in the way: straight if the boat can lie it, otherwise in two boards. */
function timeFor(dx: number, dy: number, wind: number) {
  const distance = hypot(dx, dy), off = abs(turn(atan2(dx, -dy) - wind));
  if (off >= BEAT && off <= RUN) return distance / speedAt(off);
  const best = off < BEAT ? BEAT : RUN; // the boards are equal in speed, so only the way made along the wind counts
  return distance * cos(off) / (speedAt(best) * cos(best));
}

// Sailing it. Way is gained and lost slowly, the rudder bites less at a crawl, and at the last mark it turns
// into the wind and carries its way until it stops. All judged, against how long such a boat takes: about 4 s to tack.

const GAINS = 6, LOSES = 9; // seconds to gain way, and to lose it
const RUDDER = 24 * RAD;    // the most it turns in a second

function follow(start: Boat, marks: Mark[], wind: number): Boat[] {
  const track: Boat[] = [], boat = { ...start };
  let next = 0;
  for (let tick = 0; tick < 6000; tick++) {
    const off = turn(boat.heading - wind), mark = marks[next];
    let wanted = wind; // no marks left: up into the wind
    if (mark) {
      const ahead = (mark.x - boat.x) * sin(mark.course) - (mark.y - boat.y) * cos(mark.course);
      const aside = (mark.x - boat.x) * cos(mark.course) + (mark.y - boat.y) * sin(mark.course);
      const after = marks[next + 1];
      const lead = after ? min(2 * LENGTH, 1.15 * boat.speed / RUDDER * tan(min(abs(turn(after.course - mark.course)), 2.4) / 2)) : 0;
      if (ahead <= lead) next++;
      const settled = abs(turn(boat.heading - mark.course)) < 0.35; // once on its course, it closes on the line between the marks
      const leg = turn(mark.course - wind), free = turn(leg + (settled ? between(-0.3, aside / (3 * LENGTH), 0.3) : 0));
      wanted = wind + sign(leg) * between(BEAT, leg * free > 0 ? abs(free) : abs(leg), PI); // never closer to the wind than it can lie
    }
    const bite = RUDDER * between(0.75, boat.speed / 2, 1); // from a standstill, a backed jib turns it
    const rate = between(-bite, turn(wanted - boat.heading) / 1.2, bite);
    boat.rate += (rate - boat.rate) * TICK / 0.4;
    boat.heading += boat.rate * TICK;

    const drive = mark ? speedAt(off) : 0;
    boat.speed += (drive - boat.speed) * TICK / (drive > boat.speed ? GAINS : LOSES);
    if (!mark && abs(off) < 0.5) boat.speed -= 0.15 * TICK; // sails shaking
    boat.speed = max(0, boat.speed);
    boat.x += boat.speed * sin(boat.heading) * TICK;
    boat.y -= boat.speed * cos(boat.heading) * TICK;

    const felt = turn(wind - boat.heading), settling = 1 - exp(-TICK / 0.7);
    boat.boom += (trim(felt, boat.speed) - boat.boom) * settling;
    boat.leeway += (slide(felt, boat.speed) - boat.leeway) * settling;
    track.push({ ...boat });
    if (!mark && !boat.speed && abs(turn(wind - boat.heading)) < 0.01 && abs(boat.rate) < 0.01) break;
  }
  return track;
}

// Rounding up from full speed carries the boat on: where from the last mark it stops, and the way it takes there,
// for every 5° of course, with the wind from straight up.
const ROUNDINGS = Array.from({ length: 37 }, (_, i) => {
  const off = max(BEAT, i * 5 * RAD);
  return follow(boatAt({ x: 0, y: 0 }, off, speedAt(off)), [], 0)
    .filter((_, tick, { length }) => tick % 10 === 0 || tick === length - 1);
});
const rounding = (off: number) => ROUNDINGS[round(abs(off) / (5 * RAD))];

/** The wind over one side or the other: a way sailed on one is the mirror of the other. */
type Side = 1 | -1;
const SIDES: Side[] = [1, -1];

const onChart = ({ x, y }: Point, wind: number, side: Side): Point =>
  ({ x: side * x * cos(wind) - y * sin(wind), y: side * x * sin(wind) + y * cos(wind) });

/** Whether there is water for a rounding that stops on the spot. */
function isClear(way: Boat[], spot: Point, wind: number, side: Side, water: Water) {
  const end = onChart(way.at(-1)!, wind, side);
  return way.every((at) => {
    const { x, y } = onChart(at, wind, side);
    return water.room({ x: spot.x + x - end.x, y: spot.y + y - end.y }) >= KEEL;
  });
}

const canRoundUp = (spot: Point, wind: number, water: Water) =>
  SIDES.some((side) => ROUNDINGS.some((way) => isClear(way, spot, wind, side, water)));

/** So where to begin rounding up, to stop on the spot, coming with the wind on a given side. */
function lastMark(from: Point, spot: Point, wind: number, side: Side, water: Water) {
  const bearing = (at: Point) => turn(atan2(at.x - from.x, from.y - at.y) - wind);
  let off = bearing(spot), way = rounding(off), mark = spot;
  for (let i = 0; i < 5; i++) {
    way = rounding(off);
    const carried = onChart(way.at(-1)!, wind, side);
    mark = { x: spot.x - carried.x, y: spot.y - carried.y };
    off = bearing(mark);
  }
  const settled = off * side >= BEAT && off * side <= RUN && rounding(off) === way;
  if (settled && isClear(way, spot, wind, side, water)) return { ...mark, off };
}

// The quickest course, as a navigator would lay it off: A* over boards 6 m long on the courses the boat can sail,
// where every turn costs time and a turn through the wind costs most. The guess ahead is `timeFor`, stretched a little:
// a course a shade slower than the best, found much sooner.

const HOPE = 1.1;       // how much it is stretched
const CELL = 4;         // metres: places closer than this are one place
const PATIENCE = 60000; // places looked at before it gives up
const BOARD = 6;
const COURSES = [BEAT, 52 * RAD, 65 * RAD, 80 * RAD, 95 * RAD, 110 * RAD, 125 * RAD, 140 * RAD, RUN].flatMap((off) => [off, -off]);

interface Place extends Point {
  /** The angle off the wind it was reached on. */
  off: number;
  /** Seconds from the start. */
  spent: number;
  before?: Place;
  /** It is the last mark. */
  there?: boolean;
}

/** Seconds, judged. */
function costOfTurning(from: number, to: number) {
  if (abs(from - to) < 1e-6) return 0;
  const crosses = from * to < 0, throughWind = crosses && abs(from) + abs(to) < PI;
  return 2 + abs(turn(to - from)) / RUDDER + (throughWind ? 5 : crosses ? 3 : 0);
}

/** From the last mark back to the first, leaving out the places where it only sailed on. */
function marksTo(last: Place, wind: number): Mark[] {
  const turns: Place[] = [];
  for (let node = last; node.before; node = node.before) {
    if (!turns.length || abs(node.off - turns[0].off) > 1e-6) turns.unshift(node);
  }
  return turns.map(({ x, y, off }) => ({ x, y, course: wind + off }));
}

function plan(from: Boat, to: Point, wind: number, water: Water, berth: number): Mark[] | undefined {
  if (!canRoundUp(to, wind, water)) return;
  const queue = new Heap<Place>(), done = new Set<number>();
  const push = (node: Place) => queue.push(node, node.spent + (node.there ? 0 : HOPE * timeFor(to.x - node.x, to.y - node.y, wind)));
  push({ x: from.x, y: from.y, off: turn(from.heading - wind), spent: 0 });
  for (let looked = 0; looked < PATIENCE; looked++) {
    const node = queue.pop();
    if (!node) return;
    if (node.there) return marksTo(node, wind);
    const key = (round(node.x / CELL) * 1000 + round(node.y / CELL)) * 2 + Number(node.off > 0); // the first to reach a place on each tack is enough
    if (done.has(key)) continue;
    done.add(key);

    for (const side of SIDES) {
      const last = lastMark(node, to, wind, side, water);
      if (!last || !water.clear(node, last, berth)) continue;
      const spent = node.spent + costOfTurning(node.off, last.off) + abs(last.off) / RUDDER + hypot(last.x - node.x, last.y - node.y) / speedAt(last.off);
      push({ ...last, spent, before: node, there: true });
    }
    for (const off of COURSES) {
      const at = { x: node.x + BOARD * sin(wind + off), y: node.y - BOARD * cos(wind + off) };
      if (!water.clear(node, at, berth)) continue;
      push({ ...at, off, spent: node.spent + costOfTurning(node.off, off) + BOARD / speedAt(off), before: node });
    }
  }
}

/** Gives back the lowest rank first. */
class Heap<Value> {
  private items: { value: Value; rank: number }[] = [];

  push(value: Value, rank: number) {
    const { items } = this, item = { value, rank };
    let i = items.push(item) - 1;
    for (let up; i && items[up = (i - 1) >> 1].rank > rank; i = up) items[i] = items[up];
    items[i] = item;
  }

  pop(): Value | undefined {
    const { items } = this, top = items[0], last = items.pop();
    if (!last || !items.length) return last?.value;
    let i = 0;
    for (let down; (down = 2 * i + 1) < items.length; i = down) {
      if (down + 1 < items.length && items[down + 1].rank < items[down].rank) down++;
      if (items[down].rank >= last.rank) break;
      items[i] = items[down];
    }
    items[i] = last;
    return top.value;
  }
}

/** The whole passage, ending head to wind on the spot, or nothing if there is no way there. What the plan could not know is
    sailed out first: where the boat would touch, the chart is marked and the next plan keeps off; where it would stop
    wide of the spot, the next one allows for it. The last metre or two is spread along the way. */
export function sail(boat: Boat, spot: Point, wind: number, water: Water): Passage | undefined {
  for (const berth of [7, 4]) {
    let aim = spot, known = water;
    for (let attempt = 0; attempt < 8; attempt++) {
      const marks = plan(boat, aim, wind, known, berth);
      if (!marks) break;
      const track = follow(boat, marks, wind), end = track.at(-1)!, dx = spot.x - end.x, dy = spot.y - end.y;
      const afloat = track.findIndex((at) => water.room(at) >= KEEL);
      const touches = track.find((at, tick) => tick > afloat && water.room(at) < KEEL);
      if (touches) {
        known = known.shyOf(touches);
      } else if (hypot(dx, dy) > 2.5) {
        aim = { x: aim.x + dx, y: aim.y + dy };
      } else {
        const spread = (at: Boat, tick: number) =>
          ({ ...at, x: at.x + dx * (tick + 1) / track.length, y: at.y + dy * (tick + 1) / track.length });
        return { marks, track: track.map(spread) };
      }
    }
  }
}
