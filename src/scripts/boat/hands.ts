// What a hand means. A tap on empty paper, or a click, sends the boat there; a swipe is the page's, a link is a link, and
// words can be selected. From the keyboard the arrows move the mark.

import type { Point } from './water.ts';

const STRAY = 10; // pixels a finger may move and still be a tap
const TAP = 500;  // milliseconds it may stay down

export function onTap(tapped: (at: Point) => void) {
  let down: (Point & { time: number }) | null = null;

  addEventListener('pointerdown', ({ isPrimary, button, target, clientX: x, clientY: y, timeStamp: time }) => {
    const onPaper = target instanceof Element && !target.closest('a, button');
    down = isPrimary && !button && onPaper ? { x, y, time } : null;
  });
  addEventListener('pointercancel', () => { down = null; });
  addEventListener('pointerup', ({ clientX: x, clientY: y, timeStamp }) => {
    if (!down || Math.hypot(x - down.x, y - down.y) > STRAY || timeStamp - down.time > TAP) return;
    if (getSelection()!.isCollapsed) tapped({ x, y });
  });
}

const ARROWS: Record<string, [number, number]> = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

export function onArrow(element: HTMLElement, pressed: (right: number, down: number) => void) {
  element.addEventListener('keydown', (event) => {
    const arrow = ARROWS[event.key];
    if (!arrow || event.altKey || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    pressed(...arrow);
  });
}
