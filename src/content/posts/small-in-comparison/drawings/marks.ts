// What the essay's drawings share. Each is 344 units wide, a phone's column, and says its one thing before it is touched.
export const svg = (height: number, label: string, inside: string) => `<svg class="plane" viewBox="0 0 344 ${height}" role="img" aria-label="${label}">${inside}</svg>`;
export const text = (x: number, y: number, words: string, name = '') => `<text x="${x}" y="${y}" class="${name}">${words}</text>`;
export const line = (d: string, name: string) => `<path class="${name}" d="${d}"/>`;
export const arrow = (x: number, from: number, to: number, name: string) => {
  const s = Math.sign(to - from);
  return line(`M${x} ${from}V${to}M${x - 6} ${to - 7 * s}L${x} ${to}L${x + 6} ${to - 7 * s}`, name);
};
