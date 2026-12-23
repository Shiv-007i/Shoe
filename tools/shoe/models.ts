import { Part, bolt, cell, kit, tOfX } from './kit';
import { sweep } from './mesh';
import { P2, clamp, curve, mix, poly, smax, smooth, spline } from './math';

const LAT: P2[] = [[0, 0.37], [0.15, 0.395], [0.35, 0.4], [0.5, 0.45], [0.68, 0.55], [0.8, 0.53], [0.92, 0.44], [1, 0.34]];
const MED: P2[] = [[0, 0.37], [0.15, 0.385], [0.35, 0.34], [0.5, 0.36], [0.68, 0.5], [0.8, 0.5], [0.92, 0.4], [1, 0.28]];

/** SHIFT-01. The runner: sharp panels, a lime blade, and windows cut through the heel. */
function shift(): Part[] {
  const k = kit({
    lat: LAT, med: MED,
    top: [[0, 1.55], [0.25, 1.5], [0.32, 1.13], [0.37, 0.95], [0.45, 0.76], [0.55, 0.61], [0.65, 0.5], [0.75, 0.42], [0.84, 0.36], [0.92, 0.3], [1, 0.26]],
    feather: [[0, 0.55], [0.2, 0.52], [0.45, 0.43], [0.7, 0.35], [0.88, 0.37], [1, 0.43]],
    ground: [[0, 0.17], [0.05, 0.075], [0.12, 0.012], [0.22, 0], [0.7, 0], [0.82, 0.035], [0.92, 0.11], [1, 0.22]],
    heel: [[0, 0], [0.2, 0.03], [0.45, 0.02], [0.7, -0.05], [0.84, -0.045], [1, 0]],
    toe: [0.82, 2.2],
    collar: [[0, 0.93], [0.05, 0.89], [0.16, 0.65], [0.24, 0.66], [0.33, 0.9], [0.37, 1.08], [0.42, 1.7]],
    throat: [[0.33, 0.2], [0.42, 0.175], [0.55, 0.15], [0.68, 0.115], [0.75, 0.09]],
  });
  const mudguard = k.panel([[1.5, -0.2], [1.74, 0.1], [2.1, 0.19], [2.32, 0.34], [2.58, 0.4], [2.72, 0.56], [3.2, 0.62], [3.2, -0.2]]);
  const strap = k.panel([[1.2, 0.98], [1.56, 1.0], [1.66, 0.62], [2.08, 0.24], [2.0, -0.2], [1.62, -0.2], [1.72, 0.12], [1.42, 0.44], [1.36, 0.72]]);
  const quarter = k.panel([
    [-0.2, 0.62], [0.28, 0.6], [0.5, 0.47], [0.74, 0.52], [1.0, 0.76], [1.12, 1.05], [1.33, 1.05], [1.28, 0.72], [1.08, 0.46], [1.2, 0.16], [1.36, -0.2],
    [1.06, -0.2], [0.94, 0.1], [0.82, 0.32], [0.5, 0.27], [0.24, 0.4], [-0.2, 0.42],
  ]);
  const counter = k.panel([[-0.2, -0.2], [-0.2, 0.34], [0.2, 0.32], [0.42, 0.18], [0.62, 0.2], [0.72, -0.2]]);
  const blade = k.panel([[0.86, -0.2], [1.08, -0.2], [0.8, 0.5], [0.73, 0.55], [0.56, 0.5]], 0.03);
  const eyestay = k.eyestay(0.335, 0.8, 0.15);
  k.patch('upper', 'knit', k.shell, { lift: 0, thick: 0.012, back: -0.035 });
  k.patch('overlay', 'suede', mudguard, { lift: 0.008, thick: 0.024 });
  k.patch('overlay', 'suede', eyestay, { lift: 0.022, thick: 0.026 });
  k.patch('overlay', 'synthetic', strap, { lift: 0.012, thick: 0.022 });
  k.patch('overlay', 'accent', quarter, { lift: 0.01, thick: 0.026 });
  k.patch('overlay', 'synthetic', counter, { lift: 0.018, thick: 0.03 });
  k.patch('blade', 'tpu', blade, { lift: 0.026, thick: 0.075, bevel: 0.11 });
  k.patch('tongue', 'tongue', k.tongue(0.332), { lift: -0.03, thick: 0.03, bevel: 0.07, back: -0.07 });
  k.patch('tongue', 'accent', k.mark(0, -1.085, 0.075, 'top'), { lift: 0.002, thick: 0.014, bevel: 0.01 });
  k.patch('overlay', 'tpu', k.mark(0, 0.4, 0.1, 'side'), { lift: 0.047, thick: 0.014, bevel: 0.01 });
  k.stitch(mudguard, 0.034, 0.034);
  k.stitch(eyestay, 0.03, 0.05);
  k.stitch(strap, 0.03, 0.035);
  k.stitch(quarter, 0.032, 0.037);
  k.stitch(counter, 0.034, 0.049);
  k.roll(0.355, 0.05);
  k.insole();
  k.laces([0.4, 0.458, 0.516, 0.574, 0.632, 0.69]);
  k.loop([[1.525, 1.0, 0], [1.53, 1.16, 0], [1.52, 1.32, 0], [1.56, 1.47, 0], [1.6, 1.6, 0], [1.55, 1.68, 0], [1.47, 1.64, 0], [1.44, 1.52, 0], [1.42, 1.4, 0], [1.4, 1.28, 0]]);

  const { feather, ground, centre } = k.L;
  const lip = curve([[0, 0.23], [0.07, 0.19], [0.17, 0.06], [0.34, 0.09], [0.5, 0.045], [0.75, 0.05], [0.9, 0.07], [1, 0.1]]);
  const holeA = poly([[0.16, 0.25], [0.3, 0.45], [0.7, 0.4], [0.56, 0.2]]);
  const holeB = poly([[0.74, 0.19], [0.87, 0.38], [1.24, 0.31], [1.08, 0.18]]);
  const wing = poly([[1.18, 0.4], [1.42, 0.17], [2.05, 0.13], [2.6, 0.2], [3.2, 0.34], [3.2, 0.42], [2.5, 0.29], [2.0, 0.25], [1.62, 0.31], [1.44, 0.44]]);
  const frame = poly([[-0.3, 0.14], [0.5, 0.1], [1.3, 0.12], [1.42, 0.33], [0.9, 0.46], [0.24, 0.54], [-0.3, 0.44]]);
  const scoop = poly([[1.5, 0.42], [1.68, 0.335], [2.05, 0.28], [2.42, 0.31], [2.1, 0.36], [1.8, 0.42]]);
  k.sole('midsole', 'foam', 0.0135, (x, y, z) => {
    const t = tOfX(x);
    const s = 1.5 - x;
    const lo = ground(t);
    const top = feather(t) + lip(t);
    const h = clamp((y - lo) / (top - lo));
    const flare =
      mix(0.1, 0.06, smooth(0.1, 0.6, t)) * (1 - h) + 0.035 + 0.05 * smooth(-0.012, 0.028, frame(s, y)) + 0.045 * smooth(-0.012, 0.022, wing(s, y)) -
      0.035 * smooth(-0.005, 0.03, scoop(s, y)) +
      // The heel kicks out behind the foot.
      0.13 * smooth(0.42, 0, s) * smooth(0.12, 0.42, y) * smooth(0.95, 0.55, y);
    let d = smax(k.print(x, z) - flare, y - top, 0.04);
    d = smax(d, lo + 0.075 - y, 0.03);
    d = smax(d, holeA(s, y) + 0.005, 0.035);
    d = smax(d, holeB(s, y) + 0.005, 0.035);
    return k.hollow(d, x, y, z);
  }, (p) => smooth(-0.004, 0.012, wing(1.5 - p[0], p[1])));
  // The windows are not empty: a ribbed lime cushion sits inside, set back from the frame.
  k.sole('midsole', 'tpu', 0.0125, (x, y, z) => {
    const s = 1.5 - x;
    const rib = 0.016 * Math.sin((s * 0.9 + y * 0.35) * 58);
    return smax(Math.min(-holeA(s, y), -holeB(s, y)) - 0.03, k.print(x, z) - 0.035 - rib, 0.02);
  }, () => 0);

  // Outsole: a thin skin with angular lugs.
  const lugs = (x: number, z: number) => {
    const c = cell(x * 4.6 + z * 1.6, z * 4.9 - Math.abs(z) * 1.2);
    return { gap: c.gap / 9.5, id: c.id };
  };
  const arch = (x: number, z: number) => smooth(0.36, 0.44, tOfX(x)) * smooth(0.6, 0.5, tOfX(x)) * smooth(0.36, 0.1, Math.abs(z - 0.02));
  k.sole('outsole', 'rubber', 0.0125, (x, y, z) => {
    const t = tOfX(x);
    const lo = ground(t);
    const wrap = 0.2 * smooth(0.9, 1, t) + 0.05 * smooth(0.07, 0, t);
    const edge = k.print(x, z) - mix(0.115, 0.085, smooth(0.1, 0.6, t)) - 0.01 * smooth(0.9, 1, t);
    let skin = smax(edge, y - (lo + 0.1 + wrap), 0.02);
    skin = smax(skin, lo + 0.065 - y, 0.012);
    let lug = smax(edge + 0.012, lo + 0.05 * arch(x, z) * 2 - y, 0.014);
    lug = smax(lug, 0.024 - lugs(x, z).gap * 0.9, 0.012);
    lug = smax(lug, arch(x, z) * 0.2 - 0.012, 0.02);
    // Under the arch: a shank of fine ribs around the brand's bolt, so the grip never stops.
    const inside = 0.03 - arch(x, z) * 0.2;
    const badge = -bolt((0.06 - x) / 0.26, (z - 0.02) / 0.26) * 0.26;
    const ribs = smax(smax((Math.abs((((x * 9 + Math.abs(z - 0.02) * 5) % 1) + 1) % 1 - 0.5) - 0.27) * 0.1, lo + 0.03 - y, 0.01), 0.035 - badge, 0.01);
    const shank = smax(Math.min(ribs, smax(badge, lo + 0.008 - y, 0.01)), inside, 0.012);
    return Math.min(skin, Math.max(Math.min(lug, shank), y - (lo + 0.085)));
  }, (p, n) => {
    const t = tOfX(p[0]);
    const c = lugs(p[0], p[2]);
    return n[1] < 0.4 && c.gap > 0.02 && p[1] < ground(t) + 0.055 && Math.abs(p[2] - centre(t)) < 0.24 && (arch(p[0], p[2]) > 0.01 ? bolt((0.06 - p[0]) / 0.26, (p[2] - 0.02) / 0.26) > -0.05 : c.id > 0.45) ? 1 : 0;
  }, 0.56);
  return k.parts;
}

