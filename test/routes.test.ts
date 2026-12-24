import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findRoute, type Order, type Scene } from '../src/scripts/boat/routes.ts';
import { boatAt } from '../src/scripts/boat/j24.ts';
import { chartWater } from '../src/scripts/boat/water.ts';
import { phone } from './phone.ts';

const wind = 10 * Math.PI / 180;
const home = { x: 47, y: 42 };
const scene: Scene = { chart: phone, wind, home, boat: boatAt(home, wind), holds: [15, 35], pace: 10 };
const water = chartWater(phone);

function find(order: Order, from = scene) {
  const route = findRoute(order, from);
  assert.ok(route);
  return route;
}

test('sent onto a word, it stops in the nearest water it can leave again', () => {
  const { spot, track } = find({ do: 'go', target: { x: 47, y: 95 } });

  assert.ok(water.room(spot) >= 9);
  assert.ok(Math.hypot(track.at(-1)!.x - spot.x, track.at(-1)!.y - spot.y) < 0.01);
});

test('home is home, however little room there is', () => {
  const away = { ...scene, boat: boatAt({ x: 12, y: 60 }, wind) };

  assert.deepEqual(find({ do: 'go', target: 'home' }, away).spot, home);
  assert.deepEqual(find({ do: 'place', target: 'home' }, away).spot, home);
});

test('a new way begins with what was still ahead on the old one', () => {
  const ahead = find({ do: 'go', target: { x: 12, y: 140 } }).track.slice(30, 66);
  const { track } = find({ do: 'go', target: { x: 83, y: 40 } }, { ...scene, boat: ahead[0], ahead });

  assert.deepEqual(track.slice(0, 16), ahead.slice(0, 16));
});

test('left alone it goes somewhere else, with room to turn', ({ mock }) => {
  let turn = 0;
  mock.method(Math, 'random', () => (turn += 0.618) % 1);
  const routes = Array.from({ length: 5 }, () => findRoute({ do: 'wander' }, scene)).filter((route) => route !== undefined);

  assert.ok(routes.length > 0); // on a narrow page there is not always a way
  for (const { spot } of routes) {
    assert.ok(Math.hypot(spot.x - home.x, spot.y - home.y) > 20);
    assert.ok(water.room(spot) >= 9);
  }
});

test('the first time, it comes in from outside the page and stops at home', () => {
  const { spot, track: [first] } = find({ do: 'arrive' });

  assert.deepEqual(spot, home);
  assert.ok(first.x < 0 || first.x > phone.width || first.y > phone.height);
});
