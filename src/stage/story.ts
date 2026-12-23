import { ColorwayId, ModelId, wayOf } from '../models';

/** One table for the whole story. Times are in screens of scroll, so inserting a scene means editing one place. */
export const at = {
  draw: 0,
  cut: 0.45,
  real: 1.75,
  apart: 2.6,
  apartHold: 3.4,
  close: 4.7,
  mesh: 6.0,
  suede: 6.75,
  foam: 7.5,
  tpu: 8.25,
  sole: 8.85,
  soleHold: 9.7,
  stamp: 10.6,
  colors: 11.5,
  colorsHold: 12.2,
  buy: 13.2,
  buyHold: 13.9,
  print: 14.7,
  printHold: 15.5,
  end: 16.1,
} as const;

export interface Look {
  /** 0 pencil, 1 real, 2 screen print. */
  mode: 0 | 1 | 2;
  world: string;
  type: string;
  /** Left out where the visitor's own colorway is worn. */
  way?: ColorwayId;
  /** Moving wallpaper: which kind, how strong, in what ink. */
  pat?: [number, number];
  ink?: string;
}
const PAPER = '#ece4d6';
const INK = '#141416';
/** The floor of the flat shop. The last slash, the bubble and the shop all share it. */
export const SHOP = '#ffcf1f';
/** Each shoe moves the wallpaper its own way: bars, checker, burst, waves. */
export const PATTERN: Record<ModelId, number> = { shift: 1, skid: 2, stomp: 3, slip: 4 };
export const worldOf = (model: ModelId, way: ColorwayId): Look => {
  const w = wayOf(model, way);
  return { mode: 1, world: w.world, type: w.type, pat: [PATTERN[model], 0.3], ink: w.inks[1] };
};
const looks = {
  paper: { mode: 0, world: PAPER, type: INK },
  orange: { mode: 1, world: '#ff6a1e', type: INK, way: '01' },
  charcoal: { mode: 1, world: '#1d1e21', type: '#2c2d31', way: '01' },
  lime: { mode: 1, world: '#b9ee1e', type: '#a5d912', way: '01' },
  shelf: { mode: 1, world: PAPER, type: '#ded4c3' },
  print: { mode: 2, world: SHOP, type: INK, pat: [3, 1], ink: '#ffb800' },
} satisfies Record<string, Look>;

/** Each slash: when it crosses, and what it leaves behind it. `null` means the visitor's colorway. */
export const slashes: { from: number; to: number; stop?: number; until?: number; look: Look | null }[] = [
  { from: at.cut, to: at.real - 0.15, look: looks.orange },
  // This one stops halfway while the shoe is apart: half built, half drawn.
  { from: at.apart, to: at.close + 0.5, stop: at.apartHold, until: at.close - 0.05, look: looks.paper },
  { from: at.close + 0.55, to: at.mesh - 0.15, look: looks.charcoal },
  { from: at.sole, to: at.soleHold - 0.1, look: looks.lime },
  { from: at.colors, to: at.colorsHold - 0.05, look: null },
  { from: at.buy, to: at.buyHold - 0.05, look: looks.shelf },
  { from: at.print, to: at.printHold - 0.05, look: looks.print },
];
export const firstLook: Look = looks.paper;

export interface Pose {
  /** Camera: angle around, angle up, distance, and what it looks at. */
  az: number; el: number; dist: number; tx: number; ty: number; tz: number;
  /** Where the subject sits on screen, as a fraction of its height. */
  sx: number; sy: number;
  /** Shoe: height, roll about its length, pitch about its width, turn. */
  y: number; roll: number; pitch: number; turn: number;
  apart: number;
  shadow: number;
  print: number;
  box: number;
  lid: number;
  /** Packing: tissue folded over, tape laid down, and the box's squash when something lands in it. */
  fold: number;
  tape: number;
  squash: number;
  word: number;
  wx: number; wy: number; ww: number;
  guides: number;
}
type Key = { t: number } & Partial<Pose>;

const rest: Pose = {
  az: -0.42, el: 0.2, dist: 8.2, tx: 0, ty: 0.72, tz: 0, sx: 0, sy: 0, y: 0, roll: 0, pitch: 0, turn: 0,
  apart: 0, shadow: 1, print: 0, box: 0, lid: 0, fold: 0, tape: 0, squash: 0, word: 1, wx: 0, wy: 0.12, ww: 1.62, guides: 1,
};

