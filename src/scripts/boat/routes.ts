// Where the boat goes, and how it gets there. Looking for a way can take a quarter of a second, so pilot.ts does it in a worker.

import { BEAT, boatAt, speedAt, TICK, type Boat } from './j24.ts';
import { sail, type Passage } from './sailing.ts';
import { chartWater, type Chart, type Point, type Water } from './water.ts';

const BERTHS = [9, 12, 16]; // metres from words and edges at which it will stop, the nearest it can first
const OPEN = 20;            // metres of room in which any boat can turn round
const PATIENCE = { lying: 1000, sailing: 250 }; // milliseconds to look for a way, less when the boat is waiting for it

/** Home may move when the page does, so it goes by name. */
export type Target = Point | 'home';

export type Order =
  | { do: 'go'; target: Target }
  /** Be there, without sailing. */
  | { do: 'place'; target: Target }
  /** Left alone, go about. */
  | { do: 'wander' }
  /** Sail in, the first time. */
  | { do: 'arrive' };

export interface Scene {
  chart: Chart;
  wind: number;
  home: Point;
  boat: Boat;
  /** If it is under way, what it sails next. */
  ahead?: Boat[];
  /** How many ticks of that it may hold its course before it turns onto a new way. */
  holds: number[];
  /** How many seconds of sailing pass in one. */
  pace: number;
}

export interface Route extends Passage {
  /** Where it ends. */
  spot: Point;
}

/** The way to the nearest water the boat can reach, stop in and come home from. */
function seek(target: Target, water: Water, { home, wind, boat, ahead, holds }: Scene): Route | undefined {
  const until = performance.now() + (ahead ? PATIENCE.sailing : PATIENCE.lying);
  for (const hold of ahead ? holds : [0]) {
    const held = ahead?.slice(0, hold + 1) ?? [], start = held.at(-1) ?? boat;
    for (const berth of target === 'home' ? [0] : BERTHS) {
      if (performance.now() > until) return;
      const spot = target === 'home' ? home : water.nearest(target, berth);
      const found = spot && sail(start, spot, wind, water);
      if (!found) continue;
      const canLeave = spot === home || water.room(spot) >= OPEN || sail(found.track.at(-1)!, home, wind, water);
      if (canLeave) return { spot, marks: found.marks, track: [...held, ...found.track] };
    }
  }
}

function go(target: Target, water: Water, scene: Scene) {
  return seek(target, water, scene) ?? (scene.ahead ? undefined : seek('home', water, scene));
}

function place(target: Target, water: Water, { home }: Scene): Route {
  const spot = target === 'home' ? home : water.nearest(target, BERTHS[0]) ?? home;
  return { spot, marks: [], track: [] };
}

/** Somewhere open and not near, and home every fourth time or so. There is time to try a few places. */
function wander(water: Water, scene: Scene) {
  const { boat, home, chart: { width, height } } = scene;
  const away = (spot: Point) => Math.hypot(spot.x - boat.x, spot.y - boat.y);
  const targets: Target[] = Array.from({ length: 24 }, () => ({ x: Math.random() * width, y: Math.random() * height }))
    .filter((spot) => water.room(spot) > OPEN / 2 && away(spot) > 0.35 * Math.min(width, height))
    .slice(0, 4);
  if (away(home) > 1) {
    if (Math.random() < 0.25) targets.unshift('home');
    else targets.push('home');
  }
  for (const target of targets) {
    const route = seek(target, water, scene);
    if (route) return route;
  }
}

/** Of a few ways from the edges, one with a tack in it that takes about five seconds. */
function arrive(water: Water, scene: Scene): Route | undefined {
  const { home, wind, pace, chart: { width, height } } = scene;
  const port = wind - BEAT, starboard = wind + BEAT, speed = speedAt(BEAT);
  const routes = [
    boatAt({ x: width + 4, y: home.y + 60 }, port, speed),
    boatAt({ x: -4, y: home.y + 60 }, starboard, speed),
    boatAt({ x: 0.6 * width, y: height + 4 }, port, speed),
    boatAt({ x: 0.8 * width, y: height + 4 }, port, speed),
  ].flatMap((boat) => seek('home', water, { ...scene, boat }) ?? []);
  const cost = ({ marks, track }: Route) => Math.abs(track.length * TICK / pace - 5) + (marks.length > 1 ? 0 : 3);
  return routes.sort((a, b) => cost(a) - cost(b))[0];
}

export function findRoute(order: Order, scene: Scene): Route | undefined {
  const water = chartWater(scene.chart);
  switch (order.do) {
    case 'go': return go(order.target, water, scene);
    case 'place': return place(order.target, water, scene);
    case 'wander': return wander(water, scene);
    case 'arrive': return arrive(water, scene);
  }
}