/** SKID-02. The skate shoe: low, wide, a flat rubber wall and a fat tongue. */
function skid(): Part[] {
  const k = kit({
    lat: [[0, 0.38], [0.15, 0.41], [0.35, 0.42], [0.5, 0.47], [0.68, 0.56], [0.8, 0.55], [0.92, 0.45], [1, 0.34]],
    med: [[0, 0.38], [0.15, 0.4], [0.35, 0.36], [0.5, 0.39], [0.68, 0.51], [0.8, 0.52], [0.92, 0.42], [1, 0.3]],
    top: [[0, 1.25], [0.25, 1.22], [0.32, 0.99], [0.37, 0.86], [0.45, 0.72], [0.55, 0.6], [0.65, 0.52], [0.75, 0.46], [0.85, 0.42], [0.93, 0.38], [1, 0.34]],
    feather: [[0, 0.33], [0.5, 0.3], [0.85, 0.3], [1, 0.34]],
    ground: [[0, 0.03], [0.05, 0], [0.78, 0], [0.9, 0.025], [1, 0.085]],
    heel: [[0, 0], [0.2, 0.025], [0.45, 0], [0.62, -0.03], [0.9, 0]],
    toe: [0.83, 2.3],
    square: 1.9,
    collar: [[0, 0.72], [0.05, 0.7], [0.16, 0.5], [0.25, 0.52], [0.33, 0.76], [0.37, 0.93], [0.42, 1.6]],
    throat: [[0.33, 0.22], [0.45, 0.19], [0.6, 0.165], [0.72, 0.14]],
    throatEnd: 0.7,
  });
  const cap = k.panel([[2.36, -0.2], [2.3, 0.3], [2.16, 0.62], [2.12, 1.3], [3.3, 1.3], [3.3, -0.2]], 0.03);
  const slash = k.panel([[0.62, -0.2], [0.5, 0.08], [1.02, 0.7], [1.3, 0.7], [1.12, 0.4], [1.96, 0.5], [2.1, 0.34], [1.06, 0.16], [0.98, -0.2]], 0.025);
  const heel = k.panel([[-0.3, -0.2], [-0.3, 0.9], [0.2, 0.9], [0.24, 0.42], [0.42, 0.24], [0.46, -0.2]], 0.03);
  const ollie = k.panel([[1.98, -0.2], [2.02, 0.2], [2.3, 0.27], [2.62, 0.25], [2.7, -0.2]], 0.03);
  const eyestay = k.eyestay(0.335, 0.765, 0.17);
  k.patch('upper', 'canvas', k.shell, { lift: 0, thick: 0.014, back: -0.04 });
  k.patch('overlay', 'suede', cap, { lift: 0.006, thick: 0.02 });
  k.patch('overlay', 'suede', eyestay, { lift: 0.02, thick: 0.026 });
  k.patch('overlay', 'accent', slash, { lift: 0.012, thick: 0.024 });
  k.patch('overlay', 'suede', heel, { lift: 0.014, thick: 0.026 });
  k.patch('overlay', 'suede', ollie, { lift: 0.03, thick: 0.02 });
  k.patch('tongue', 'tongue', k.tongue(0.318), { lift: -0.02, thick: 0.075, bevel: 0.13, back: -0.09 });
  k.patch('tongue', 'tpu', k.mark(0, -1.06, 0.1, 'top'), { lift: 0.052, thick: 0.014, bevel: 0.01 });
  k.patch('overlay', 'tpu', k.mark(0, 0.5, 0.12, 'side'), { lift: 0.04, thick: 0.014, bevel: 0.01 });
  for (const inset of [0.03, 0.062]) k.stitch(cap, inset, 0.027);
  k.stitch(eyestay, 0.03, 0.047);
  k.stitch(slash, 0.026, 0.037);
  k.stitch(heel, 0.03, 0.041);
  k.roll(0.355, 0.062);
  k.insole();
  k.laces([0.4, 0.46, 0.52, 0.58, 0.64], 0.055, 0.03);

  const { ground, feather } = k.L;
  const wallTop = (t: number) => feather(t) + 0.085 + 0.05 * smooth(0.86, 1, t);
  k.sole('midsole', 'foam', 0.0125, (x, y, z) => {
    const t = tOfX(x);
    const lo = ground(t);
    const groove = Math.exp(-Math.pow((y - wallTop(t) + 0.085) / 0.011, 2)) * 0.02;
    const bumper = 0.028 * smooth(0.85, 0.87, t) * smooth(wallTop(t) - 0.02, wallTop(t) - 0.035, y);
    let d = smax(k.print(x, z) - 0.062 - bumper + groove, y - wallTop(t), 0.025);
    d = smax(d, lo + 0.05 - y, 0.015);
    return k.hollow(d, x, y, z);
  }, (p) => {
    const y = p[1] - wallTop(tOfX(p[0]));
    return y > -0.076 && y < -0.034 ? 1 : 0;
  }, 0.6);
  // Waffle: small diamonds, all the way across.
  k.sole('outsole', 'rubber', 0.0125, (x, y, z) => {
    const t = tOfX(x);
    const lo = ground(t);
    const edge = k.print(x, z) - 0.075;
    const u = Math.abs((((x + z) * 7.2) % 1 + 1) % 1 - 0.5);
    const v = Math.abs((((x - z) * 7.2) % 1 + 1) % 1 - 0.5);
    const skin = smax(smax(edge, y - (lo + 0.075), 0.015), lo + 0.035 - y, 0.01);
    const lug = smax(smax(edge + 0.02, lo - y, 0.01), (Math.max(u, v) - 0.36) * 0.12, 0.008);
    return Math.min(skin, Math.max(lug, y - (lo + 0.05)));
  }, () => 0, 0.3);
  return k.parts;
}

