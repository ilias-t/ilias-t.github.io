// A very small boat, on a sea that runs with its wind. It goes where the paper is touched, and about by itself when it is left
// alone. Everything that moves is moved by `frame`, and time passes only there: when the boat is paused, for anyone who
// prefers less motion, or in a hidden tab, it stands still.

import { ask, drop, isAsking, type Found } from './ask.ts';
import { drawBoat, drawSea, drawWake, hideBoat, showBoat, sizeCanvases } from './drawing.ts';
import { onArrow, onTap } from './hands.ts';
import { boatAt, TICK, type Boat } from './j24.ts';
import { chartPage, look } from './page.ts';
import type { Order, Route, Target } from './routes.ts';
import { Wake } from './wake.ts';
import type { Point } from './water.ts';
import { Sea } from './waves.ts';

const PACE = 10;        // ten seconds of sailing pass in one. The sea keeps real time
const HOLDS = [15, 35]; // ticks it holds its course while a new way is found, or if there is no room to turn yet
const RESTS = [7, 16];  // seconds it lies still before it sets off again by itself
const LEFT = 15;        // seconds it stays where someone has sent it
const EVERY = 0.033;    // seconds between two drawings of the sea

const { min, max, sin, hypot, floor, PI } = Math;
const RAD = PI / 180;

const helm = document.querySelector<HTMLButtonElement>('.helm')!;
const pause = document.querySelector<HTMLButtonElement>('.pause')!;
const status = document.querySelector('[role="status"]')!;
const still = matchMedia('(prefers-reduced-motion: reduce)');

/** From a little right of the top, going round and back by 5° in twenty minutes. The boat, at rest, points into it. */
const MEAN_WIND = 10 * RAD;
const wind = () => MEAN_WIND + 5 * RAD * sin(Date.now() / 6e5 * PI);

interface Voyage extends Route {
  /** How many ticks of the track have passed. */
  at: number;
  /** And how many may, until the pilot has found a new way. */
  until: number;
}

let view = look();
let sea: Sea | null = null;       // there is none until the words have their faces
let boat: Boat;
let lifted = 0;                   // by the waves, −1 to 1
let voyage: Voyage | null = null; // where it is going
let wish: Target | null = null;   // where it is wanted, until there is a way
let sent = false;                 // whether it lies where someone has sent it
const wake = new Wake();

let paused = recall('localStorage', 'paused') === '1';
let clock = 0;                    // seconds that have passed
let leaves = Infinity;            // when it next sets off by itself
let last: number | null = null;   // when the last frame was
let unseen = 0;                   // seconds of the sea not drawn yet
let request = 0;

const isMoving = () => !paused && !still.matches;

// A browser may be set to keep nothing. Then the page forgets.

function recall(store: 'localStorage' | 'sessionStorage', key: string): string | null {
  try {
    return window[store].getItem(key);
  } catch {
    return null;
  }
}

function remember(store: 'localStorage' | 'sessionStorage', key: string, value: string) {
  try {
    window[store].setItem(key, value);
  } catch {}
}

// Moving

/** The boat between two ticks. */
function blend(a: Boat, b: Boat, part: number): Boat {
  const mix = (key: keyof Boat) => a[key] + (b[key] - a[key]) * part;
  return {
    x: mix('x'), y: mix('y'), heading: mix('heading'), speed: mix('speed'),
    rate: mix('rate'), boom: mix('boom'), leeway: mix('leeway'),
  };
}

function sailOn(going: Voyage, seconds: number) {
  going.at = min(going.at + seconds * PACE / TICK, going.until);
  const { track, at } = going, end = track.length - 1, tick = min(end, floor(at));
  boat = blend(track[tick], track[min(end, tick + 1)], min(1, at - tick));
  if (tick < end) return;
  voyage = null;
  if (!isAsking()) moveOn();
}

function paintSea() {
  if (sea) drawSea(sea.outlines((at, reach) => wake.calmNear(at, reach, clock)), view);
}

function paint() {
  drawBoat(boat, lifted, view);
  drawWake(wake.line, clock, view);
  paintSea();
}

function frame(now: number) {
  request = requestAnimationFrame(frame);
  const passed = (now - (last ?? now)) / 1000, seconds = min(0.05, passed);
  last = now;
  clock += seconds;
  unseen += min(0.1, passed);

  const wasSailing = voyage !== null, hadWake = wake.line.length > 0, isSeaDue = sea && unseen >= EVERY;
  if (voyage) sailOn(voyage, seconds);
  wake.mark(boat, clock, boat.speed > 0.05);
  if (hadWake) drawWake(wake.line, clock, view);

  if (sea && isSeaDue) {
    sea.pass(unseen, wind());
    lifted += ((voyage ? 0 : sea.lift(boat)) - lifted) / 5; // under way, hurried as it is, it would only shake
    unseen = 0;
    paintSea();
  }
  if (wasSailing || isSeaDue) drawBoat(boat, lifted, view);
  if (clock > leaves && !voyage && !isAsking()) command({ do: 'wander' });
}

/** Lies still a while before it goes about again. */
function rest() {
  leaves = clock + (sent ? LEFT : RESTS[0] + Math.random() * (RESTS[1] - RESTS[0]));
  sent = false;
}

