// A link's rule parts where the hand is, and the halves stand up as brackets at its ends. When the hand leaves they lie down.
//
// A link is held by the mouse over it, a finger pressing it, the keyboard's focus, or by having been followed. Whichever lets
// go last calls `settle`, and the brackets lie down.
//
// A link that was followed keeps its brackets until the next page is there, and still has them when you come back. Then they
// lie down too: this is where you were.

import './touch'; // for `press` and `letgo`

const STEM = 0.42, FOOT = 0.28, TOP = 0.71; // the [ of Libertinus Mono, in ems: how far out, how wide, how high
const SURE = { mouse: 40, touch: 70 };      // milliseconds on a link before it parts, so passing over the list leaves it alone
const PLACE = 700;                          // milliseconds the brackets stay once you are back, for the eye to find them
const PATIENCE = 4000;                      // and after which the next page is not going to come

type Link = HTMLAnchorElement;

interface Brackets {
  pen: SVGSVGElement;
  halves: SVGPathElement[];
  /** The width of the words, which is that of the rule. */
  words: number;
  /** Where the words begin along the left half's path, and where they end along the right's. */
  starts: number[];
}

const links = [...document.querySelectorAll<Link>('[data-brackets] a')];
const drawn = new Map<Link, Brackets>();
const ink = document.createElement('canvas').getContext('2d')!;

let over: Link | null = null; // the link under the mouse
let sure = 0;                 // the wait before a link parts
let waiting = 0;              // the wait before a followed link is let go
let backwards = false;        // which way the keyboard is going

const isHeld = (link: Link) => link === over || link.matches('.pressed, .followed, :focus-visible');

// Drawing

function svg<Name extends 'svg' | 'path'>(name: Name, attributes: Record<string, string>) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}

/** Each half is one path: down the bracket, then along the whole rule. `null` for a title on two lines, which keeps its underlines. */
function draw(link: Link): Brackets | null {
  const text = document.createRange();
  text.selectNode(link.firstChild!);
  const lines = [...text.getClientRects()].filter((line) => line.width);
  if (lines.length !== 1) return null;

  const style = getComputedStyle(link), em = parseFloat(style.fontSize);
  const [line] = lines, box = link.getBoundingClientRect();
  // In a list on a phone the row is the target, and the link in it is not positioned.
  const frame = (style.position === 'static' && link.offsetParent || link).getBoundingClientRect();

  // The browser's own underline, to the pixel.
  ink.font = `${style.fontSize} ${style.fontFamily}`; // style.font is empty in forced colours
  const baseline = Math.round(line.top + Math.round(ink.measureText('').fontBoundingBoxAscent)) - Math.round(frame.top);
  const rule = Math.round(baseline + 0.3 * em) + 0.5;

  const icon = link.querySelector('.away')?.getBoundingClientRect();
  const width = (icon ?? line).right - box.left;
  const stem = Math.round(STEM * em), foot = FOOT * em, height = Math.round(rule - baseline + TOP * em);
  const left = 0.5 - stem, right = Math.round(width) + stem - 0.5, top = rule - height;

  const halves = [
    svg('path', { d: `M${left + foot} ${top}H${left}V${rule}H${width}` }),
    svg('path', { d: `M${right - foot} ${top}H${right}V${rule}H0` }),
  ];
  const pen = svg('svg', { class: 'brackets', 'aria-hidden': 'true' });
  pen.style.left = `${Math.round(box.left - frame.left)}px`;
  pen.style.setProperty('--bracket', `${foot + height + foot}px`);
  pen.append(...halves);

  const brackets = { pen, halves, words: line.width, starts: [foot + height - left, foot + height + right - line.width] };
  drawn.set(link, brackets);
  return brackets;
}

/** Lying, the halves meet at `x`. */
function part(link: Link, { halves, words, starts }: Brackets, x: number) {
  const meet = Math.min(words, Math.max(0, x - link.getBoundingClientRect().left));
  [meet, words - meet].forEach((length, i) => {
    halves[i].style.setProperty('--length', `${length}px`);
    halves[i].style.setProperty('--from', `${starts[i]}px`);
  });
}

