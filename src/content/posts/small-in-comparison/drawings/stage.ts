// What the figures share: motion that has weight and comes to rest, and never runs where nobody sees it.
export const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') ?? { matches: true };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const within = (t: number) => Math.min(1, Math.max(0, t));

/** Slow to start, slow to stop, no overshoot. */
export const ease = (t: number) => { t = within(t); return t * t * t * (t * (6 * t - 15) + 10); };

/** `ease`, for a part of a longer movement. */
export const during = (t: number, from: number, to: number) => ease((t - from) / (to - from));

/** Calls step(0…1) on every frame for so many milliseconds; the promise is true if it got to the end. stop() leaves it where it is. */
export const move = (milliseconds: number, step: (t: number) => void) => {
  let frame = 0, settle!: (ended: boolean) => void;
  const done = new Promise<boolean>(resolve => { settle = resolve; });
  if (calm.matches) { step(1); settle(true); return { done, stop() {} }; }
  const began = performance.now();
  const next = (now: number) => {
    const t = within((now - began) / milliseconds);
    step(t);
    if (t < 1) frame = requestAnimationFrame(next); else settle(true);
  };
  frame = requestAnimationFrame(next);
  return { done, stop() { cancelAnimationFrame(frame); settle(false); } };
};

/** Tells when most of an element has come into the window, and when all of it has left. */
export const watch = (element: Element, { enter, leave }: { enter?: () => void; leave?: () => void }) => {
  let inside = false;
  new IntersectionObserver(entries => {
    const entry = entries.at(-1)!;
    const filled = entry.intersectionRect.height / (entry.rootBounds?.height ?? innerHeight); // on a low screen it may never fit whole
    if (!inside && (entry.intersectionRatio >= 0.7 || filled >= 0.7)) { inside = true; enter?.(); }
    if (inside && !entry.isIntersecting) { inside = false; leave?.(); }
  }, { threshold: Array.from({ length: 21 }, (_, i) => i / 20) }).observe(element);
};

export { mix };