/** STOMP-03. The high-top: a tower with a strap, on a stack of blocks. */
function stomp(): Part[] {
  const k = kit({
    lat: LAT.map(([t, w]): P2 => [t, w * 1.05]), med: MED.map(([t, w]): P2 => [t, w * 1.05]),
    top: [[0, 2.5], [0.26, 2.45], [0.32, 1.85], [0.37, 1.42], [0.43, 1.12], [0.52, 0.84], [0.62, 0.66], [0.74, 0.53], [0.85, 0.46], [0.93, 0.4], [1, 0.34]],
    feather: [[0, 0.62], [0.3, 0.58], [0.6, 0.5], [0.85, 0.48], [1, 0.53]],
    ground: [[0, 0.09], [0.07, 0.01], [0.16, 0], [0.72, 0], [0.86, 0.05], [1, 0.2]],
    heel: [[0, 0], [0.25, 0.035], [0.6, 0], [1, -0.055], [1.45, -0.03], [1.8, 0.03]],
    toe: [0.84, 2.4],
    collar: [[0, 1.66], [0.05, 1.62], [0.17, 1.42], [0.26, 1.46], [0.32, 1.66], [0.36, 2.1], [0.4, 2.9]],
    throat: [[0.27, 0.2], [0.4, 0.185], [0.55, 0.16], [0.7, 0.13]],
    throatEnd: 0.705,
  });
  const mudguard = k.panel([[1.32, -0.2], [1.52, 0.16], [1.96, 0.24], [2.16, 0.46], [2.46, 0.5], [2.62, 0.72], [3.3, 0.82], [3.3, -0.2]]);
  const heel = k.panel([[-0.3, -0.2], [-0.3, 0.78], [0.3, 0.74], [0.46, 0.46], [0.74, 0.4], [0.84, -0.2]]);
  const wedge = k.panel([[0.94, -0.2], [0.82, 0.46], [1.06, 0.86], [1.0, 1.3], [1.7, 1.3], [1.52, 0.8], [1.7, 0.42], [1.42, 0.1], [1.3, -0.2]]);
  const strap = k.panel([[-0.3, 0.95], [-0.3, 1.24], [0.5, 1.14], [0.98, 1.34], [1.4, 1.34], [1.4, 1.06], [1.02, 1.04], [0.54, 0.86]], 0.03);
  const cuff = k.panel([[-0.3, 1.42], [-0.3, 2], [1.3, 2], [1.02, 1.5], [0.5, 1.3]], 0.03);
  const blade = k.panel([[1.0, -0.2], [1.2, -0.2], [1.2, 0.5], [1.06, 0.58], [0.98, 0.42]], 0.03);
  const eyestay = k.eyestay(0.28, 0.77, 0.15);
  k.patch('upper', 'knit', k.shell, { lift: 0, thick: 0.014, back: -0.045 });
  k.patch('overlay', 'suede', mudguard, { lift: 0.008, thick: 0.03 });
  k.patch('overlay', 'suede', eyestay, { lift: 0.022, thick: 0.028 });
  k.patch('overlay', 'synthetic', wedge, { lift: 0.01, thick: 0.024 });
  k.patch('overlay', 'suede', cuff, { lift: 0.01, thick: 0.03 });
  k.patch('overlay', 'synthetic', heel, { lift: 0.016, thick: 0.034 });
  k.patch('overlay', 'accent', strap, { lift: 0.05, thick: 0.04 });
  k.patch('blade', 'tpu', blade, { lift: 0.03, thick: 0.07, bevel: 0.08 });
  k.patch('tongue', 'tongue', k.tongue(0.313), { lift: -0.02, thick: 0.05, bevel: 0.1, back: -0.08 });
  k.patch('blade', 'thread', k.mark(0, 1.08, 0.13, 'side'), { lift: 0.088, thick: 0.012, bevel: 0.01 });
  k.stitch(mudguard, 0.034, 0.04);
  k.stitch(eyestay, 0.03, 0.052);
  k.stitch(wedge, 0.03, 0.036);
  k.stitch(heel, 0.034, 0.052);
  k.stitch(strap, 0.032, 0.092);
  k.roll(0.31, 0.068);
  k.insole();
  k.laces([0.335, 0.385, 0.436, 0.488, 0.54, 0.592, 0.644], 0.046, 0.01);
  k.loop([[1.5, 1.86, 0], [1.54, 2.02, 0], [1.55, 2.18, 0], [1.58, 2.34, 0], [1.56, 2.44, 0], [1.47, 2.44, 0], [1.43, 2.32, 0], [1.41, 2.16, 0], [1.4, 2.04, 0]], 0.075);

  const { feather, ground } = k.L;
  /** Blocks along the side, each stepping out of line with the last. */
  const block = (s: number) => {
    const u = (s + 0.12) / 0.46;
    const i = Math.floor(u);
    const f = u - i;
    return { out: [0.02, 0.085, 0.045, 0.1, 0.03, 0.09, 0.05][((i % 7) + 7) % 7], seam: Math.min(f, 1 - f) * 0.46, i };
  };
  k.sole('midsole', 'foam', 0.014, (x, y, z) => {
    const t = tOfX(x);
    const lo = ground(t);
    const top = feather(t) + 0.1 + 0.05 * smooth(0.12, 0, t);
    const b = block(1.5 - x + (y - 0.3) * 0.35);
    const mid = smooth(lo + 0.2, lo + 0.23, y) * smooth(top - 0.08, top - 0.11, y);
    const flare = 0.075 + b.out * mid - 0.035 * smooth(0.016, 0.004, b.seam) * mid;
    let d = smax(k.print(x, z) - flare, y - top, 0.035);
    d = smax(d, lo + 0.14 - y, 0.02);
    return k.hollow(d, x, y, z);
  }, (p) => {
    const t = tOfX(p[0]);
    const lo = ground(t);
    const top = feather(t) + 0.1;
    const b = block(1.5 - p[0] + (p[1] - 0.3) * 0.35);
    return p[1] > lo + 0.225 && p[1] < top - 0.09 && Math.abs(b.i) % 2 === 1 ? 1 : 0;
  }, 1);
  const lugs = (x: number, z: number) => {
    const c = cell(x * 3.1 + z * 0.8, z * 3.3 + 0.3);
    return { gap: c.gap / 6.4, id: c.id };
  };
  k.sole('outsole', 'rubber', 0.0135, (x, y, z) => {
    const t = tOfX(x);
    const lo = ground(t);
    const edge = k.print(x, z) - 0.12;
    const skin = smax(smax(edge, y - (lo + 0.18 + 0.16 * smooth(0.9, 1, t)), 0.02), lo + 0.115 - y, 0.012);
    let lug = smax(edge, lo - y, 0.018);
    lug = smax(lug, 0.03 - lugs(x, z).gap * 0.9, 0.014);
    return Math.min(skin, Math.max(lug, y - (lo + 0.14)));
  }, (p, n) => (n[1] < 0.4 && p[1] < ground(tOfX(p[0])) + 0.1 && lugs(p[0], p[2]).id > 0.62 ? 1 : 0), 0.62);
  return k.parts;
}

