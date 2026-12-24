/*
  One airplane in side view, nose to the left, that a handful of numbers turns from the 737-100 into the 737-800 and the
  737 MAX 8. Every length is in inches, and one unit of the drawing is one inch.

  Where the numbers come from: Boeing's "Airplane Characteristics for Airport Planning", D6-58325-6 (737-100),
  D6-58325-7 (737-800) and D6-38A004 (737-8), sections 2.2 and 2.3. Boeing gives the drawings there to 6 inches and the
  clearances to 3. The airplanes stand here as they do when heaviest, engines nearest the ground.

  Three things are NOT published, and are drawn by eye from the outlines. Never put a dimension on them:
  - how far the engine moved from the 737-800 to the MAX. (The lip of the nacelle is published, and is 14 inches farther
    forward; the engine inside it is not.) `engineHeight` follows from the clearance, the fan and the outline.
  - the center of gravity. It is put a little ahead of the main gear, where such an airplane carries it.
  - the hinge of the stabilizer. It is "at the aft end of the center section" (KNKT 18.10.35.04, 1.6.5.3); no station given.
*/

export type Point = [number, number];

const shared = {
  pitch: 0,        // degrees, nose up, about the center of gravity
  stabilizer: 0,   // degrees, leading edge up. Up pushes the nose down. It travels from -12.9 to 4.2
  gear: 1,         // 1 down, 0 up
  height: 0,       // inches between the ground and the wheels
};

export const models = [
  {
    ...shared, name: '737-100', year: 1967,
    noseGear: 156, wheelbase: 412,   // stations: from the nose, and from each other
    body: 1087,                      // the fuselage alone; the tail goes where it ends
    noseStance: 35, mainStance: 41,  // the belly above the ground at each gear, fitted to Boeing's clearances
    noseWheel: 12, mainWheel: 20,
    fan: 40,   lip: 418, nacelle: 222, engineHeight: 10.7, flat: 0, core: 0,
    finHeight: 394, dorsal: 0, stabilizerReach: 0, tailcone: 0,
    wingReach: 0, winglet: 0,
  },
  {
    ...shared, name: '737-800', year: 1998,
    noseGear: 161, wheelbase: 614,
    body: 1497,
    noseStance: 43, mainStance: 50,
    noseWheel: 13.5, mainWheel: 22.25,
    fan: 61, lip: 526, nacelle: 132, engineHeight: 9.7, flat: 1, core: 1,
    finHeight: 434, dorsal: 1, stabilizerReach: 1, tailcone: 0, // the MAX's fin: both height tables ask for it, the manual's own outline is 26 inches taller
    wingReach: 1, winglet: 0,
  },
  {
    ...shared, name: '737 MAX 8', year: 2017,
    noseGear: 161, wheelbase: 614,
    body: 1540,
    noseStance: 51, mainStance: 47,  // the nose gear is 8 inches longer; the main gear is not shorter, only more heavily loaded
    noseWheel: 13.5, mainWheel: 22.25,
    fan: 69.4, lip: 512, nacelle: 146, engineHeight: 12.5, flat: 1, core: 1,
    finHeight: 434, dorsal: 1, stabilizerReach: 1, tailcone: 1,
    wingReach: 1, winglet: 1,
  },
];

type Model = (typeof models)[number];
type Airplane = Model & { model: number };
/** The numbers of an airplane, any of which can be replaced. */
export type State = Partial<Airplane>;
/** The names of the numbers a model gives. */
export type Measure = { [K in keyof Model]: Model[K] extends number ? K : never }[keyof Model];

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The airplane at `model` 0 (737-100), 1 (737-800), 2 (737 MAX 8) or anywhere between, with any number replaced. */
export const airplane = ({ model: asked = 2, ...own }: State = {}): Airplane => {
  const model = Math.max(0, Math.min(asked, models.length - 1)), i = Math.min(Math.floor(model), models.length - 2), t = model - i;
  const from = models[i], to = models[i + 1], near = models[Math.round(model)];
  const numbers = Object.keys(shared).concat(Object.keys(from)).filter(key => typeof from[key as Measure] === 'number') as Measure[];
  return { ...near, ...Object.fromEntries(numbers.map(key => [key, mix(from[key], to[key], t)])), ...own, model };
};