function erase(link: Link) {
  drawn.get(link)?.pen.remove();
  drawn.delete(link);
  link.classList.remove('bracketed', 'standing');
}

// Moving

function stand(link: Link, x: number) {
  link.classList.remove('parting');
  const brackets = drawn.get(link) ?? draw(link);
  if (!brackets) return;
  part(link, brackets, x);
  if (!brackets.pen.isConnected) link.append(brackets.pen);
  link.classList.add('bracketed');
  brackets.pen.getBoundingClientRect(); // lying first, so there is somewhere to rise from
  link.classList.add('standing');
}

function standAtOnce(link: Link) {
  stand(link, 0);
  for (const move of link.getAnimations({ subtree: true })) move.finish();
}

async function settle(link: Link, x: number) {
  const brackets = drawn.get(link);
  if (!brackets || isHeld(link)) return;
  part(link, brackets, x);
  link.classList.remove('standing');
  await Promise.allSettled(link.getAnimations({ subtree: true }).map((move) => move.finished));
  if (!link.matches('.standing')) erase(link);
}

// Away, and back

function follow(link: Link, x: number) {
  clearTimeout(sure);
  letFollowedGo();
  letFollowedGoAfter(PATIENCE);
  stand(link, x);
  link.classList.add('followed');
  history.replaceState({ ...history.state, followed: link.href }, '');
}

function letFollowedGo() {
  for (const link of document.querySelectorAll<Link>('.followed')) {
    link.classList.remove('followed');
    const { left } = link.getBoundingClientRect();
    settle(link, left + (drawn.get(link)?.words ?? 0) / 2);
  }
  if (history.state?.followed) history.replaceState({ ...history.state, followed: undefined }, '');
}

function letFollowedGoAfter(delay: number) {
  clearTimeout(waiting);
  waiting = window.setTimeout(letFollowedGo, delay);
}

// Heard at the document, after anyone who wanted to stop the click.
document.addEventListener('click', (event) => {
  const link = links.find((link) => link.contains(event.target as Node));
  if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  follow(link, event.clientX);
});

// The back button builds the page again, and then its place in history remembers, or thaws it as it was left. Another app
// may also have opened over it. A frozen page has not heard the mouse leave.
const left = links.find((link) => link.href === history.state?.followed);
if (left) {
  document.fonts.ready.then(() => {
    left.classList.add('followed');
    standAtOnce(left);
    letFollowedGoAfter(PLACE);
  });
}
addEventListener('pagehide', () => { over = null; });
addEventListener('pageshow', ({ persisted }) => { if (persisted) letFollowedGoAfter(PLACE); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearTimeout(waiting);
  else letFollowedGoAfter(PLACE);
});

// The hand

addEventListener('keydown', ({ shiftKey }) => { backwards = shiftKey; }, true);

for (const link of links) {
  link.addEventListener('pointerenter', ({ pointerType, clientX }) => {
    if (pointerType !== 'mouse') return;
    over = link;
    if (!drawn.has(link) && !draw(link)) return;
    link.classList.add('parting');
    sure = window.setTimeout(stand, SURE.mouse, link, clientX);
  });
  link.addEventListener('pointerleave', ({ pointerType, clientX }) => {
    if (pointerType !== 'mouse') return;
    over = null;
    clearTimeout(sure);
    link.classList.remove('parting');
    settle(link, clientX);
  });

  link.addEventListener('press', ({ detail: x }) => { sure = window.setTimeout(stand, SURE.touch, link, x); });
  link.addEventListener('letgo', ({ detail: x }) => {
    clearTimeout(sure);
    settle(link, x);
  });

  // The keyboard goes in at one end of a link and out at the other.
  link.addEventListener('focus', () => { if (link.matches(':focus-visible')) stand(link, backwards ? Infinity : -Infinity); });
  link.addEventListener('blur', () => settle(link, backwards ? -Infinity : Infinity));
}

addEventListener('resize', () => {
  for (const link of [...drawn.keys()]) {
    erase(link);
    if (isHeld(link)) standAtOnce(link);
  }
});
