const color = String.raw`((?:[^(),]|\([^()]*\))+)`;
const paper = new RegExp(String.raw`--paper:\s*light-dark\(${color},${color}\)`);

/** The two papers of a palette, for the browser's own bars: it reads them before any style, so they are taken at build time. */
export function themeColors(palette: string): { light: string; dark: string } {
  const [, light, dark] = palette.match(paper) ?? [];
  if (!light || !dark) throw new Error('The palette must give --paper as light-dark(<light>, <dark>).');
  return { light: light.trim(), dark: dark.trim() };
}
