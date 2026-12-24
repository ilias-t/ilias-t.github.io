// What a finger is on wears .pressed from the frame it lands. The browser's own :active comes later, once it is sure this is
// not a scroll. The element also hears `press` and `letgo`, each with where the finger landed, for a script with more to say.

const STRAY = 10; // pixels a finger may move and still mean it
const CLICK = 60; // milliseconds a lifted finger is given for its click to arrive

declare global {
  interface HTMLElementEventMap {
    press: CustomEvent<number>;
    letgo: CustomEvent<number>;
  }
}

let pressed: Element | null = null;
let from = { x: 0, y: 0 };
let lifted = 0;

function letGo() {
  clearTimeout(lifted);
  if (!pressed) return;
  const element = pressed;
  pressed = null;
  element.classList.remove('pressed');
  element.dispatchEvent(new CustomEvent('letgo', { detail: from.x }));
}

addEventListener('pointerdown', ({ pointerType, isPrimary, target, clientX, clientY }) => {
  letGo();
  if (pointerType === 'mouse' || !isPrimary || !(target instanceof Element)) return;
  pressed = target.closest('a, button, summary, label:has([type="checkbox"], [type="radio"])');
  if (!pressed) return;
  from = { x: clientX, y: clientY };
  pressed.classList.add('pressed');
  pressed.dispatchEvent(new CustomEvent('press', { detail: from.x }));
});

addEventListener('pointermove', ({ clientX, clientY }) => {
  if (pressed && Math.hypot(clientX - from.x, clientY - from.y) > STRAY) letGo();
});

addEventListener('pointerup', () => {
  lifted = window.setTimeout(letGo, CLICK);
});

// A scroll, the phone's own menu over the page, or the page going away.
for (const end of ['pointercancel', 'contextmenu', 'pagehide']) addEventListener(end, letGo);

// Safari shows :active only on a page that listens for touches.
addEventListener('touchstart', () => {}, { passive: true });

export {};