/** SLIP-04. No laces: a sock held by three ribs, riding on bubbles. */
function slip(): Part[] {
  const k = kit({
    lat: LAT, med: MED,
    top: [[0, 1.4], [0.25, 1.36], [0.32, 1.06], [0.37, 0.9], [0.45, 0.74], [0.55, 0.6], [0.65, 0.5], [0.75, 0.43], [0.84, 0.37], [0.92, 0.31], [1, 0.26]],
    feather: [[0, 0.6], [0.22, 0.52], [0.5, 0.42], [0.75, 0.36], [1, 0.47]],
    ground: [[0, 0.26], [0.06, 0.12], [0.16, 0.02], [0.27, 0], [0.62, 0], [0.8, 0.055], [0.92, 0.17], [1, 0.31]],
    heel: [[0, 0], [0.2, 0.035], [0.45, 0.01], [0.7, -0.04], [1, 0.05]],
    toe: [0.8, 2.1],
    collar: [[0, 0.9], [0.05, 0.85], [0.16, 0.62], [0.25, 0.65], [0.33, 0.88], [0.385, 1.06], [0.41, 1.25], [0.44, 2]],
  });
  const wave = (s: number, a: number, p: number) => Math.sin(s * 3.6 + p) * a;
  const guard = k.trim((t, g) => 0.2 + 0.18 * smooth(1.6, 2.7, t * 3) + wave(t * 3, 0.07, 0.4) - g, 0.02);
  const back = k.trim((t, g) => Math.min((0.62 - t * 3 + wave(g * 2, 0.09, 0) + 0.1) * 0.8, 1), 0.03);
  const rib = (at: number, w: number) => k.trim((t, g) => {
    const s = t * 3;
    const line = s - at - (g - 0.35) * 0.42 - 0.07 * Math.sin(g * 6.2);
    return Math.min((w * (0.75 + 0.5 * g) - Math.abs(line)) * 0.9, 1.4 - g);
  }, 0.02);
  k.patch('upper', 'knit', k.shell, { lift: 0, thick: 0.016, back: -0.035 });
  k.patch('overlay', 'suede', back, { lift: 0.008, thick: 0.02 });
  k.patch('overlay', 'accent', guard, { lift: 0.016, thick: 0.03, bevel: 0.05 });
  for (const [at, w] of [[1.08, 0.062], [1.38, 0.052], [1.66, 0.042]]) k.patch('blade', 'tpu', rib(at, w), { lift: 0.02, thick: 0.05, bevel: 0.05 });
  k.patch('overlay', 'tpu', k.mark(0, 0.52, 0.13, 'side'), { lift: 0.022, thick: 0.02, bevel: 0.012 });
  k.stitch(back, 0.03, 0.029);
  k.roll(0.405, 0.045, 'accent');
  k.insole();
  k.loop([[1.52, 1.12, 0], [1.54, 1.28, 0], [1.56, 1.42, 0], [1.6, 1.56, 0], [1.56, 1.66, 0], [1.47, 1.64, 0], [1.44, 1.52, 0], [1.43, 1.4, 0], [1.41, 1.3, 0]], 0.085);

  const { feather, ground } = k.L;
  const bubbles = [[0.34, 0.33, 0.115], [0.68, 0.29, 0.1], [0.98, 0.255, 0.084], [1.24, 0.23, 0.068], [1.45, 0.215, 0.053], [1.62, 0.205, 0.04]];
  const lip = curve([[0, 0.26], [0.08, 0.2], [0.2, 0.07], [0.5, 0.05], [0.85, 0.05], [1, 0.11]]);
  k.sole('midsole', 'foam', 0.0135, (x, y, z) => {
    const t = tOfX(x);
    const s = 1.5 - x;
    const lo = ground(t);
    const top = feather(t) + lip(t);
    const h = clamp((y - lo) / (top - lo));
    const flare = 0.05 + 0.05 * Math.sin(h * Math.PI) + 0.022 * Math.sin(s * 5.2 + h * 3.2) + 0.12 * smooth(0.4, 0, s) * smooth(0.15, 0.45, y) * smooth(0.98, 0.6, y);
    let d = smax(k.print(x, z) - flare, y - top, 0.06);
    d = smax(d, lo + 0.06 - y, 0.03);
    for (const [bx, by, r] of bubbles) d = smax(d, r - Math.hypot(s - bx, y - by), 0.03);
    return k.hollow(d, x, y, z);
  }, (p) => (bubbles.some(([bx, by, r]) => Math.hypot(1.5 - p[0] - bx, p[1] - by) < r + 0.022) ? 1 : 0), 1);
  // Ripples, like a stone dropped under the ball of the foot.
  const ripple = (x: number, z: number) => Math.abs((((Math.hypot(x + 0.55, z * 1.15) * 7) % 1) + 1) % 1 - 0.5) * 2;
  k.sole('outsole', 'rubber', 0.0125, (x, y, z) => {
    const t = tOfX(x);
    const lo = ground(t);
    const edge = k.print(x, z) - 0.075;
    const skin = smax(smax(edge, y - (lo + 0.09 + 0.12 * smooth(0.92, 1, t)), 0.02), lo + 0.055 - y, 0.012);
    const lug = smax(smax(edge + 0.015, lo - y, 0.016), (ripple(x, z) - 0.62) * 0.06, 0.012);
    return Math.min(skin, Math.max(lug, y - (lo + 0.075)));
  }, (p) => (Math.floor(Math.hypot(p[0] + 0.55, p[2] * 1.15) * 7 + 0.5) % 3 === 1 && p[1] < ground(tOfX(p[0])) + 0.05 ? 1 : 0), 0.62);
  return k.parts;
}

