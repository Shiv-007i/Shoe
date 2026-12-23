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
  line: 11.4,
  buy: 22.6,
  buyHold: 23.3,
  print: 24.4,
  printHold: 25.1,
  end: 25.7,
} as const;

/** After SHIFT-01's story, every other shoe gets a chapter: a cut, then time to show off. */
export const LINEUP: ModelId[] = ['skid', 'stomp', 'slip', 'snap', 'scout', 'spike', 'siesta'];
export const CHAPTER = (at.buy - at.line) / LINEUP.length;
export const CUT = 0.62;
export const chapterAt = (i: number) => at.line + i * CHAPTER;

export interface Look {
  /** Which shoe this side of the slash shows. 'mine' is the one the visitor is trying on. */
  model: ModelId | 'mine';
  /** 0 pencil, 1 real, 2 screen print. */
  mode: 0 | 1 | 2;
  /** Left out where the shoe brings its own world. */
  world?: string;
  type?: string;
  /** Left out where the shoe wears the visitor's choice of colour. */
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
export const PATTERN: Record<ModelId, number> = { shift: 1, skid: 2, stomp: 3, slip: 4, snap: 5, scout: 6, spike: 7, siesta: 8 };
export const worldOf = (model: ModelId, way: ColorwayId) => {
  const w = wayOf(model, way);
  return { world: w.world, type: w.type, pat: [PATTERN[model], 0.42] as [number, number], ink: w.inks[1] };
};
const looks = {
  paper: { model: 'shift', mode: 0, world: PAPER, type: INK },
  orange: { model: 'shift', mode: 1, world: '#ff6a1e', type: INK, way: '01' },
  charcoal: { model: 'shift', mode: 1, world: '#1d1e21', type: '#2c2d31', way: '01' },
  lime: { model: 'shift', mode: 1, world: '#b9ee1e', type: '#a5d912', way: '01' },
  shelf: { model: 'mine', mode: 1, world: PAPER, type: '#ded4c3' },
  print: { model: 'mine', mode: 2, world: SHOP, type: INK, pat: [3, 1], ink: '#ffb800' },
} satisfies Record<string, Look>;

/** Each slash: when it crosses, and what it leaves behind it. */
export const slashes: { from: number; to: number; stop?: number; until?: number; look: Look }[] = [
  { from: at.cut, to: at.real - 0.15, look: looks.orange },
  // This one stops halfway while the shoe is apart: half built, half drawn.
  { from: at.apart, to: at.close + 0.5, stop: at.apartHold, until: at.close - 0.05, look: looks.paper },
  { from: at.close + 0.55, to: at.mesh - 0.15, look: looks.charcoal },
  { from: at.sole, to: at.soleHold - 0.1, look: looks.lime },
  ...LINEUP.map((model, i) => ({ from: chapterAt(i), to: chapterAt(i) + CUT, look: { model, mode: 1 as const } })),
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
  word: number;
  wx: number; wy: number; ww: number;
  guides: number;
}
type Key = { t: number } & Partial<Pose>;

const rest: Pose = {
  az: -0.42, el: 0.2, dist: 8.2, tx: 0, ty: 0.72, tz: 0, sx: 0, sy: 0, y: 0, roll: 0, pitch: 0, turn: 0,
  apart: 0, shadow: 1, print: 0, word: 1, wx: 0, wy: 0.12, ww: 1.62, guides: 1,
};

const wide: Key[] = [
  { t: at.draw, az: -0.34, el: 0.16, dist: 6.9, sx: 0.15, sy: -0.08, pitch: 0.0, word: 1, wx: 0, wy: 0.2, ww: 1.78 },
  { t: at.cut, az: -0.34, guides: 1 },
  // OFFSTEP is gone before "Move different." lands on the same spot.
  { t: at.real - 0.8, word: 1 },
  { t: at.real - 0.4, word: 0 },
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
  { t: at.line - 0.12, az: -0.2, el: 0.66, dist: 9.6, ty: 0.55, sx: 0.14, sy: -0.05, y: 1.0, roll: 0, pitch: -0.12, shadow: 0.3, print: 1 },
  // The line-up. Shoes stand left and right in turn, and the camera drifts while they perform.
  ...LINEUP.flatMap((_, i): Key[] => {
    const side = i % 2 ? -1 : 1;
    return [
      { t: chapterAt(i) + CUT, az: -0.42 - side * 0.16, el: 0.15, dist: 8.3, tx: 0, ty: 0.78, tz: 0, sx: side * 0.2, sy: -0.02, y: 0, pitch: 0, shadow: 1, print: 0, word: 1, wx: 0, wy: 0.26, ww: 1.66, guides: 0 },
      { t: chapterAt(i) + CHAPTER, az: -0.42 + side * 0.1, el: 0.2, dist: 7.9, sx: side * 0.2 },
    ];
  }),
  { t: at.buyHold, az: -0.4, el: 0.2, dist: 8.3, ty: 0.72, sx: -0.25, sy: 0.07, word: 0, wy: 0.26, ww: 1.66 },
  { t: at.print, az: -0.4, el: 0.2, dist: 8.3, ty: 0.72, sx: -0.25, sy: 0.07, y: 0, pitch: 0, word: 0 },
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
export function slashAt(t: number): { near: Look; far: Look; k: number } {
  let near: Look = firstLook;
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

/** The giant word behind the shoe, one for each side of the slash. */
export const wordFor = (look: Look, t: number) => (t < at.apart ? 'OFFSTEP' : look.mode === 2 ? 'YOURS' : look.model === 'mine' ? '' : look.model.toUpperCase());

export interface Move {
  y: number;
  roll: number;
  pitch: number;
  turn: number;
  /** Squashed when positive, stretched when negative. */
  squash: number;
  shake: number;
}
const TAU = Math.PI * 2;
const hop = (h: number) => 4 * h * (1 - h);
const settle = (x: number, size: number) => (x > 0 ? size * Math.exp(-x * 9) * Math.cos(x * 30) : 0);
/** How each shoe shows off. One loop each, in seconds, always starting and ending at rest. */
const MOVES: Record<ModelId, (s: number) => Partial<Move>> = {
  // Runs on the spot.
  shift: (s) => ({ y: 0.16 * Math.abs(Math.sin((s * TAU) / 1.1)), pitch: -0.2 * Math.sin((s * TAU) / 1.1), squash: 0.03 * Math.cos((s * TAU) / 0.55) }),
  // Crouches, pops a small ollie, lands it.
  skid: (s) => {
    const u = s % 2.9;
    const h = Math.min(1, Math.max(0, (u - 0.45) / 0.85));
    return { y: 1.15 * hop(h), roll: -0.4 * Math.sin(h * Math.PI), pitch: -0.4 * Math.sin(h * Math.PI), squash: 0.1 * Math.sin(Math.min(1, u / 0.45) * Math.PI) + settle(u - 1.3, 0.13) };
  },
  // Goes up slowly. Comes down all at once.
  stomp: (s) => {
    const u = s % 2.1;
    const up = ease(u / 0.95);
    const down = Math.min(1, Math.max(0, (u - 1.12) / 0.13)) ** 2;
    return { y: 0.95 * (up - down), pitch: -0.26 * (up - down), squash: settle(u - 1.25, 0.15), shake: settle(u - 1.25, 1) };
  },
  // Floats.
  slip: (s) => ({ y: 0.34 + 0.16 * Math.sin((s * TAU) / 3.4), roll: 0.13 * Math.sin((s * TAU) / 4.3), pitch: 0.11 * Math.sin((s * TAU) / 3.4 + 0.9), turn: 0.16 * Math.sin((s * TAU) / 6) }),
  // Rears up, lunges, and snaps twice.
  snap: (s) => {
    const u = s % 2.3;
    const up = ease(u / 0.7) * (1 - Math.min(1, Math.max(0, (u - 0.85) / 0.14)) ** 2);
    const again = hop(Math.min(1, Math.max(0, (u - 1.15) / 0.3)));
    return { pitch: -0.5 * up - 0.26 * again, y: 0.34 * up + 0.12 * again, turn: 0.22 * up - 0.1 * again, squash: settle(u - 0.99, 0.14) + settle(u - 1.45, 0.09) };
  },
  // Climbs: toe up, one careful step after another.
  scout: (s) => {
    const u = (s % 1.5) / 1.5;
    return { y: 0.3 + 0.2 * hop(ease(u)), pitch: -0.3 - 0.14 * Math.sin(ease(u) * TAU), roll: 0.05 * Math.sin((s * TAU) / 3) };
  },
  // Rises on its teeth and turns to show both sides.
  spike: (s) => {
    const u = s % 3.4;
    const k = ease((u - 0.5) / 1.7);
    return { y: 0.4 * hop(k), turn: 0.9 * Math.sin(k * TAU), pitch: -0.16 * hop(k), squash: settle(u - 2.2, 0.05) };
  },
  // Breathes. Nods off.
  siesta: (s) => ({ pitch: 0.07 * Math.sin((s * TAU) / 5), roll: 0.16 * Math.sin((s * TAU) / 5 + 0.6), y: 0.09 + 0.05 * Math.sin((s * TAU) / 5), squash: 0.035 * Math.sin((s * TAU) / 2.5) }),
};
/** How big and how fast the moves are. 1 is full size; the shoes should be alive, not restless. */
const CALM = { size: 0.42, speed: 0.72 };
export function moveAt(model: ModelId, s: number): Move {
  const m: Move = { y: 0, roll: 0, pitch: 0, turn: 0, squash: 0, shake: 0, ...MOVES[model](s * CALM.speed) };
  for (const k of Object.keys(m) as (keyof Move)[]) m[k] *= CALM.size;
  return m;
}
/** How much of its move a shoe is allowed at this point in the story. */
export const energyAt = (t: number) => (t < at.apart ? ease((t - at.real + 0.4) / 0.5) * ease((at.apart - t) / 0.3) : ease((t - at.line - 0.2) / 0.3) * ease((at.buy + 0.4 - t) / 0.4));

const drop = (x: number) => Math.min(1, Math.max(0, x)) ** 2.4;
/** Packing one pair, in seconds. It runs on a clock at the checkout, not on scroll. */
export const PACK = { land: 1.3, fold: 1.75, lid: 2.5, shut: 2.9, tape: 3.25, sealed: 3.9, hop: 0.6, done: 4.1 };
/** Up to four boxes are packed side by side. The next four follow this many seconds later. */
export const LOAD = 4;
export const TURN = 4.4;
export const startOf = (i: number) => Math.floor(i / LOAD) * TURN + (i % LOAD) * 0.35;
/** shortcut: a bigger order shows this many boxes and counts the rest, because more would not fit in one pile. */
export const MOST = 20;
/** How long an order takes. Big ones are packed faster, so nobody waits more than 13 seconds. */
export function packPlan(n: number) {
  const total = n === 1 ? PACK.done : startOf(n - 1) + PACK.sealed + PACK.hop + 0.3;
  const rate = Math.max(1, total / 13);
  return { rate, done: total / rate };
}
/** One box, `s` seconds into being packed. */
export function boxAt(s: number) {
  const hit = (at: number, size: number) => (s > at ? size * Math.exp(-(s - at) * 9) * Math.cos((s - at) * 26) : 0);
  const fall = 1 - drop((s - 0.55) / (PACK.land - 0.55));
  return {
    box: Math.min(1, ease(s / 0.55) - hit(0.55, 0.03)),
    y: s < PACK.land ? 0.05 + 7 * fall : 0.05 + Math.abs(hit(PACK.land, 0.12)),
    pitch: s < PACK.land ? -0.5 * fall : 0,
    squash: hit(PACK.land, 0.09) + hit(PACK.shut, 0.06),
    fold: ease((s - PACK.fold) / 0.65), lid: drop((s - PACK.lid) / (PACK.shut - PACK.lid)), tape: ease((s - PACK.tape) / 0.6),
  };
}
/** The camera at the checkout: the boxes in a row, then the finished pile beside the receipt. */
export function packCam(s: number, n: number, portrait: boolean, pile: { z: number; high: number; wide: boolean; tall: boolean }, out: Pose): Pose {
  Object.assign(out, rest, { shadow: 0, word: 0, guides: 0 });
  if (n === 1) {
    const near = ease((s - 3.7) / 1);
    return Object.assign(out, {
      az: -0.72 + 0.26 * ease(s / 4.4), el: 0.44 - 0.14 * near, dist: (portrait ? 25 : 13.4) * (pile.tall ? 1.24 : 1), ty: (pile.tall ? 1.7 : 1.2) - 0.3 * near,
      sx: portrait ? 0 : 0.34 - 0.66 * near, sy: portrait ? 0.02 + 0.2 * near : 0.02,
    });
  }
  const { done } = packPlan(n);
  const k = ease((s - done + 0.5) / 1.3);
  const row = Math.min(n, LOAD);
  // The camera backs away as the pile behind the row grows.
  const grown = n > LOAD ? pile.high * Math.min(1, s / done) : 0;
  const to = (a: number, b: number) => a + (b - a) * k;
  const far = portrait ? Math.max(pile.wide ? 50 : 27, pile.high * 10) : Math.max(pile.wide ? 23 : 15, pile.high * 4.1);
  return Object.assign(out, {
    az: to(portrait ? -0.26 : 0.42 - 0.14 * ease(s / done), -0.46), el: to(portrait ? 0.62 : 0.36, 0.24), dist: to(portrait ? 60 + grown : Math.max(9.5 + row * 4.6, 15 + grown * 2.3), far),
    ty: to((portrait ? 1.6 : 1.7) + grown * 0.22, pile.high * 0.5), tz: to(portrait ? -3.5 : -1, pile.z), sx: portrait ? 0 : to(0, -0.33), sy: portrait ? to(0.06, 0.325) : to(0.07, 0.02),
  });
}