const wide: Key[] = [
  { t: at.draw, az: -0.34, el: 0.16, dist: 6.9, sx: 0.15, sy: -0.08, pitch: 0.0, word: 1, wx: 0, wy: 0.2, ww: 1.78 },
  { t: at.cut, az: -0.34, guides: 1 },
  { t: at.real - 0.35, word: 1 },
  { t: at.real, az: -0.7, el: 0.24, dist: 6.5, sx: 0.27, sy: -0.02, y: 0.12, pitch: -0.13, word: 0, wy: 0.2, ww: 1.78, guides: 0 },
  { t: at.apart, az: -0.62, y: 0.12, pitch: -0.13, apart: 0, word: 0, sx: 0.27 },
  { t: at.apartHold, az: -0.32, el: 0.24, dist: 11.6, ty: 1.16, sx: 0.04, sy: -0.035, y: 0, pitch: 0, apart: 1, shadow: 0.7 },
  { t: at.close, az: -0.12, el: 0.18, dist: 11.6, ty: 1.16, sx: 0.04, sy: -0.035, apart: 1, shadow: 0.7 },
  { t: at.close + 0.6, az: -0.2, el: 0.25, dist: 7, apart: 0, ty: 0.75, shadow: 1, sy: 0, sx: 0 },
  // Up close: mesh, suede, foam, TPU.
  { t: at.mesh, az: -0.34, el: 0.52, dist: 2.5, tx: -0.42, ty: 0.78, tz: 0.42, sx: 0.2 },
  { t: at.mesh + 0.4, az: -0.28, el: 0.48, dist: 2.45, tx: -0.42, ty: 0.78, tz: 0.42, sx: 0.2 },
  { t: at.suede, az: 0.3, el: 0.22, dist: 2.5, tx: 0.42, ty: 1.0, tz: 0.36, sx: 0.2 },
  { t: at.suede + 0.4, az: 0.36, el: 0.2, dist: 2.45, tx: 0.42, ty: 1.0, tz: 0.36, sx: 0.2 },
  { t: at.foam, az: 0.62, el: 0.02, dist: 3.2, tx: 0.9, ty: 0.36, tz: 0.35, sx: 0.2 },
  { t: at.foam + 0.4, az: 0.7, el: 0.02, dist: 3.1, tx: 0.9, ty: 0.36, tz: 0.35, sx: 0.2 },
  { t: at.tpu, az: -0.5, el: 0.12, dist: 2.3, tx: 0.64, ty: 0.84, tz: 0.44, sx: 0.2 },
  { t: at.tpu + 0.4, az: -0.42, el: 0.12, dist: 2.25, tx: 0.64, ty: 0.84, tz: 0.44, sx: 0.2 },
  // The sole, then its mark on the ground.
  { t: at.sole, y: 0, roll: 0, pitch: 0, shadow: 1, print: 0 },
  { t: at.soleHold, az: 0, el: 0.12, dist: 7.6, tx: 0, ty: 0.75, tz: 0, sx: 0.16, sy: 0, y: 0.35, roll: -1.42, pitch: 0.34, shadow: 0, print: 0 },
  { t: at.stamp - 0.25, az: 0.06, el: 0.14, dist: 7.6, tx: 0, ty: 0.75, tz: 0, sx: 0.16, y: 0.35, roll: -1.5, pitch: 0.4, shadow: 0, print: 0 },
  { t: at.stamp + 0.3, az: -0.1, el: 0.62, dist: 8.8, tx: 0, ty: 0.3, sx: 0.14, sy: 0, y: 0, roll: 0, pitch: 0, shadow: 1, print: 1 },
  { t: at.colors - 0.15, az: -0.2, el: 0.66, dist: 9.6, ty: 0.55, sx: 0.14, sy: -0.05, y: 1.0, roll: 0, pitch: -0.12, shadow: 0.3, print: 1 },
  { t: at.colorsHold, az: -0.5, el: 0.16, dist: 7.7, ty: 0.72, sx: 0, sy: 0.015, y: 0, pitch: 0, shadow: 1, print: 0, word: 1, wx: 0, wy: 0.24, ww: 1.62 },
  { t: at.buy, az: -0.5, word: 1, sx: 0, wy: 0.24, ww: 1.62 },
  { t: at.buyHold, az: -0.4, el: 0.2, dist: 7.9, ty: 0.72, sx: -0.27, sy: 0.02, word: 0, wy: 0.21, ww: 1.62 },
  { t: at.print, az: -0.4, el: 0.2, dist: 7.9, ty: 0.72, sx: -0.27, sy: 0.02, y: 0, pitch: 0, word: 0 },
  { t: at.print + 0.4, word: 0, wy: 0.21, ww: 1.62 },
  { t: at.printHold, az: -0.3, el: 0.1, dist: 7.4, ty: 0.75, sx: 0.2, sy: -0.04, y: 0.15, pitch: -0.2, shadow: 0, word: 1, wx: 0, wy: 0.24, ww: 1.3 },
];