/** SNAP-05. The clog: round, full of holes, and it has teeth. */
function snap(): Part[] {
  const k = kit({
    lat: LAT.map(([t, w]): P2 => [t, w * 1.08]), med: MED.map(([t, w]): P2 => [t, w * 1.1]),
    top: [[0, 1.0], [0.3, 1.0], [0.42, 0.98], [0.55, 0.92], [0.7, 0.82], [0.85, 0.68], [1, 0.5]],
    feather: [[0, 0.46], [0.2, 0.4], [0.45, 0.38], [0.7, 0.33], [0.88, 0.34], [1, 0.38]],
    ground: [[0, 0.09], [0.08, 0.015], [0.2, 0], [0.72, 0], [0.86, 0.035], [1, 0.14]],
    heel: [[0, 0], [1, 0.02]],
    toe: [0.8, 2.6],
    square: 3,
    collar: [[0, 0.2], [0.14, 0.2], [0.27, 0.3], [0.36, 0.52], [0.42, 0.76], [0.47, 1.12], [0.5, 1.8]],
  });
  const { feather, ground, half, on, halfW } = k.L;
  // How far round the edge a point is, so the teeth stay one size around the toe.
  const N = 600;
  const run = [0];
  for (let i = 1; i <= N; i++) run.push(run[i - 1] + Math.hypot(3 / N, halfW(i / N, 1) - halfW((i - 1) / N, 1)));
  const along = (t: number) => run[Math.round(clamp(t) * N)];
  const holes = (t: number, g: number, G: number, side: number) => {
    const u = (G - g) * side;
    const v = t * 3 - 1.86;
    const row = Math.round(v / 0.17);
    if (row < 0 || row > 4) return 1;
    const odd = row % 2 ? 0.5 : 0;
    const col = Math.round(u / 0.21 - odd) + odd;
    return Math.abs(col) > 2.1 - row * 0.22 ? 1 : Math.hypot(u - col * 0.21, v - row * 0.17) - 0.05;
  };
  k.patch('upper', 'synthetic', (t, g, G, side) => Math.min(k.shell(t, g, G, side), holes(t, g, G, side)), { lift: 0, thick: 0.05, bevel: 0.05, back: -0.05 });
  // The grin: a dark mouth, and two rows of teeth that nearly meet.
  const lip = (t: number) => 0.3 + 0.13 * smooth(0.66, 0.5, t);
  const mouth = (t: number, g: number) => Math.min(lip(t) - g, g + 0.3 - 0.76 * smooth(0.62, 0.49, t));
  const tooth = (t: number, shift: number) => Math.abs((((along(t) / 0.17 + shift) % 1) + 1) % 1 - 0.5) * 2;
  k.patch('overlay', 'accent', mouth, { lift: 0.036, thick: 0.02 });
  k.patch('overlay', 'thread', (t, g) => Math.min((0.07 + 0.12 * tooth(t, 0) - g) * 0.7, mouth(t, g) - 0.012), { lift: 0.05, thick: 0.034, bevel: 0.03 });
  k.patch('overlay', 'thread', (t, g) => Math.min((g - lip(t) + 0.01 + 0.13 * tooth(t, 0.5)) * 0.7, mouth(t, g) - 0.004), { lift: 0.05, thick: 0.034, bevel: 0.03 });
  // Eyes on top, half shut. It has seen your other shoes.
  const eyes = [1, -1].map((s) => on(0.535, half(0.535) - 0.27, s, 0.075));
  const ball = (x: number, y: number, z: number, r: number, dx = 0, dy = 0) => Math.min(...eyes.map((e) => Math.hypot(x - e[0] - dx, y - e[1] - dy, z - e[2]) - r));
  k.sole('overlay', 'thread', 0.0135, (x, y, z) => ball(x, y, z, 0.128), () => 0, 1.7);
  k.sole('overlay', 'synthetic', 0.0135, (x, y, z) => smax(ball(x, y, z, 0.156), (eyes[0][0] - x) * 0.72 - (y - eyes[0][1]) * 0.7 + 0.02, 0.02), () => 0, 1.7);
  k.sole('overlay', 'rubber', 0.0125, (x, y, z) => Math.min(...eyes.map((e, i) => Math.hypot(x - e[0] + 0.088, y - e[1] + 0.012, z - e[2] - (i ? -0.062 : 0.062)) - 0.052)), () => 0, 1.7);
  // The strap swings on two rivets.
  const pin = 0.385;
  k.patch('blade', 'suede', (t, g) => 0.1 - Math.hypot((t - pin) * 3, g - 0.4), { lift: 0.075, thick: 0.05, bevel: 0.04 });
  const from = on(pin, 0.4, 1, 0.06);
  const to = on(pin, 0.4, -1, 0.06);
  const path = spline([from, [0.72, 0.9, from[2] + 0.03], [1.2, 1.0, 0.41], [1.53, 1.05, 0.2], [1.62, 1.06, 0], [1.53, 1.05, -0.18], [1.2, 1.0, -0.38], [0.72, 0.9, to[2] - 0.03], to], 120);
  sweep(k.part('blade', 'suede'), path, (i) => [Math.max(0, path[i][0] - 0.9) * 1.1, 0, path[i][2]], 0.095, 0.03, 3);
  k.insole();
  k.sole('midsole', 'foam', 0.0135, (x, y, z) => {
    const t = tOfX(x);
    const lo = ground(t);
    const top = feather(t) + 0.045 + 0.05 * smooth(0.12, 0, t);
    const groove = 0.028 * smooth(0.035, 0.012, Math.abs(y - mix(lo, top, 0.62)));
    return k.hollow(smax(smax(k.print(x, z) - 0.105 + groove, y - top, 0.05), lo + 0.05 - y, 0.03), x, y, z);
  }, () => 0, 0.8);
  k.sole('outsole', 'rubber', 0.0125, (x, y, z) => {
    const t = tOfX(x);
    const lo = ground(t);
    const edge = k.print(x, z) - 0.115;
    const skin = smax(smax(edge, y - lo - 0.09, 0.02), lo + 0.045 - y, 0.012);
    const zig = Math.abs((((x * 4.4 + Math.abs((((z * 3.2) % 1) + 1) % 1 - 0.5) * 1.3) % 1) + 1) % 1 - 0.5);
    return Math.min(skin, Math.max(smax(smax(edge + 0.012, lo - y, 0.012), (zig - 0.33) * 0.14, 0.01), y - lo - 0.07));
  }, () => 0, 0.4);
  return k.parts;
}