export const round = (n: number) => Math.round(n * 100) / 100;
const radians = (degrees: number) => degrees * Math.PI / 180;

/** What follows from the numbers: how the airplane stands, and the engine's place in it. */
export const derive = (p: Airplane) => {
  const main = p.noseGear + p.wheelbase;                                        // the main gear's station, x = 0 in the drawing
  const stance = Math.asin((p.noseStance - p.mainStance) / p.wheelbase) * p.gear; // on the ground; level once the gear is up
  const above = p.fan / 2 + 6.5 + 0.115 * p.fan, below = above - 5.5 * p.flat;  // from the fan's axis to the nacelle's edges
  const top = p.engineHeight + above, bottom = p.engineHeight - below;
  const lowest = p.lip + p.nacelle * 0.5;
  const pivot: Point = [-45, -62];                                                     // the center of gravity, by eye
  return { main, stance, top, bottom, lowest, pivot };
};

/** From the airplane's own frame to the ground's: [x, y] in the drawing, y down, ground at 0. */
export const place = (p: Airplane) => {
  const { stance, pivot: [cx, cy] } = derive(p), pitch = radians(p.pitch), lift = p.mainStance + p.height;
  const turn = (x: number, y: number, a: number): Point => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  return (x: number, y: number): Point => {
    const [px, py] = turn(x - cx, y - cy, pitch), [sx, sy] = turn(px + cx, py + cy, stance);
    return [sx, sy - lift];
  };
};

/** Inches between the ground and the lowest point of the nacelle, as drawn. */
export const clearance = (state: State) => {
  const p = airplane(state), { main, bottom, lowest } = derive(p);
  return -place(p)(lowest - main, -bottom)[1];
};

/** Path data from a template: every value in it is a point. */
const trace = (strings: TemplateStringsArray, ...points: Point[]) => strings.reduce((d, s, i) => d + s + (points[i] ? points[i].map(round).join(' ') : ''), '');

