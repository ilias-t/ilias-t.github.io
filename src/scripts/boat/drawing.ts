// Drawing what the other files work out: the boat, its wake and the sea.

import type { Boat } from './j24.ts';
import type { View } from './page.ts';
import { FADES, type Trace } from './wake.ts';
import type { Point } from './water.ts';

const SHADES = 24;   // the steps a wake fades in
const LIFTS = 0.05;  // how much nearer the boat comes on the highest wave
const PIXELS = 4e6;  // the most a canvas has, so that a very wide screen is as cheap

const { abs, cos, min, sign, sin, PI } = Math;

const drawing = document.querySelector<SVGSVGElement>('.boat')!;
const vessel = drawing.querySelector('g')!;
const blade = drawing.querySelector('.sail')!;
const sea = document.querySelector<HTMLCanvasElement>('.sea')!.getContext('2d')!;
const wake = document.querySelector<HTMLCanvasElement>('.wake')!.getContext('2d')!;

/** The sail is one blade, main and jib together, and deeper than cloth would be, so that it can be seen. */
function bladeAt(boom: number) {
  const side = sign(boom) || 1, angle = abs(boom), belly = 1.1 * min(1, angle / 0.07);
  const at = (along: number, out: number) => {
    const x = side * (sin(angle) * along + cos(angle) * out), y = -1.5 + cos(angle) * along - sin(angle) * out;
    return `${x.toFixed(2)} ${y.toFixed(2)}`;
  };
  return `M${at(0, 0)}C${at(0.8, 1.35 * belly)} ${at(2.9, 1.25 * belly)} ${at(4.4, 0)}Z`;
}

/** `lifted` is how far a wave has raised it, −1 to 1. */
export function drawBoat(boat: Boat, lifted: number, { home, scale }: View) {
  const x = (boat.x - home.x) * scale, y = (boat.y - home.y) * scale;
  drawing.style.translate = `${x.toFixed(2)}px ${y.toFixed(2)}px`;
  drawing.style.scale = abs(lifted) > 0.02 ? (1 + LIFTS * lifted).toFixed(4) : '';
  vessel.setAttribute('transform', `rotate(${((boat.heading + boat.leeway) * 180 / PI).toFixed(2)})`);
  blade.setAttribute('d', bladeAt(boat.boom));
}

export const hideBoat = () => { drawing.style.opacity = '0'; };
export const showBoat = () => { drawing.style.opacity = ''; };

/** Makes both canvases as large as the page, and empty. A length is then in metres on the sea, and in pixels on the wake. */
export function sizeCanvases({ width, height, scale }: View) {
  const wide = width * scale, high = height * scale, ratio = min(2, devicePixelRatio, Math.sqrt(PIXELS / wide / high));
  for (const { canvas } of [sea, wake]) {
    canvas.width = wide * ratio;
    canvas.height = high * ratio;
    canvas.style.width = `${wide}px`;
    canvas.style.height = `${high}px`;
  }
  sea.scale(sea.canvas.width / width, sea.canvas.height / height);
  wake.scale(wake.canvas.width / wide, wake.canvas.height / high);
}

// The colour is asked for each time, since the page may have gone from light to dark.

export function drawWake(line: Trace[], time: number, { width, height, scale }: View) {
  wake.clearRect(0, 0, width * scale, height * scale);
  if (!line.length) return;
  wake.strokeStyle = getComputedStyle(wake.canvas).color;
  for (let shade = 1, i = 1; shade <= SHADES && i < line.length; shade++) {
    const until = time - FADES * (1 - shade / SHADES);
    wake.beginPath();
    wake.moveTo(line[i - 1].x * scale, line[i - 1].y * scale);
    for (; i < line.length && line[i].time <= until; i++) wake.lineTo(line[i].x * scale, line[i].y * scale);
    wake.globalAlpha = shade / SHADES;
    wake.stroke();
  }
}

export function drawSea(outlines: Point[][], { width, height }: View) {
  sea.clearRect(0, 0, width, height);
  sea.fillStyle = getComputedStyle(sea.canvas).color;
  sea.beginPath();
  for (const outline of outlines) {
    outline.forEach(({ x, y }, i) => (i ? sea.lineTo(x, y) : sea.moveTo(x, y)));
    sea.closePath();
  }
  sea.fill();
}
