// A slider for a finger. The whole row is its handle: a finger rests anywhere on it and moves the slider by as much as it moves
// itself, so nothing jumps and nothing need be covered. The further the finger then strays from the row, the finer the slider
// works, tenfold for every TENFOLD pixels, and with each tenfold its value gains a figure.
//
// A scroll that begins on the row leaves the slider as it was. A mouse and the keys have the browser's own slider.

const SLOP = 6;      // pixels sideways before a press is a drag
const TENFOLD = 110; // pixels away from the row for one more figure
const FIGURES = 2;   // and how many more there can be
const NEAR = 22;     // pixels past either end of the track that still count as a tap on it

interface Hold {
  pointer: number;
  dragging: boolean;
  x: number;
  /** Where the finger has taken the slider, before rounding. */
  exact: number;
  /** The value last set, as the slider shows it. */
  value: string;
  before: string;
}

const figuresOf = (value: number) => String(value).split('.')[1]?.length ?? 0;

function refine(slider: HTMLInputElement) {
  const row: HTMLElement = slider.closest('label') ?? slider;
  const ownStep = slider.step, stepless = ownStep === 'any';
  const step = Number(ownStep) || 1, least = Number(slider.min), most = Number(slider.max || 100);
  const figures = Math.max(figuresOf(step), figuresOf(least));
  let hold: Hold | null = null;

  const within = (value: number) => Math.min(most, Math.max(least, value));
  const announce = (type: 'input' | 'change') => slider.dispatchEvent(new Event(type, { bubbles: true }));

  /** The middle of the thumb travels the track less one thumb, which base.css makes half a rem wide. */
  const track = () => {
    const { left, width } = slider.getBoundingClientRect();
    const thumb = parseFloat(getComputedStyle(document.documentElement).fontSize) / 2;
    return { left: left + thumb / 2, width: width - thumb };
  };

  /** Rounds to the slider's own steps, or to steps ten times finer for each of `finer`. */
  const round = (value: number, finer: number) => {
    if (stepless) return String(within(value));
    const unit = step / 10 ** finer;
    return within(least + Math.round((value - least) / unit) * unit).toFixed(figures + finer);
  };

  const set = (holding: Hold, value: string) => {
    if (value === slider.value) return;
    slider.step = 'any';
    slider.value = value;
    holding.value = value;
    announce('input');
  };

  /** Back to its own steps, for a mouse, the keys and a screen reader. */
  const restoreStep = () => {
    if (hold || slider.step === ownStep) return;
    const { value } = slider;
    slider.step = ownStep;
    if (slider.value !== value) announce('input');
  };

  row.addEventListener('pointerdown', ({ pointerType, pointerId, isPrimary, clientX }) => {
    if (pointerType === 'mouse') return restoreStep();
    if (!isPrimary) return;
    const { value } = slider;
    hold = { pointer: pointerId, dragging: false, x: clientX, exact: Number(value), value, before: value };
    slider.classList.add('held');
  });

  row.addEventListener('pointermove', ({ pointerId, clientX, clientY }) => {
    if (hold?.pointer !== pointerId) return;
    if (!hold.dragging) {
      if (Math.abs(clientX - hold.x) < SLOP) return;
      hold.dragging = true;
      hold.x = clientX;
    }
    const { top, bottom } = row.getBoundingClientRect();
    const tenfolds = Math.min(FIGURES, Math.max(0, top - clientY, clientY - bottom) / TENFOLD);
    hold.exact = within(hold.exact + ((clientX - hold.x) / track().width) * (most - least) / 10 ** tenfolds);
    hold.x = clientX;
    set(hold, round(hold.exact, Math.floor(tenfolds)));
  });

  // Once it is a drag, a finger on its way down the screen must not start to scroll it.
  row.addEventListener('touchmove', (event) => {
    if (hold?.dragging && event.cancelable) event.preventDefault();
  }, { passive: false });

  const release = ({ type, pointerId, clientX }: PointerEvent) => {
    if (hold?.pointer !== pointerId) return;
    const { left, width } = track(), along = clientX - left;
    if (type === 'pointerup' && !hold.dragging && along >= -NEAR && along <= width + NEAR) {
      set(hold, round(least + (along / width) * (most - least), 0)); // a tap: go there
    }
    const { before } = hold;
    hold = null;
    slider.classList.remove('held');
    // A finer value is kept as it was left.
    if (round(Number(slider.value), 0) === slider.value) slider.step = ownStep;
    if (slider.value !== before) announce('change');
  };
  row.addEventListener('pointerup', release);
  row.addEventListener('pointercancel', release);

  // Some browsers move the slider themselves the moment it is touched, even when the finger is only passing.
  for (const type of ['input', 'change']) {
    addEventListener(type, (event) => {
      if (!hold || !event.isTrusted || event.target !== slider) return;
      event.stopImmediatePropagation();
      slider.value = hold.value;
    }, true);
  }

  slider.addEventListener('keydown', restoreStep);
  slider.addEventListener('focus', () => { if (slider.matches(':focus-visible')) restoreStep(); });
}

document.querySelectorAll<HTMLInputElement>('[type="range"]').forEach(refine);

export {};