/** Every outline, as path data in the airplane's frame. x runs aft from the nose, z up from the belly. */
export const outlines = (p: Airplane) => {
  const { main, top, bottom, lowest } = derive(p);
  const at = (x: number, z: number): Point => [x - main, -z];

  // The tail is one piece that slides aft as the body grows; `aft` counts from where the two later models
  // have it. The MAX's cone reaches 43 inches farther behind the same tail.
  const slide = p.body - 43 * p.tailcone - 1497, aft = (x: number, z: number) => at(x + slide, z);
  const lift = p.finHeight - 434, end = p.body, cone = p.tailcone;
  const endLow = mix(100.7, 122, cone), endHigh = mix(137, 136, cone);
  const body = trace`M${at(0, 62)}C${at(0, 72)} ${at(25, 89.5)} ${at(64, 104)}L${at(89, 124)}C${at(111, 141)} ${at(180, 158)} ${at(290, 158)}L${aft(1130, 158)}C${aft(1330, 157)} ${aft(1450, 146)} ${at(end - 2, endHigh)}Q${at(end, endHigh - 1)} ${at(end, endHigh - 5)}L${at(end, endLow + mix(9, 6, cone))}Q${at(end, endLow)} ${at(end - 8, endLow - 3)}C${at(end - mix(12, 26, cone), endLow - mix(4.2, 11, cone))} ${aft(mix(1484, 1492, cone), mix(96.4, 99, cone))} ${aft(1480, 95)}C${aft(1330, 45)} ${aft(1150, 0)} ${aft(1000, 0)}L${at(205, 0)}C${at(130, 0)} ${at(75, 15)} ${at(24, 37)}C${at(8, 44)} ${at(0, 51)} ${at(0, 62)}Z`;
  const cockpit = trace`M${at(69, 103)}L${at(86, 116)}L${at(118, 113)}L${at(124, 104)}L${at(97, 94)}Z`;

  // The fin of 1967 rises from the back in one curve; the later one has a straight dorsal fillet first.
  const d = p.dorsal, peak = 434 + lift;
  const finLead = (z0: number, z1: number) => mix(z0, z1, d);
  const fin = trace`M${aft(mix(1195, 1136, d), 150)}L${aft(mix(1195, 1136, d), 157.5)}C${aft(mix(1220, 1178, d), finLead(159, 171))} ${aft(mix(1238, 1220, d), finLead(167, 184))} ${aft(mix(1260, 1262, d), finLead(181, 197))}C${aft(mix(1287, 1291, d), finLead(198, 206))} ${aft(mix(1311, 1306, d), finLead(216, 225))} ${aft(mix(1331, 1326, d), finLead(240, 250))}L${aft(mix(1449, 1470, d), peak - mix(14, 13, d))}Q${aft(mix(1462, 1482, d), peak)} ${aft(mix(1490, 1498, d), peak)}L${aft(mix(1522, 1546, d), peak)}L${aft(mix(1464, 1472, d), 140)}Z`;
  const rudder = trace`M${aft(mix(1412, 1418, d), 151)}L${aft(mix(1492, 1508, d), peak)}`;

  // The stabilizer: a deep root, a tip 7 degrees higher and farther aft.
  const r = p.stabilizerReach;
  const stabilizer = trace`M${aft(1364, 127)}C${aft(1364, 131)} ${aft(1370, 132)} ${aft(1377, 133)}L${aft(mix(1505, 1526, r), mix(151, 157, r))}Q${aft(mix(1512, 1534, r), mix(152.5, 158, r))} ${aft(mix(1538, 1554, r), mix(151, 157, r))}L${aft(1488, 126)}C${aft(1450, 118)} ${aft(1364, 108)} ${aft(1364, 127)}Z`;
  const hinge = aft(1452, 128);

  // The wing, counted from the main gear, which it carries. Six degrees of dihedral lift its tip into view.
  const w = p.wingReach, wing = (x: number, z: number): Point => [x, -z];
  const nose = mix(-184, -96, w), under = mix(20, 40, w);                       // later, the pylon hides the wing inboard of the engine
  const lead: Point = [mix(108, 142, w), mix(85, 95, w)], trail: Point = [mix(162, 207, w), mix(78, 90, w)];
  const tip = (x: number, z: number, along: number) => wing(mix(mix(lead[0], trail[0], along), x, p.winglet), mix(mix(lead[1], trail[1], along) + 6 * along * (1 - along), z, p.winglet));
  const wings = trace`M${wing(nose, mix(43, 56, w))}C${wing(nose, mix(55, 60, w))} ${wing(nose + mix(34, 14, w), mix(60, 61.2, w))} ${wing(nose + mix(84, 40, w), mix(61, 65, w))}C${wing(-20, mix(62, 70.4, w))} ${wing(30, mix(74, 78, w))} ${wing(...lead)}C${tip(149, 97, .1)} ${tip(153, 101, .2)} ${tip(158, 108, .3)}L${tip(206, 178, .4)}Q${tip(211, 186, .5)} ${tip(224, 186, .6)}L${tip(198, 112, .7)}L${tip(199, 94, .8)}L${tip(219, 72, 1)}L${tip(202, 73, 1)}L${wing(mix(mix(162, 207, w), 172, p.winglet), mix(mix(78, 90, w), 83, p.winglet))}L${wing(mix(56, 72, w), mix(44, 50, w))}C${wing(mix(36, 50, w), under)} ${wing(nose, mix(10, 38, w))} ${wing(nose, mix(43, 56, w))}Z`;

  // Two of the fairings that hide the flap tracks. The wing lies over them, so only their bellies show.
  const canoe = (x: number, z: number, length: number, depth: number) => trace`M${wing(x, z)}C${wing(x + length * 0.25, z - depth)} ${wing(x + length * 0.7, z - depth)} ${wing(x + length, z + 3)}L${wing(x + length * 0.7, z + 20)}Z`;
  const fairings = canoe(mix(-28, -8, w), mix(40, 45, w), mix(60, 100, w), mix(0, 18, w)) + canoe(26, mix(54, 57, w), mix(50, 92, w), mix(0, 11, w));

  // The engine. The pylon carries it from the wing's leading edge; in 1967 it hangs straight on the wing and hides the pylon.
  const lip = p.lip, exit = lip + p.nacelle, c = p.core, z = p.engineHeight;
  const exitTop = mix(22, 42, c), exitLow = bottom + mix(13, 2.5, p.flat);
  const lipTop = top - mix(4, 9, c), lipLow = bottom + mix(12, 4.5, p.flat);
  const crest = lip + p.nacelle * 0.48;
  const cowl = trace`M${at(lip + 2, lipTop - 7)}Q${at(lip + 4, lipTop)} ${at(lip + 12, lipTop + 3.5)}C${at(lip + 26, lipTop + mix(5, 8, c))} ${at(crest - 30, top)} ${at(crest, top)}C${at(crest + 40, top)} ${at(exit - 25, exitTop + 6)} ${at(exit, exitTop)}L${at(exit, exitLow)}C${at(exit - 30, bottom + mix(4, 0, p.flat))} ${at(lowest + 25, bottom)} ${at(lowest, bottom)}C${at(lowest - 40, bottom)} ${at(lip + 26, lipLow - mix(6, 3.6, p.flat))} ${at(lip + 12, lipLow - 2)}Q${at(lip + 4, lipLow)} ${at(lip + 2, lipLow + 7)}C${at(lip - 0.7, lipLow + 16)} ${at(lip - 0.7, lipTop - 16)} ${at(lip + 2, lipTop - 7)}Z`;
  const seam = trace`M${at(lip + 14, lipTop + 3)}C${at(lip + 9, lipTop - 8)} ${at(lip + 9, lipLow + 8)} ${at(lip + 14, lipLow - 2)}`;
  const nozzle = exit + mix(-4, 32, c), point = exit + mix(-2, 66, c);
  const core = trace`M${at(exit - 10, z + mix(6, 24, c))}L${at(nozzle, z + mix(6, 14, c))}L${at(nozzle, z - mix(6, 16, c))}L${at(exit - 10, z - mix(6, 26, c))}Z`;
  const spike = trace`M${at(nozzle - 4, z + mix(4, 9, c))}L${at(point, z - 4)}L${at(nozzle - 4, z - mix(4, 12, c))}Z`;
  const pylon = trace`M${at(lip + mix(80, 50, c), top - 9)}C${at(lip + 90, top + mix(-9, 6, c))} ${wing(-130, mix(20, 64, c))} ${wing(-60, mix(20, 64.5, c))}L${wing(mix(-20, 4, c), mix(18, 44, c))}L${wing(mix(-26, -14, c), mix(12, 30, c))}Q${wing(mix(-30, -25.6, c), mix(9, 21, c))} ${wing(-40, mix(9, 21, c))}L${at(exit - 10, z + 9)}Z`;
  // The fan stands inside, seen as if the nacelle were cut open: its blades edge on, and the spinner ahead of them.
  const f = lip + 36, radius = p.fan / 2;
  const fan = trace`M${at(f, z + radius)}L${at(f + 6, z + radius)}L${at(f + 6, z - radius)}L${at(f, z - radius)}L${at(f, z - radius * 0.3)}Q${at(f - radius * 0.5, z - radius * 0.2)} ${at(f - radius * 0.7, z)}Q${at(f - radius * 0.5, z + radius * 0.2)} ${at(f, z + radius * 0.3)}Z`;

  // The angle-of-attack vane, one on each side of the nose. The manuals do not show it: its place and size are by eye.
  const vane = trace`M${at(134, 82)}L${at(156, 88)}L${at(156, 76)}Z`;

  return { body, cockpit, vane, fin, rudder, stabilizer, hinge, wing: wings, fairings, pylon, core, cone: spike, cowl, seam, fan };
};