/** SCOUT-06. The hiker: a rubber rand, rope laces, and a sole like a saw. */
function scout(): Part[] {
  const k = kit({
    lat: LAT.map(([t, w]): P2 => [t, w * 1.03]), med: MED.map(([t, w]): P2 => [t, w * 1.03]),
    top: [[0, 2], [0.26, 1.95], [0.32, 1.5], [0.37, 1.18], [0.44, 0.93], [0.53, 0.73], [0.63, 0.59], [0.74, 0.49], [0.85, 0.43], [0.93, 0.37], [1, 0.31]],
    feather: [[0, 0.56], [0.3, 0.52], [0.6, 0.45], [0.85, 0.43], [1, 0.5]],
    ground: [[0, 0.14], [0.06, 0.03], [0.14, 0], [0.7, 0], [0.84, 0.05], [1, 0.24]],
    heel: [[0, 0], [0.25, 0.03], [0.6, -0.02], [1, -0.05], [1.4, 0]],
    toe: [0.83, 2.2],
    collar: [[0, 1.3], [0.05, 1.26], [0.17, 1.06], [0.26, 1.1], [0.32, 1.28], [0.36, 1.55], [0.4, 2.2]],
    throat: [[0.3, 0.2], [0.42, 0.18], [0.56, 0.155], [0.7, 0.12]],
    throatEnd: 0.7,
  });
  const saw = (s: number, p: number, h: number) => Math.abs((((s / p) % 1) + 1) % 1 - 0.5) * 2 * h;
  const rand = k.trim((t, g) => 0.13 + saw(t * 3, 0.34, 0.09) + 0.2 * smooth(2.3, 2.75, t * 3) - g, 0.015);
  const vamp = k.panel([[1.66, -0.2], [1.52, 0.42], [1.74, 0.72], [2.1, 0.62], [2.5, 0.72], [3.3, 0.9], [3.3, -0.2]], 0.03);
  const peak = k.panel([[0.42, -0.2], [0.98, 0.98], [1.24, 0.52], [1.36, 0.7], [1.6, -0.2]], 0.02);
  const cuff = k.panel([[-0.3, 0.86], [-0.3, 1.8], [1.3, 1.8], [1.0, 1.0], [0.5, 0.86]], 0.03);
  const heel = k.panel([[-0.3, -0.2], [-0.3, 0.62], [0.24, 0.56], [0.5, -0.2]]);
  const snow = k.panel([[0.78, 0.56], [0.98, 0.98], [1.13, 0.71], [1.02, 0.62], [0.95, 0.7], [0.87, 0.58]], 0.01);
  const eyestay = k.eyestay(0.3, 0.77, 0.14);
  k.patch('upper', 'canvas', k.shell, { lift: 0, thick: 0.014, back: -0.045 });
  k.patch('overlay', 'suede', vamp, { lift: 0.008, thick: 0.026 });
  k.patch('overlay', 'suede', eyestay, { lift: 0.022, thick: 0.028 });
  k.patch('overlay', 'accent', peak, { lift: 0.014, thick: 0.026 });
  k.patch('overlay', 'thread', snow, { lift: 0.032, thick: 0.02, bevel: 0.015 });
  k.patch('overlay', 'suede', cuff, { lift: 0.01, thick: 0.03 });
  k.patch('overlay', 'synthetic', heel, { lift: 0.02, thick: 0.03 });
  k.patch('blade', 'rubber', rand, { lift: 0.034, thick: 0.034, bevel: 0.03 });
  k.patch('tongue', 'tongue', k.tongue(0.305), { lift: -0.02, thick: 0.06, bevel: 0.11, back: -0.085 });
  k.stitch(vamp, 0.032, 0.036); k.stitch(eyestay, 0.03, 0.052); k.stitch(peak, 0.028, 0.041); k.stitch(cuff, 0.034, 0.042);
  k.roll(0.31, 0.07);
  k.insole();
  k.laces([0.35, 0.402, 0.455, 0.508, 0.561, 0.614, 0.662], 0.032, 0.012);
  k.loop([[1.5, 1.42, 0], [1.54, 1.58, 0], [1.55, 1.74, 0], [1.59, 1.9, 0], [1.56, 2, 0], [1.47, 1.99, 0], [1.43, 1.86, 0], [1.41, 1.7, 0]], 0.075);
  const { feather, ground } = k.L;
  k.sole('midsole', 'foam', 0.0135, (x, y, z) => {
    const t = tOfX(x);
    const lo = ground(t);
    const top = feather(t) + 0.085 + 0.06 * smooth(0.12, 0, t);
    const step = 0.05 * smooth(-0.01, 0.015, lo + 0.2 + saw(1.5 - x + 0.1, 0.42, 0.1) - y);
    let d = smax(k.print(x, z) - 0.07 - step, y - top, 0.035);
    d = smax(d, lo + 0.12 - y, 0.02);
    return k.hollow(d, x, y, z);
  }, (p) => (p[1] < ground(tOfX(p[0])) + 0.2 + saw(1.5 - p[0] + 0.1, 0.42, 0.1) ? 1 : 0), 0.95);
  k.sole('outsole', 'rubber', 0.0135, (x, y, z) => {
    const t = tOfX(x);
    const lo = ground(t);
    const edge = k.print(x, z) - 0.13;
    const skin = smax(smax(edge, y - (lo + 0.165 + 0.2 * smooth(0.9, 1, t)), 0.02), lo + 0.11 - y, 0.012);
    const v = Math.abs((((x + Math.abs(z) * 0.75) * 3.4) % 1 + 1) % 1 - 0.5);
    const lug = smax(smax(smax(edge - 0.015, lo - y, 0.014), (v - 0.31) * 0.24, 0.012), 0.03 - Math.abs(z), 0.012);
    return Math.min(skin, Math.max(lug, y - (lo + 0.13)));
  }, (p, n) => (n[1] < 0.4 && p[1] < ground(tOfX(p[0])) + 0.09 && Math.abs(p[2]) < 0.26 ? 1 : 0), 0.75);
  return k.parts;
}

