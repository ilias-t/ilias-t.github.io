// MCAS pushes the nose down, the pilot pulls part of it back, five seconds pass, and it pushes again. A sketch, not a record.
import { line, svg, text } from './marks';
import { drawing } from './plane';

const PUSHES = 5, TOP = 100;
const points: [x: number, y: number][] = [[8, TOP]];
for (let i = 0; i < PUSHES; i++) {
  const [x, y] = points[points.length - 1];
  points.push([x + 30, y + 50]);
  if (i < PUSHES - 1) points.push([x + 52, y + 16], [x + 72, y + 16]);
}
const LAST = points.length - 1;

/** The line up to a moment between 0 and 1, and how far the nose is down by then. */
const at = (moment: number) => {
  const reached = moment * LAST;
  let lines = '', depth = TOP;
  for (let i = 0; i < LAST && i < reached; i++) {
    const part = Math.min(1, reached - i), [x0, y0] = points[i], [x1, y1] = points[i + 1];
    depth = y0 + (y1 - y0) * part;
    lines += line(`M${x0} ${y0}L${x0 + (x1 - x0) * part} ${depth}`, i % 3 ? 'needed' : 'mark');
  }
  return { lines, tilt: `translate(200 58) scale(.1) rotate(${-(depth - TOP) / 8})` };
};

export const still = () => {
  const { lines, tilt } = at(1);
  return svg(222, 'MCAS pushes the nose down, the pilot pulls it back, and MCAS pushes again, five times. The nose ends lower each time.',
    `<g class="tilt" transform="${tilt}"><g transform="translate(0 100)">${drawing({ model: 2, gear: 0 })}</g></g><g class="line">${lines}</g>`
    + text(4, 88, 'MCAS', 'hot') + text(56, 106, 'pilot'));
};

export const start = (figure: HTMLElement) => {
  const slider = figure.querySelector('input')!;
  const draw = () => {
    const { lines, tilt } = at(slider.valueAsNumber);
    figure.querySelector('.line')!.innerHTML = lines;
    figure.querySelector('.tilt')!.setAttribute('transform', tilt);
  };
  slider.addEventListener('input', draw);
  draw();
};