export const path = (part: string, d: string, name = part) => `<path data-part="${part}" class="${name}" d="${d}"/>`;

/** The transform that stands the airplane on the ground, or holds it in the air. */
export const stand = (p: Airplane) => {
  const { stance, pivot } = derive(p);
  return `translate(0 ${round(-p.mainStance - p.height)}) rotate(${round(stance * 180 / Math.PI)}) rotate(${round(p.pitch)} ${pivot.join(' ')})`;
};

/** The airplane alone, as SVG markup standing on y = 0 with its main gear at x = 0. */
export const drawing = (state: State, { open = false, vane = false } = {}) => {
  const p = airplane(state), o = outlines(p);
  const up = 1 - p.gear, leg = (x: number, stands: number, wheel: number, swing: number, retreat: number) => {
    const low = stands - wheel;
    return `<g class="gear" transform="rotate(${round(swing * up)} ${x} -30) translate(${x} ${round(-retreat * up)})"><path class="leg" d="M0 -20V${round(low)}"/><circle class="tire" cy="${round(low)}" r="${round(wheel)}"/><circle class="hub" cy="${round(low)}" r="${round(wheel * 0.45)}"/></g>`;
  };
  return `<g class="aircraft" transform="${stand(p)}">`
    + leg(-p.wheelbase, p.noseStance, p.noseWheel, 110, 0) + leg(0, p.mainStance, p.mainWheel, 0, 60)
    + path('fin', o.fin) + path('rudder', o.rudder, 'seam') + path('body', o.body) + path('cockpit', o.cockpit)
    + `<g class="stabilizer" transform="rotate(${round(p.stabilizer)} ${o.hinge.map(round).join(' ')})">${path('stabilizer', o.stabilizer, 'surface')}</g>`
    + path('pylon', o.pylon) + path('fairings', o.fairings) + path('wing', o.wing) + path('cone', o.cone, 'core') + path('core', o.core)
    + `<g class="engine">` + path('cowl', o.cowl) + path('seam', o.seam) + (open ? path('fan', o.fan) : '') + `</g>${vane ? path('vane', o.vane) : ''}</g>`;
};

