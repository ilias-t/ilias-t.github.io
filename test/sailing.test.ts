import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BEAT, boatAt, sail, TICK, type Boat, type Passage } from '../src/scripts/sailing.ts';
import { chart, type Point } from '../src/scripts/water.ts';

const RAD = Math.PI / 180;
const WIND = 18 * RAD;

// About a phone's page: a name at the top, a list in the middle, a line of links at the foot.
const water = chart(95, 170, [
  { left: 22, top: 12, right: 73, bottom: 26 },
  { left: 25, top: 70, right: 70, bottom: 120 },
  { left: 12, top: 152, right: 83, bottom: 158 },
]);
const home = { x: 47, y: 42 };
const spots = [
  { x: 12, y: 60 },
  { x: 83, y: 40 },
  { x: 12, y: 140 },
  { x: 84, y: 135 },
  { x: 47, y: 136 },
];

const angle = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const metres = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function passage(from: Point, to: Point, wind = WIND): Passage {
  const found = sail(boatAt(from, wind), to, wind, water);
  assert.ok(found, `no way from ${from.x}, ${from.y} to ${to.x}, ${to.y}`);
  return found;
}

/** The longest it points within 30° of the wind on its way, in seconds. At both ends it lies there. */
function longestTurn(track: Boat[], wind: number) {
  const into = track.map(({ heading }) => angle(heading, wind) < 30 * RAD);
  let longest = 0, ticks = 0;
  for (const tick of into.slice(into.indexOf(false), into.lastIndexOf(false))) {
    ticks = tick ? ticks + 1 : 0;
    longest = Math.max(longest, ticks * TICK);
  }
  return longest;
}

test('it stops where it was sent, head to wind, and comes home again', () => {
  for (const spot of spots) {
    for (const [from, to] of [[home, spot], [spot, home]]) {
      const end = passage(from, to).track.at(-1)!;

      assert.ok(metres(end, to) < 0.01);
      assert.equal(end.speed, 0);
      assert.ok(angle(end.heading, WIND) < 1 * RAD);
    }
  }
});

test('it never sails straight into the wind', () => {
  for (const wind of [10 * RAD, WIND, 26 * RAD]) {
    for (const spot of spots) {
      const { marks, track } = passage(spot, home, wind);

      for (const { course } of marks) assert.ok(angle(course, wind) > BEAT - 1e-6);

      assert.ok(longestTurn(track, wind) < 7);
    }
  }
});

test('to go straight upwind it tacks', () => {
  const open = chart(200, 200, []);
  const found = sail(boatAt({ x: 100, y: 180 }, 0), { x: 100, y: 40 }, 0, open);

  assert.ok(found);
  assert.ok(found.marks.some(({ course }) => course > 0) && found.marks.some(({ course }) => course < 0));
});

test('it keeps off the words', () => {
  for (const spot of spots) {
    for (const at of passage(home, spot).track) assert.ok(water.room(at) > 2);
  }
});

test('it says so when there is no way', () => {
  const wall = { left: 0, top: 80, right: 95, bottom: 90 };

  assert.equal(sail(boatAt({ x: 47, y: 40 }, WIND), { x: 47, y: 130 }, WIND, chart(95, 170, [wall])), undefined);
});

test('the nearest water to a word has the room asked for', () => {
  const place = water.nearest({ x: 47, y: 95 }, 9);

  assert.ok(place && water.room(place) >= 9);
  assert.equal(chart(10, 10, []).nearest({ x: 5, y: 5 }, 9), undefined);
});
