// The page as the boat sees it: in metres from its upper left corner, as long as the drawing of the boat is to a real one.

import { LENGTH } from './j24.ts';
import type { Chart, Point, Shore } from './water.ts';

const page = document.body;
const helm = document.querySelector('.helm')!;
const drawing = document.querySelector<SVGSVGElement>('.boat')!;

export interface View {
  /** Pixels in a metre. */
  scale: number;
  width: number;
  height: number;
  /** Where the boat lies. */
  home: Point;
  /** From the window's pixels to the page's metres. */
  toMetres(box: Shore): Shore;
}

export function look(): View {
  const scale = drawing.clientWidth / LENGTH;
  const corner = page.getBoundingClientRect();
  const toMetres = ({ left, top, right, bottom }: Shore) => ({
    left: (left - corner.left) / scale, top: (top - corner.top) / scale,
    right: (right - corner.left) / scale, bottom: (bottom - corner.top) / scale,
  });
  const { left, top, right, bottom } = toMetres(helm.getBoundingClientRect());
  return {
    scale, toMetres,
    width: corner.width / scale, height: corner.height / scale,
    home: { x: (left + right) / 2, y: (top + bottom) / 2 },
  };
}

/** The shores are the words themselves, line by line, and the marks beside them. */
export function chartPage({ width, height, toMetres }: View): Chart {
  const shores = [...document.querySelectorAll('.away')].map((mark) => mark.getBoundingClientRect());
  const words = document.createRange();
  const texts = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) {
    const text = texts.currentNode as Text;
    if (!text.data.trim() || text.parentElement!.closest('.unseen, script, [hidden]')) continue;
    words.selectNodeContents(text);
    shores.push(...words.getClientRects());
  }
  return { width, height, shores: shores.map(toMetres) };
}