/* Marks. A dimension is a line between two short ticks; its ticks and its number keep their size in pixels, whatever the scale. */
const pixels = (x: number, y: number, inside: string, scale = 1) => `<g transform="translate(${round(x)} ${round(y)})"><g class="pixels" transform="scale(${round(scale)})">${inside}</g></g>`;
const inches = (n: number) => `${+n.toFixed(0)} in`;

const dimension = (x: number, from: number, to: number, label: string, scale: number) => {
  const tick = '<path class="tick" d="M-4 0H4"/>';
  return `<path class="measure" d="M${round(x)} ${round(from)}V${round(to)}"/>${pixels(x, from, tick, scale)}${pixels(x, to, tick, scale)}${label}`;
};

/** Someone 5 feet 9 inches tall, 69 inches: as tall as the fan of the MAX is wide. */
export const person = (x: number) => `<g class="person" transform="translate(${round(x)} 0)"><ellipse cx="0.8" cy="-64.4" rx="3.6" ry="4.6"/><path d="M-1.8 -62V-59C-4.6 -57.6 -5.6 -54 -5.4 -49C-5.2 -44 -4.4 -41 -4.6 -37C-4.8 -30 -4.6 -16 -4.2 -2.4C-4.2 -1 -4 0 -3 0H4.6C4.6 -1.6 2.6 -2 0.6 -2.8C0.8 -12 1.4 -21 2.4 -30C2.6 -21 2.6 -11 2.2 -2.4C2.2 -1 2.4 0 3.4 0H10.8C10.8 -1.6 8.6 -2 6.8 -2.8C7.2 -14 6.6 -28 5.8 -37C5.6 -41 6 -45 5.4 -50C5 -55.4 4.4 -57.8 1.8 -59V-62Z"/></g>`;

export const measureGap = (p: Airplane, x: number, scale = 1) => `<g class="gap">${dimension(x, -clearance(p), 0, pixels(x, 0, `<text class="under" y="22">${inches(clearance(p))}</text>`, scale), scale)}</g>`;

export const ground = '<path class="ground" d="M-4000 0H4000"/>';
