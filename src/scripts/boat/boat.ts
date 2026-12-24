// The page's side of the boat: where the shores are, where the hand is, and drawing what sailing.ts works out.
// Nothing runs unless the boat is moving or its wake is still fading.

import { BEAT, boatAt, LENGTH, speedAt, TICK, type Boat } from './j24.ts';
import { sail, type Passage } from './sailing.ts';
import { chartWater, type Point, type Shore, type Water } from './water.ts';

const PACE = 10;            // ten seconds of sailing pass in one
const BERTHS = [9, 12, 16]; // metres from words and edges at which it will stop, the nearest it can first
const OPEN = 20;            // metres of room in which any boat can turn round
const HOLDS = [0, 20];      // tenths of a second it may hold its course, if there is no room to turn yet
const PATIENCE = 250;       // milliseconds a tap may wait while the boat looks for a way
const FADES = 14;           // seconds a wake lasts
const SHADES = 24;          // and the steps it fades in
const STRAY = 10;           // pixels a finger may move and still be a tap
const TAP = 500;            // milliseconds it may stay down

/** Home may move when the page does, so it goes by name. */
type Target = Point | 'home';

interface Voyage extends Passage {
  spot: Point;
  /** How many ticks of the track have passed. */
  at: number;
}

const { min, max, abs, sin, cos, sign, hypot, floor, PI } = Math;

const page = document.body;
const helm = document.querySelector<HTMLButtonElement>('.helm')!;
const drawing = helm.querySelector<SVGSVGElement>('.boat')!;
const vessel = drawing.querySelector('g')!;
const blade = drawing.querySelector('.sail')!;
const status = document.querySelector('[role="status"]')!;
const wake = document.querySelector<HTMLCanvasElement>('.wake')!;
const pen = wake.getContext('2d')!;
const still = matchMedia('(prefers-reduced-motion: reduce)');

let scale = 1;                    // pixels in a metre
let home: Point = { x: 0, y: 0 }; // where it lies, in metres from the page's corner
let boat: Boat;                   // how it is now
let voyage: Voyage | null = null; // where it is going
let wish: Target | null = null;   // where it is wanted next, if it cannot turn before it has stopped
let trail: (Point & { time: number })[] = []; // in pixels
let clock = 0;                    // seconds it has been moving
let last: number | null = null;   // when the last frame was drawn
let running = false;

/** From the upper right, going round and back by 8° in twenty minutes. The boat, at rest, points into it. */
const wind = () => (18 + 8 * sin(Date.now() / 6e5 * PI)) * PI / 180;

// The page in metres

const size = () => ({ width: page.clientWidth / scale, height: page.offsetHeight / scale });

function toMetres({ left, top, right, bottom }: Shore): Shore {
  const corner = page.getBoundingClientRect();
  return {
    left: (left - corner.left) / scale, top: (top - corner.top) / scale,
    right: (right - corner.left) / scale, bottom: (bottom - corner.top) / scale,
  };
}

function survey() {
  scale = drawing.clientWidth / LENGTH;
  const { left, top, right, bottom } = toMetres(helm.getBoundingClientRect());
  home = { x: (left + right) / 2, y: (top + bottom) / 2 };
}

/** The shores are the words themselves, line by line, and the marks beside them. */
function chartPage(): Water {
  survey();
  const shores = [...document.querySelectorAll('.away')].map((mark) => mark.getBoundingClientRect());
  const words = document.createRange();
  const texts = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const text = texts.currentNode as Text;
    if (!text.data.trim() || text.parentElement!.closest('.unseen, script')) continue;
    words.selectNodeContents(text);
    shores.push(...words.getClientRects());
  }
  const { width, height } = size();
  return chartWater({ width, height, shores: shores.map(toMetres) });
}

// Drawing

/** The sail is one blade, main and jib together, and deeper than cloth would be, so that it can be seen. */
function bladeAt(boom: number) {
  const side = sign(boom) || 1, angle = abs(boom), belly = 1.1 * min(1, angle / 0.07);
  const at = (along: number, out: number) => {
    const x = side * (sin(angle) * along + cos(angle) * out), y = -1.5 + cos(angle) * along - sin(angle) * out;
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
  };
  return `M${at(0, 0)}C${at(0.8, 1.35 * belly)} ${at(2.9, 1.25 * belly)} ${at(4.4, 0)}Z`;
}

