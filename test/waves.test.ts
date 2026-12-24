import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findLee } from '../src/scripts/boat/lee.ts';
import { Wake } from '../src/scripts/boat/wake.ts';
import type { Point } from '../src/scripts/boat/water.ts';
import { Sea, SET_SPEED, WAVE_SPEED, WAVELENGTH } from '../src/scripts/boat/waves.ts';
import { phone } from './phone.ts';

const WIND = 10 * Math.PI / 180;
const home = { x: 47, y: 42 };
const openSea = (shores = phone.shores) => new Sea({ ...phone, shores }, WIND, WIND, home);

const span = (outline: Point[]) => {
  const xs = outline.map(({ x }) => x), ys = outline.map(({ y }) => y);
  return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
};

test('waves run at the speed deep water gives their length, and sets at half of it', () => {
  assert.ok(Math.abs(WAVE_SPEED ** 2 - 9.81 * WAVELENGTH / (2 * Math.PI)) < 1e-9);
  assert.equal(SET_SPEED, WAVE_SPEED / 2);
});

test('the waves that are drawn run down the wind, at that speed', () => {
  const sea = openSea([]), seconds = 0.1;
  const middles = () => sea.outlines().map(span).map(({ left, top, right, bottom }) => ({ x: (left + right) / 2, y: (top + bottom) / 2 }));
  const before = middles();
  sea.pass(seconds, WIND);

  // Each is matched with the nearest a moment later. Its ends are cut anew meanwhile, so the middle one of all is asked.
  const speeds = middles()
    .map((now) => Math.min(...before.map(({ x, y }) => Math.abs((now.y - y) * Math.cos(WIND) - (now.x - x) * Math.sin(WIND) - WAVE_SPEED * seconds))))
    .sort((a, b) => a - b);
  assert.ok(speeds.length > 3);
  assert.ok(speeds[Math.floor(speeds.length / 2)] < 0.05);
});

test('no wave is ever drawn over a word', () => {
  const sea = openSea();
  let drawn = 0;
  for (let second = 0; second < 300; second++) {
    for (const outline of sea.outlines()) {
      drawn++;
      for (const { x, y } of outline) {
        const isOver = phone.shores.some(({ left, top, right, bottom }) => x > left - 1 && x < right + 1 && y > top - 1 && y < bottom + 1);
        assert.ok(!isOver, `at ${x}, ${y} after ${second} s`);
      }
    }
    sea.pass(1, WIND);
  }
  assert.ok(drawn > 300);
});

test('the water is lower in the lee of the words than in the open', () => {
  const lee = findLee({ width: 200, height: 200, shores: [{ left: 60, top: 80, right: 140, bottom: 90 }] }, 0);
  const above = lee.height({ x: 100, y: 60 }), below = lee.height({ x: 100, y: 110 });

  assert.ok(below < 0.8 * above);
  assert.ok(lee.height({ x: 100, y: 190 }) > below); // and it closes in again
  assert.equal(lee.height({ x: 100, y: 85 }), 0);
});

test('the sea stands still until time passes, and begins the same on every visit', () => {
  const sea = openSea(), before = sea.outlines();

  assert.deepEqual(sea.outlines(), before);
  assert.deepEqual(openSea().outlines(), before);
  sea.pass(0.5, WIND);
  assert.notDeepEqual(sea.outlines(), before);
});

test('a wake flattens the water behind the boat, and lets it rise again', () => {
  const wake = new Wake(), at = { x: 20, y: 20 };
  wake.mark(at, 0, true);

  assert.equal(wake.calmNear(at, 5, 0)(at), 1);
  assert.equal(wake.calmNear(at, 5, 0)({ x: 30, y: 20 }), 0);
  assert.ok(wake.calmNear(at, 5, 10)({ x: 23, y: 20 }) < wake.calmNear(at, 5, 5)({ x: 23, y: 20 }));
  assert.equal(wake.calmNear(at, 5, 14)(at), 0);
});
