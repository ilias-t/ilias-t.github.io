// 4. The angle between the wing and the air, and how hard the pilot pulls. A sketch: neither axis has a scale, because no
// such curve of the MAX has been published. What is known is its shape: the pull keeps rising, by less than the rules ask.
const W = 344, BASE = 284, TALL = 148, TURN = 17; // the graph's width, foot and height; the wing's steepest angle, in degrees

const rules = (u: number) => 0.07 + 0.88 * u;
// Over the last part it falls behind. The shortfall steepens by at most 0.8, always less than 0.88, so the line cannot dip.
const LATE = 0.48, max = (u: number) => rules(u) - 0.8 * Math.max(0, u - LATE) ** 2 / (2 * (1 - LATE));

const y = (height: number) => +(BASE - height * TALL).toFixed(1);
const line = (f: (u: number) => number) => Array.from({ length: 45 }, (_, i) => `${i ? 'L' : 'M'}${(i / 44 * W).toFixed(1)} ${y(f(i / 44))}`).join('');

const words = (u: number) => `A sketch without a scale. A wing meets the air at ${u < 0.35 ? 'a shallow' : u < 0.7 ? 'a steeper' : 'a steep'} angle. Below, two lines show how hard the pilot has to pull as the angle grows. Both keep rising. ${u > LATE ? 'Here the MAX, before any correction, has fallen behind: its pull is lighter than the rules ask.' : 'Here they are together; over the last part the MAX, before any correction, falls behind what the rules ask.'}`;

const scene = (u: number) => {
  const x = +(u * W).toFixed(1), high = y(rules(u)), low = y(max(u)), angle = 1 + u * TURN, rad = angle * Math.PI / 180;
  const cx = 208, cy = 62, reach = 118;
  const air = [22, 42, 82, 102].map((row) => `<path class="air" d="M8 ${row}H64M58 ${row - 4}L64 ${row}L58 ${row + 4}"/>`).join('');
  const wing = `<path class="wing" transform="rotate(${angle.toFixed(2)} ${cx} ${cy})" d="M${cx - 62} ${cy}C${cx - 62} ${cy - 13} ${cx - 22} ${cy - 17} ${cx + 8} ${cy - 13}C${cx + 45} ${cy - 8} ${cx + 80} ${cy - 1} ${cx + 98} ${cy + 3}C${cx + 60} ${cy + 6} ${cx + 10} ${cy + 9} ${cx - 25} ${cy + 9}C${cx - 48} ${cy + 9} ${cx - 62} ${cy + 7} ${cx - 62} ${cy}Z"/>`;
  const arc = `<path class="seam" d="M${cx} ${cy}H${cx - reach - 12}M${cx} ${cy}L${(cx - (reach + 12) * Math.cos(rad)).toFixed(1)} ${(cy - (reach + 12) * Math.sin(rad)).toFixed(1)}"/><path d="M${cx - reach} ${cy}A${reach} ${reach} 0 0 1 ${(cx - reach * Math.cos(rad)).toFixed(1)} ${(cy - reach * Math.sin(rad)).toFixed(1)}"/>`;
  return arc + air + wing
    + `<path class="seam unscripted" d="M0 ${BASE}H${W}"/><path class="seam" d="M${x} ${BASE}V${high}"/><path d="${line(rules)}"/><path class="mark" d="${line(max)}"/>`
    + `<g transform="translate(8 62)"><text class="pixels" y="5">air</text></g>`
    + (low - high > 1 ? `<path class="mark short" d="M${x} ${high}V${low}"/>` : '')
    + `<g transform="translate(${x} ${high})"><circle class="pixels dot" r="4"/></g><g transform="translate(${x} ${low})"><circle class="pixels dot mark" r="4"/></g>`
    + `<g transform="translate(0 ${y(0.97)})"><text class="pixels" y="4">how hard the pilot pulls</text></g>`
    + `<g transform="translate(${0.72 * W - 14} ${y(rules(0.72))})"><text class="pixels end" y="0">what the rules ask</text></g>`
    + `<g transform="translate(${W} ${y(max(1))})"><text class="pixels end over" y="28">the MAX,<tspan x="0" dy="1.35em">uncorrected</tspan></text></g>`;
};

const FIRST = 0.8;
export const still = () => `<svg class="plane" viewBox="0 0 ${W} ${BASE + 1}" style="--w:${W}" role="img" aria-label="${words(FIRST)}">${scene(FIRST)}</svg>`;

export const start = (figure: HTMLElement) => {
  const svg = figure.querySelector('svg')!, slider = figure.querySelector('input')!;
  slider.addEventListener('input', () => {
    const u = Number(slider.value) / 100;
    svg.innerHTML = scene(u);
    svg.setAttribute('aria-label', words(u));
    slider.setAttribute('aria-valuetext', u < 0.35 ? 'shallow' : u <= LATE ? 'steeper' : 'steep, where the uncorrected MAX falls behind');
  });
};