function drawBoat() {
  const x = (boat.x - home.x) * scale, y = (boat.y - home.y) * scale;
  drawing.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
  vessel.setAttribute('transform', `rotate(${((boat.heading + boat.leeway) * 180 / PI).toFixed(2)})`);
  blade.setAttribute('d', bladeAt(boat.boom));
}

function sizeWake() {
  const ratio = min(2, devicePixelRatio), width = page.clientWidth, height = page.offsetHeight;
  wake.width = width * ratio;
  wake.height = height * ratio;
  wake.style.width = `${width}px`;
  wake.style.height = `${height}px`;
  pen.scale(ratio, ratio);
}

function drawWake() {
  pen.clearRect(0, 0, wake.width, wake.height);
  trail = trail.filter(({ time }) => clock - time < FADES);
  if (!trail.length) return;
  pen.strokeStyle = getComputedStyle(wake).color; // each time, since the page may go from light to dark meanwhile
  for (let shade = 1, i = 1; shade <= SHADES && i < trail.length; shade++) {
    const until = clock - FADES * (1 - shade / SHADES);
    pen.beginPath();
    pen.moveTo(trail[i - 1].x, trail[i - 1].y);
    for (; i < trail.length && trail[i].time <= until; i++) pen.lineTo(trail[i].x, trail[i].y);
    pen.globalAlpha = shade / SHADES;
    pen.stroke();
  }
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

function advance(voyage: Voyage, seconds: number) {
  voyage.at += seconds * PACE / TICK;
  const { track, at } = voyage, end = track.length - 1, tick = min(end, floor(at));
  boat = blend(track[tick], track[min(end, tick + 1)], min(1, at - tick));
  if (boat.speed > 0.05) trail.push({ x: boat.x * scale, y: boat.y * scale, time: clock });
  drawBoat();
  return tick === end;
}

function frame(now: number) {
  const seconds = min(0.05, (now - (last ?? now)) / 1000);
  last = now;
  clock += seconds;
  if (voyage && advance(voyage, seconds)) {
    voyage = null;
    if (wish) go(wish);
  }
  drawWake();
  running = Boolean(voyage || trail.length);
  if (running) requestAnimationFrame(frame);
}

function set(found: Voyage) {
  voyage = found;
  if (running) return;
  sizeWake(); // the window may be on another screen by now
  running = true;
  last = null;
  requestAnimationFrame(frame);
}

/** It is simply there. */
function lie(spot: Point) {
  voyage = wish = null;
  trail = [];
  boat = boatAt(spot, wind());
  drawWake();
  drawBoat();
}

// Finding the way

/** The way to the nearest water the boat can reach, stop in and come home from, starting where it is or a little further on. */
function seek(target: Target, water: Water, from?: Boat): Voyage | undefined {
  const until = performance.now() + PATIENCE;
  const ahead = !from && voyage ? voyage.track.slice(floor(voyage.at)) : [];
  for (const hold of ahead.length ? HOLDS : [0]) {
    const held = ahead.slice(0, hold + 1), start = held.at(-1) ?? from ?? boat;
    for (const spot of target === 'home' ? [home] : BERTHS.map((berth) => water.nearest(target, berth))) {
      if (performance.now() > until) return;
      const found = spot && sail(start, spot, wind(), water);
      if (!found) continue;
      const canLeave = spot === home || water.room(spot) >= OPEN || sail(found.track.at(-1)!, home, wind(), water);
      if (canLeave) return { marks: found.marks, track: [...held, ...found.track], spot, at: 0 };
    }
  }
}

/** Sends it, and gives back where it is then going, if anywhere. */
function go(target: Target): Pick<Voyage, 'spot' | 'marks'> | undefined {
  const water = chartPage();
  wish = null;
  if (still.matches) {
    const spot = target === 'home' ? home : water.nearest(target, BERTHS[0]) ?? home;
    lie(spot);
    return { spot, marks: [] };
  }
  const found = seek(target, water);
  if (!found && voyage) {
    wish = target;
    return voyage;
  }
  const way = found ?? seek('home', water);
  if (way) set(way);
  return way;
}

/** The first time, it sails in: of a few ways from the edges, one with a tack in it that takes about five seconds. */
function arrive() {
  const water = chartPage(), { width, height } = size();
  const port = wind() - BEAT, starboard = wind() + BEAT;
  const ways = [
    boatAt({ x: width + 4, y: home.y + 60 }, port, speedAt(BEAT)),
    boatAt({ x: -4, y: home.y + 60 }, starboard, speedAt(BEAT)),
    boatAt({ x: 0.6 * width, y: height + 4 }, port, speedAt(BEAT)),
    boatAt({ x: 0.8 * width, y: height + 4 }, port, speedAt(BEAT)),
  ].flatMap((start) => seek('home', water, start) ?? []);
  const cost = ({ marks, track }: Voyage) => abs(track.length * TICK / PACE - 5) + (marks.length > 1 ? 0 : 3);
  const [best] = ways.sort((a, b) => cost(a) - cost(b));
  if (best) set(best);
}

// The hand: a tap on empty paper, or a click. A swipe is the page's, a link is a link, and words can be selected.

let down: { x: number; y: number; time: number } | null = null;

addEventListener('pointerdown', ({ isPrimary, button, target, clientX: x, clientY: y, timeStamp: time }) => {
  const onPaper = target instanceof Element && !target.closest('a, button');
  down = isPrimary && !button && onPaper ? { x, y, time } : null;
});
addEventListener('pointercancel', () => { down = null; });
addEventListener('pointerup', ({ clientX, clientY, timeStamp }) => {
  if (!down || hypot(clientX - down.x, clientY - down.y) > STRAY || timeStamp - down.time > TAP) return;
  if (!getSelection()!.isCollapsed) return;
  survey();
  const { left: x, top: y } = toMetres(new DOMRect(clientX, clientY));
  go({ x, y });
});

// The keyboard: each arrow moves the mark by a fifth of the page. Where it went is said, since it may not be seen.

const ARROWS: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

const within = (whole: number, x: number) => min(whole, max(0, x));

function say(way: ReturnType<typeof go>) {
  if (!way) {
    status.textContent = 'No way there.';
    return;
  }
  const { spot: { x, y }, marks } = way, { width, height } = size();
  const third = (part: number, names: string[]) => names[min(2, floor(3 * part))];
  const place = `${third(y / height, ['top', 'middle', 'bottom'])} ${third(x / width, ['left', 'centre', 'right'])}`;
  const turns = marks.length - 1;
  const count = turns > 0 ? `, ${turns} ${turns > 1 ? 'turns' : 'turn'}` : '';
  status.textContent = `${voyage ? 'Sailing to' : 'At'} the ${place}${count}.`;
}

helm.addEventListener('keydown', (event) => {
  const arrow = ARROWS[event.key];
  if (!arrow || event.altKey || event.metaKey || event.ctrlKey) return;
  event.preventDefault();
  const { width, height } = size(), { x, y } = voyage?.spot ?? boat;
  say(go({ x: within(width, x + arrow[0] * width / 5), y: within(height, y + arrow[1] * height / 5) }));
});
helm.addEventListener('click', () => {
  const { x, y } = voyage?.spot ?? boat, { width, height } = size();
  const isAway = hypot(x - home.x, y - home.y) > 1;
  say(go(isAway ? 'home' : { x: 0.15 * width, y: 0.6 * height }));
});
addEventListener('keydown', ({ key }) => { if (key === 'Escape' && voyage) lie(voyage.spot); });

// Another page, other shores: it is back in its place.
new ResizeObserver(() => {
  const before = { ...home, scale };
  survey();
  sizeWake();
  if (hypot(before.x - home.x, before.y - home.y) > 0.5 || before.scale !== scale) lie(home);
}).observe(page);

survey();
lie(home);
if (!still.matches && !sessionStorage.arrived) {
  drawing.style.opacity = '0';
  document.fonts.ready.then(() => setTimeout(() => {
    sessionStorage.arrived = 1;
    if (!voyage) arrive(); // unless it has been sent somewhere already
    drawing.style.opacity = '';
  }, 300));
}