/** Where it is wanted next, or nowhere for a while. */
function moveOn() {
  if (wish) go(wish);
  else rest();
}

/** It is simply there. */
function lie(spot: Point) {
  drop();
  voyage = wish = null;
  wake.clear();
  boat = boatAt(spot, wind());
  rest();
  paint();
}

// Giving orders

/** While it is under way it goes on a little, and waits there for the new way, which begins with that little. */
async function command(order: Order): Promise<Found> {
  view = look();
  const old = voyage, from = old ? floor(old.at) : 0;
  const ahead = old?.track.slice(from, from + max(...HOLDS) + 1);
  if (old) old.until = from + HOLDS[0];
  const found = await ask(order, { chart: chartPage(view), wind: wind(), home: view.home, boat, ahead, holds: HOLDS, pace: PACE });
  if (old) old.until = Infinity;
  if (found && order.do !== 'place') voyage = { ...found, at: old ? old.at - from : 0, until: Infinity };
  if (found === undefined && !voyage) rest();
  return found;
}

/** Sends it, and gives back where it is then going. `null` if it was sent elsewhere meanwhile. */
async function go(target: Target): Promise<Found> {
  const sails = isMoving();
  sent = true;
  wish = target;
  const found = await command({ do: sails ? 'go' : 'place', target });
  if (found === null) return null;
  if (found && !sails) lie(found.spot);
  if (found || !voyage) wish = null;
  return found ?? voyage ?? undefined;
}

/** The first time, it sails in from an edge. */
async function arrive() {
  remember('sessionStorage', 'arrived', '1');
  if (isMoving() && !voyage && !isAsking()) await command({ do: 'arrive' });
  showBoat();
}

// The hand

const whereItWillBe = () => (wish === 'home' ? view.home : wish ?? voyage?.spot ?? boat);

onTap(({ x: left, y: top }) => {
  view = look();
  const { left: x, top: y } = view.toMetres({ left, top, right: left, bottom: top });
  go({ x, y });
});

/** Where it went is said, since it may not be seen. */
function say(found: Found) {
  if (found === null) return;
  if (!found) {
    status.textContent = 'No way there.';
    return;
  }
  const third = (part: number, names: string[]) => names[min(2, floor(3 * part))];
  const { spot, marks } = found, turns = marks.length - 1;
  const place = `${third(spot.y / view.height, ['top', 'middle', 'bottom'])} ${third(spot.x / view.width, ['left', 'centre', 'right'])}`;
  const count = turns > 0 ? `, ${turns} ${turns > 1 ? 'turns' : 'turn'}` : '';
  status.textContent = `${voyage ? 'Sailing to' : 'At'} the ${place}${count}.`;
}

/** Each arrow moves the mark by a fifth of the page. */
onArrow(helm, async (right, down) => {
  const { width, height } = view, { x, y } = whereItWillBe();
  const within = (whole: number, to: number) => min(whole, max(0, to));
  say(await go({ x: within(width, x + right * width / 5), y: within(height, y + down * height / 5) }));
});
helm.addEventListener('click', async () => {
  const { width, height, home } = view, { x, y } = whereItWillBe();
  const isAway = hypot(x - home.x, y - home.y) > 1;
  say(await go(isAway ? 'home' : { x: 0.15 * width, y: 0.6 * height }));
});
addEventListener('keydown', ({ key }) => { if (key === 'Escape' && voyage) lie(voyage.spot); });

// Stopping and starting

/** What moves by itself can be stopped, as it is, in the middle of anything. It stays stopped on the next visit. */
function settle() {
  pause.hidden = still.matches;
  pause.textContent = paused ? 'Resume' : 'Pause';
  cancelAnimationFrame(request);
  last = null;
  if (isMoving()) {
    request = requestAnimationFrame(frame);
    if (!voyage) moveOn();
    return;
  }
  drop();
  const isOffPage = boat.x < 0 || boat.y < 0 || boat.x > view.width || boat.y > view.height;
  if (still.matches || isOffPage) lie(voyage?.spot ?? boat);
}

pause.addEventListener('click', () => {
  paused = !paused;
  remember('localStorage', 'paused', paused ? '1' : '0');
  settle();
});
still.addEventListener('change', settle);

// What lies still has to change colour too.
for (const query of ['(prefers-color-scheme: dark)', '(prefers-contrast: more)', '(forced-colors: active)']) {
  matchMedia(query).addEventListener('change', paint);
}

function openSea() {
  sea = new Sea(chartPage(view), wind(), MEAN_WIND, view.home);
}

// Another page, other shores: the boat is back in its place.
new ResizeObserver(() => {
  const { home, scale } = view;
  view = look();
  sizeCanvases(view);
  if (sea) openSea();
  if (hypot(home.x - view.home.x, home.y - view.home.y) > 0.5 || scale !== view.scale) lie(view.home);
  else paint();
}).observe(document.body);

lie(view.home);
settle();
const arrives = isMoving() && !recall('sessionStorage', 'arrived');
if (arrives) {
  leaves = Infinity;
  hideBoat();
}
document.fonts.ready.then(() => {
  openSea();
  paint();
  if (arrives) setTimeout(arrive, 300);
});
