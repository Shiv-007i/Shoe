import type { ColorwayId } from '../shoe/materials';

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
  box: 14.7,
  boxHold: 15.4,
  shut: 16.3,
  end: 17,
} as const;

export interface Look {
  mode: 0 | 1;
  world: string;
  type: string;
  /** Left out where the visitor's own colorway is worn. */
  way?: ColorwayId;
}
const PAPER = '#ece4d6';
const INK = '#141416';
export const worlds: Record<ColorwayId, { world: string; type: string }> = {
  '01': { world: '#ff6a1e', type: INK },
  '02': { world: '#b9ee1e', type: INK },
  '03': { world: '#6b3bf2', type: '#0f0c1c' },
};
const looks = {
  paper: { mode: 0, world: PAPER, type: INK },
  orange: { mode: 1, world: worlds['01'].world, type: INK, way: '01' },
  charcoal: { mode: 1, world: '#1d1e21', type: '#2c2d31', way: '01' },
  lime: { mode: 1, world: '#b9ee1e', type: '#a5d912', way: '01' },
  shelf: { mode: 1, world: PAPER, type: '#ded4c3' },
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
  { from: at.box, to: at.boxHold - 0.05, look: looks.orange },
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
  word: number;
  wx: number; wy: number; ww: number;
  guides: number;
}
type Key = { t: number } & Partial<Pose>;

const rest: Pose = {
  az: -0.42, el: 0.2, dist: 8.2, tx: 0, ty: 0.72, tz: 0, sx: 0, sy: 0, y: 0, roll: 0, pitch: 0, turn: 0,
  apart: 0, shadow: 1, print: 0, box: 0, lid: 0, word: 1, wx: 0, wy: 0.12, ww: 1.62, guides: 1,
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
  { t: at.colorsHold, az: -0.5, el: 0.16, dist: 7.2, ty: 0.72, sx: 0, sy: -0.05, y: 0, pitch: 0, shadow: 1, print: 0, word: 1, wx: 0, wy: 0.21, ww: 1.62 },
  { t: at.buy, az: -0.5, word: 1, sx: 0, wy: 0.21, ww: 1.62 },
  { t: at.buyHold, az: -0.4, el: 0.2, dist: 7.9, ty: 0.72, sx: -0.27, sy: 0.02, word: 0, wy: 0.21, ww: 1.62 },
  { t: at.box, az: -0.4, el: 0.2, dist: 7.9, ty: 0.72, sx: -0.27, sy: 0.02, box: 0, y: 0, turn: 0, word: 0 },
  { t: at.boxHold, az: -0.62, el: 0.4, dist: 13.4, ty: 1.15, sx: 0, sy: 0.02, box: 1, y: 1.75, shadow: 0, lid: 0 },
  { t: at.boxHold + 0.5, az: -0.55, el: 0.36, dist: 12.6, ty: 1.1, sx: 0, sy: 0.03, box: 1, y: 0.14, shadow: 0, lid: 0 },
  { t: at.shut, az: -0.5, el: 0.3, dist: 11, ty: 0.7, sx: 0.12, sy: 0.12, box: 1, y: 0.14, shadow: 0, lid: 1 },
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
const tall: Key[] = wide.map(tallFix).map((k) => (k.t === at.shut ? { ...k, sy: 0.17, dist: 30 } : k.t === at.apartHold || k.t === at.close ? { ...k, sy: 0.09, dist: 21 } : k));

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
export const wordAt = (t: number, way: ColorwayId) => (t < at.apart ? 'OFFSTEP' : t < at.buyHold ? { '01': 'IGNITE', '02': 'VOLT', '03': 'ULTRA' }[way] : 'OFFSTEP');