/** SPIKE-07. The sprinter: a blade of a shoe, standing on eleven teeth. */
function spike(): Part[] {
  const k = kit({
    lat: LAT.map(([t, w]): P2 => [t, w * 0.94]), med: MED.map(([t, w]): P2 => [t, w * 0.94]),
    top: [[0, 1.4], [0.25, 1.35], [0.32, 1.02], [0.37, 0.85], [0.45, 0.67], [0.55, 0.53], [0.65, 0.43], [0.75, 0.36], [0.84, 0.3], [0.92, 0.24], [1, 0.19]],
    feather: [[0, 0.62], [0.2, 0.52], [0.45, 0.37], [0.7, 0.29], [0.88, 0.34], [1, 0.46]],
    ground: [[0, 0.42], [0.12, 0.3], [0.3, 0.19], [0.5, 0.13], [0.7, 0.12], [0.85, 0.18], [1, 0.33]],
    heel: [[0, 0], [0.2, 0.03], [0.45, 0], [0.7, -0.06], [1, 0.02]],
    toe: [0.78, 1.9],
    collar: [[0, 0.8], [0.05, 0.75], [0.16, 0.5], [0.25, 0.54], [0.33, 0.8], [0.37, 0.96], [0.42, 1.6]],
    throat: [[0.33, 0.16], [0.45, 0.14], [0.6, 0.11], [0.72, 0.08]],
    throatEnd: 0.71,
  });
  const claw = (at: number, w: number) => k.trim((t, g) => { const s = t * 3; return w * (1 - g * 0.95) - Math.abs(s - at - g * -0.85 - g * g * 0.5); }, 0.01);
  const nose = k.trim((t, g) => (t * 3 - 2.34 - g * 0.6) * 0.8, 0.02);
  const eyestay = k.eyestay(0.34, 0.77, 0.1);
  k.patch('upper', 'knit', k.shell, { lift: 0, thick: 0.01, back: -0.03 });
  k.patch('overlay', 'synthetic', nose, { lift: 0.006, thick: 0.016 });
  k.patch('overlay', 'suede', eyestay, { lift: 0.018, thick: 0.02 });
  [1.15, 1.6, 2.05].forEach((s, i) => k.patch(i === 1 ? 'blade' : 'overlay', i === 1 ? 'tpu' : 'accent', claw(s, 0.17), { lift: 0.012, thick: 0.032, bevel: 0.05 }));
  k.patch('tongue', 'tongue', k.tongue(0.33), { lift: -0.03, thick: 0.025, bevel: 0.06, back: -0.06 });
  k.patch('overlay', 'tpu', k.mark(0, 0.42, 0.12, 'side'), { lift: 0.012, thick: 0.018, bevel: 0.01 });
  k.stitch(eyestay, 0.024, 0.037);
  k.roll(0.355, 0.04);
  k.insole();
  k.laces([0.4, 0.452, 0.504, 0.556, 0.608, 0.66], 0.034);
  k.loop([[1.52, 1.1, 0], [1.54, 1.26, 0], [1.57, 1.4, 0], [1.62, 1.53, 0], [1.57, 1.61, 0], [1.49, 1.57, 0], [1.45, 1.45, 0], [1.42, 1.32, 0]], 0.05);
  const { feather, ground, centre } = k.L;
  k.sole('midsole', 'foam', 0.0125, (x, y, z) => {
    const t = tOfX(x);
    const lo = ground(t);
    const h = clamp((y - lo) / (feather(t) + 0.07 - lo));
    let d = smax(k.print(x, z) - 0.03 - 0.05 * h - 0.14 * smooth(0.4, 0, 1.5 - x) * smooth(0.35, 0.6, y), y - feather(t) - 0.06 - 0.16 * smooth(0.12, 0, t), 0.03);
    d = smax(d, lo + 0.05 - y, 0.03);
    return k.hollow(d, x, y, z);
  }, (p) => (p[1] < ground(tOfX(p[0])) + 0.13 ? 1 : 0), 1);
  const teeth = [[-1.2, 0], [-1, 0.24], [-1, -0.22], [-0.66, 0.36], [-0.66, -0.32], [-0.3, 0.32], [-0.3, -0.26], [0.45, 0.2], [0.45, -0.18], [1.12, 0.17], [1.12, -0.17]];
  k.sole('outsole', 'rubber', 0.0115, (x, y, z) => {
    const t = tOfX(x);
    const lo = ground(t);
    let d = smax(smax(k.print(x, z) - 0.035, y - lo - 0.075, 0.015), lo + 0.02 - y, 0.012);
    for (const [px, pz] of teeth) {
      const base = ground(tOfX(px)) + 0.05;
      const h = clamp((base - y) / base);
      d = Math.min(d, Math.max((Math.hypot(x - px, z - centre(tOfX(px)) - pz) - 0.085 * (1 - h * 0.8)) * 0.8, y - base, -y));
    }
    return d;
  }, (p) => (p[1] < ground(tOfX(p[0])) + 0.012 ? 1 : 0), 0.55);
  return k.parts;
}