/** On a phone the shoe owns the top of the screen and words get the bottom. */
const tallFix = (k: Key): Key => {
  const n = { ...k };
  const close = (k.dist ?? 9) < 4;
  if (k.dist) n.dist = k.dist * (close ? 1.5 : 2.5);
  if (k.sx !== undefined) n.sx = 0;
  if (k.sy !== undefined || k.sx !== undefined) n.sy = close ? 0.17 : 0.13;
  if (k.ww) n.ww = 0.44;
  if (k.wy) n.wy = 0.29;
  return n;
};
const tall: Key[] = wide.map(tallFix).map((k) => (k.t === at.apartHold || k.t === at.close ? { ...k, sy: 0.09, dist: 21 } : k));

const names = Object.keys(rest) as (keyof Pose)[];
const tracks = (keys: Key[]) =>
  names.map((n) => {
    const own = keys.filter((k) => k[n] !== undefined).map((k) => [k.t, k[n]!] as const);
    return own.length && own[0][0] > 0 ? [[0, rest[n]] as const, ...own] : own.length ? own : [[0, rest[n]] as const];
  });
const compiled = { wide: tracks(wide), tall: tracks(tall) };

export const ease = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

export function poseAt(t: number, portrait: boolean, out: Pose = { ...rest }): Pose {
  (portrait ? compiled.tall : compiled.wide).forEach((track, i) => {
    let k = 0;
    while (k < track.length - 1 && track[k + 1][0] <= t) k++;
    const a = track[k];
    const b = track[Math.min(k + 1, track.length - 1)];
    out[names[i]] = a === b ? a[1] : a[1] + (b[1] - a[1]) * ease((t - a[0]) / (b[0] - a[0]));
  });
  return out;
}

/** Which slash is on screen, and how far across it is (0 = still off to the right, 1 = gone past the left). */
export function slashAt(t: number): { near: Look | null; far: Look | null; k: number } {
  let near: Look | null = firstLook;
  for (const s of slashes) {
    if (t <= s.from) return { near, far: s.look, k: 0 };
    if (t < s.to) {
      if (s.stop === undefined) return { near, far: s.look, k: ease((t - s.from) / (s.to - s.from)) };
      const k = t < s.stop ? 0.5 * ease((t - s.from) / (s.stop - s.from)) : t < s.until! ? 0.5 : 0.5 + 0.5 * ease((t - s.until!) / (s.to - s.until!));
      return { near, far: s.look, k };
    }
    near = s.look;
  }
  return { near, far: near, k: 0 };
}

/** The giant word behind the shoe. */
export const wordAt = (t: number, model: ModelId, way: ColorwayId) => (t < at.apart ? 'OFFSTEP' : t < at.buyHold ? wayOf(model, way).name.toUpperCase() : 'FLAT');

const drop = (x: number) => Math.min(1, Math.max(0, x)) ** 2.4;
/** The packing scene, in seconds. It runs on a clock at the checkout, not on scroll. */
export const PACK = { land: 1.3, fold: 1.75, lid: 2.5, shut: 2.9, tape: 3.25, done: 4.1 };
export function packAt(s: number, portrait: boolean, tallShoe: boolean, out: Pose): Pose {
  const near = ease((s - 3.7) / 1);
  const size = tallShoe ? 1.24 : 1;
  const hit = (at: number, size: number) => (s > at ? size * Math.exp(-(s - at) * 9) * Math.cos((s - at) * 26) : 0);
  Object.assign(out, rest, {
    az: -0.72 + 0.26 * ease(s / 4.4), el: 0.44 - 0.14 * near, dist: (portrait ? 25 : 13.4) * size, ty: (tallShoe ? 1.7 : 1.2) - 0.3 * near, sx: portrait ? 0 : 0.34 - 0.66 * near, sy: portrait ? 0.02 + 0.2 * near : 0.02,
    box: Math.min(1, 1 - (1 - ease(s / 0.55)) - hit(0.55, 0.03)),
    y: s < PACK.land ? 0.05 + 7 * (1 - drop((s - 0.55) / (PACK.land - 0.55))) : 0.05 + Math.abs(hit(PACK.land, 0.12)),
    pitch: s < PACK.land ? -0.5 * (1 - drop((s - 0.55) / (PACK.land - 0.55))) : 0,
    squash: hit(PACK.land, 0.09) + hit(PACK.shut, 0.06),
    fold: ease((s - PACK.fold) / 0.65), lid: drop((s - PACK.lid) / (PACK.shut - PACK.lid)), tape: ease((s - PACK.tape) / 0.6),
    shadow: 0, word: 0, guides: 0,
  });
  return out;
}