/** SIESTA-08. The slide: one fat strap over a bed. */
function siesta(): Part[] {
  const k = kit({
    lat: LAT.map(([t, w]): P2 => [t, w * 1.04]), med: MED.map(([t, w]): P2 => [t, w * 1.04]),
    top: [[0, 0.9], [0.3, 0.88], [0.42, 0.8], [0.55, 0.68], [0.68, 0.58], [0.8, 0.5], [0.92, 0.4], [1, 0.3]],
    feather: [[0, 0.5], [0.2, 0.44], [0.45, 0.42], [0.7, 0.35], [0.88, 0.36], [1, 0.42]],
    ground: [[0, 0.1], [0.08, 0.015], [0.2, 0], [0.72, 0], [0.86, 0.04], [1, 0.17]],
    heel: [[0, 0], [1, 0]],
    toe: [0.86, 2.4],
    collar: [[0, 3], [1, 3]],
  });
  const band = (a: number, b: number): Parameters<typeof k.patch>[2] => (t, g, G) => Math.min(t * 3 - a - 0.16 * (g / G), b - t * 3 + 0.1 * Math.sin((g / G) * 3));
  k.patch('upper', 'suede', band(1.16, 2.22), { lift: 0.0, thick: 0.05, bevel: 0.05, back: -0.05 });
  k.patch('overlay', 'accent', band(1.42, 1.98), { lift: 0.045, thick: 0.04, bevel: 0.05 });
  k.patch('blade', 'tpu', (t, g, G, side) => k.mark(0, -1.72, 0.2, 'top')(t, g, G, side), { lift: 0.082, thick: 0.026, bevel: 0.014 });
  k.stitch(band(1.16, 2.22), 0.045, 0.053);
  k.stitch(band(1.42, 1.98), 0.04, 0.087);
  const { feather, ground } = k.L;
  const bed = (x: number, z: number) => feather(tOfX(x)) + 0.02 + 0.13 * smooth(-0.2, 0.05, k.print(x, z)) + 0.035 * Math.exp(-Math.pow((x - 0.15) / 0.3, 2)) * smooth(0.1, -0.3, z);
  const dots = (x: number, z: number) => 0.012 * smooth(0.3, 0.2, Math.hypot((((x * 9) % 1) + 1) % 1 - 0.5, (((z * 9) % 1) + 1) % 1 - 0.5)) * smooth(-0.1, -0.16, k.print(x, z));
  k.sole('midsole', 'foam', 0.0135, (x, y, z) => {
    const t = tOfX(x);
    const lo = ground(t);
    const roll = 0.045 * Math.sin(clamp((y - lo) / (bed(x, z) - lo)) * Math.PI * 2 + 0.6);
    const d = smax(k.print(x, z) - 0.085 - roll, y - bed(x, z) - dots(x, z), 0.05);
    return smax(d, lo + 0.05 - y, 0.03);
  }, (p, n) => (n[1] > 0.5 && k.print(p[0], p[2]) < -0.02 ? 1 : 0), 0.8);
  k.sole('outsole', 'rubber', 0.0125, (x, y, z) => {
    const t = tOfX(x);
    const lo = ground(t);
    const edge = k.print(x, z) - 0.095;
    const skin = smax(smax(edge, y - lo - 0.085, 0.02), lo + 0.04 - y, 0.012);
    const wave = Math.abs((((x * 5 + 0.25 * Math.sin(z * 9)) % 1) + 1) % 1 - 0.5);
    return Math.min(skin, Math.max(smax(smax(edge + 0.02, lo - y, 0.012), (wave - 0.3) * 0.12, 0.01), y - lo - 0.06));
  }, () => 0, 0.4);
  return k.parts;
}

export const builders = { shift, skid, stomp, slip, snap, scout, spike, siesta };
