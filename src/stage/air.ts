import { Color, DoubleSide, FrontSide, Group, Mesh, MeshPhysicalMaterial, PerspectiveCamera } from 'three';
import { ColorwayId, ModelId, wayOf } from '../models';
import type { CutUniforms } from '../shoe/materials';
import { inkMaterial } from './ink';
import { LINEUP, Pose, at, chapterAt, ease, moveAt } from './story';
import { Role, Thing, WORLDS, World } from './things';

/** Where something floats: across and up the screen (-1 to 1), how deep (1 is the shoe), how tall on screen, and which thing. */
type Spot = { x: number; y: number; deep: number; size: number; kind: 'big' | 'mid' | 'tiny'; n: number };
const big = [[-1.0, 0.36, 0.72, 0.4], [1.0, -0.74, 0.62, 0.56], [0.3, 1.04, 0.8, 0.34], [-0.2, -1.02, 0.7, 0.42], [1.0, 0.36, 1.45, 0.3], [-0.5, 1.06, 1.3, 0.3]];
const mid = [[-0.36, 0.14, 1.5, 0.15], [0.86, -0.12, 1.35, 0.16], [-0.12, -0.5, 1.3, 0.13], [0.66, 0.94, 1.6, 0.15], [-0.62, 0.2, 1.7, 0.11], [0.44, -0.88, 0.85, 0.15], [0.02, 0.1, 1.9, 0.12], [-0.24, 0.9, 1.5, 0.12], [0.72, 0.36, 1.8, 0.11], [0.12, -0.84, 1.2, 0.09]];
const chance = (n: number) => {
  const s = Math.sin(n * 91.7 + 3.1) * 43758.5453;
  return s - Math.floor(s);
};
const SPOTS: Spot[] = [
  ...big.map(([x, y, deep, size], n) => ({ x, y, deep, size, kind: 'big' as const, n })),
  ...mid.map(([x, y, deep, size], n) => ({ x, y, deep, size, kind: 'mid' as const, n })),
  ...Array.from({ length: 28 }, (_, n) => ({ x: chance(n) * 2.1 - 1.05, y: chance(n + 50) * 2.4 - 1.2, deep: 0.8 + chance(n + 90) * 1.3, size: 0.022 + 0.034 * chance(n + 130) ** 2, kind: 'tiny' as const, n })),
];

/** Where the words are in each kind of scene. Big and middle things keep clear of them. */
type Zone = [number, number, number, number];
const TEXT: Zone[] = [[-1.2, 0.0, -0.42, 0.5], [-1.2, -0.52, -1.2, -0.3]];
const CARD: Zone[] = [[-1.2, -0.3, -1.2, 0.02]];
const PANEL: Zone[] = [[-1.2, -0.26, -1.2, 1.2], [-1.2, 1.2, -1.2, -0.52]];
/** The menu's logo, whichever way round the scene is. */
const LOGO: Zone = [-1.4, -0.64, 0.74, 1.6];
/** 0 inside a zone, growing to 1 just outside it, so nothing pops in or out. */
const clear = ([x0, x1, y0, y1]: Zone, x: number, y: number) => ease(Math.max(x0 - x, x - x1, y0 - y, y - y1) / 0.09);

/** How full the air is at each point of the story. It clears for the drawing of the parts, the close-ups, and the flat print at the end. */
export const airAt = (t: number) => (t < at.sole ? 1 - ease((t - at.apart + 0.15) / 0.45) : ease((t - at.sole - 0.3) / 0.5) * (1 - ease((t - at.print + 0.35) / 0.35)));

/** The colours a world is painted with, taken from the colour the shoe is wearing. */
const colours = (model: ModelId, way: ColorwayId): Record<Role, string> => {
  const w = wayOf(model, way);
  return { a: w.inks[0], b: w.inks[1], c: w.chip[0], d: w.chip[1], w: '#fbf4e6', k: '#17171a', g: '#ffffff' };
};

interface Sky {
  real: Group;
  ink: Group;
  paint: (way: ColorwayId) => void;
}

/** Everything that floats around the shoes. Each shoe has its own things, and they feel it when it moves. */
export class Air {
  real = new Group();
  ink = new Group();
  private skies = new Map<ModelId, Sky>();
  private spots: Spot[];

  constructor(lite: boolean, private cut: CutUniforms) {
    this.spots = lite ? SPOTS.filter((s) => (s.kind === 'big' ? s.n < 5 : s.kind === 'mid' ? s.n % 2 === 0 : s.n % 2)) : SPOTS;
  }

  /** Makes a shoe's things ahead of time, so nothing waits for them while scrolling. */
  prepare(model: ModelId) {
    const sky = this.skies.get(model) ?? this.build(model);
    sky.real.visible = sky.ink.visible = false;
  }

  private build(model: ModelId): Sky {
    const world: World = WORLDS[model]();
    const paints = new Map<Role, { real: MeshPhysicalMaterial; ink: ReturnType<typeof inkMaterial>; near: { value: Color } }>();
    const paint = (role: Role) => {
      let p = paints.get(role);
      if (!p) {
        const glass = role === 'g';
        const real = new MeshPhysicalMaterial({ roughness: glass ? 0.05 : 0.36, clearcoat: glass ? 1 : 0.55, clearcoatRoughness: 0.2, side: glass ? FrontSide : DoubleSide, transparent: glass, opacity: glass ? 0.34 : 1, depthWrite: !glass });
        const near = { value: real.color };
        const none = { value: new Color() };
        const ink = inkMaterial(22 + paints.size, { a: 0.3, b: 0.55, c: 0.5, d: 0.62, w: 0.04, k: 0.9, g: 0 }[role], { uColA: near, uColB: near, uToneA: none, uToneB: none, uToned: { value: 0 }, ...this.cut });
        ink.side = DoubleSide;
        paints.set(role, (p = { real, ink, near }));
      }
      return p;
    };
    const sky: Sky = {
      real: new Group(),
      ink: new Group(),
      paint: (way) => {
        const c = colours(model, way);
        for (const [role, p] of paints) p.near.value.set(c[role]);
      },
    };
    for (const s of this.spots) {
      const list: Thing[] = world[s.kind];
      const g = new Group();
      const i = new Group();
      for (const [role, geometry] of list[s.n % list.length]) {
        g.add(new Mesh(geometry, paint(role).real));
        i.add(new Mesh(geometry, paint(role).ink));
      }
      sky.real.add(g);
      sky.ink.add(i);
    }
    sky.real.userData.drift = world.drift;
    this.real.add(sky.real);
    this.ink.add(sky.ink);
    this.skies.set(model, sky);
    return sky;
  }

  /** Fills the air around one shoe. Everything is placed on screen, so it frames the shoe whatever the camera does. */
  update(cam: PerspectiveCamera, p: Pose, shape: number, o: { model: ModelId; way: ColorwayId; mine: boolean; t: number; clock: number; energy: number; amount: number; far: number }) {
    const sky = this.skies.get(o.model) ?? (o.amount > 0 ? this.build(o.model) : null);
    for (const [id, s] of this.skies) s.real.visible = s.ink.visible = id === o.model && o.amount > 0.001;
    if (!sky || o.amount <= 0.001) return;
    sky.paint(o.way);
    for (const root of [this.real, this.ink]) {
      root.position.copy(cam.position);
      root.quaternion.copy(cam.quaternion);
    }
    const portrait = cam.aspect < 0.8;
    const cast = LINEUP.indexOf(o.model);
    const inCast = !o.mine && cast >= 0;
    // Shoes stand on the left and right in turn, and so does everything around them.
    const side = inCast ? (cast % 2 ? -1 : 1) : o.mine ? -1 : 1;
    const zones = inCast ? CARD : o.mine ? PANEL : TEXT;
    const middle = inCast ? chapterAt(cast) + 1.1 : o.mine ? at.buyHold + 0.4 : o.t > at.sole ? at.stamp : 1.5;
    const past = o.t - middle;
    const m = moveAt(o.model, o.clock);
    const feel = o.energy;
    const half = Math.tan((cam.fov * Math.PI) / 360);
    const drift = sky.real.userData.drift as number;
    this.spots.forEach((s, i) => {
      const r = chance(i + 200);
      const near = 1 / s.deep;
      let x = s.x * side;
      let y = s.y;
      // Scrolling carries everything past, the closest things fastest.
      y += past * (s.kind === 'tiny' ? 0.25 : 0.16) * near;
      if (s.kind === 'tiny') y = ((((y + o.clock * drift * (0.6 + r) + 1.2) % 2.4) + 2.4) % 2.4) - 1.2;
      else y += 0.03 * Math.sin(o.clock * (0.7 + r * 0.6) + r * 9);
      x += 0.014 * Math.sin(o.clock * (0.5 + r * 0.5) + r * 20);
      // A landing makes them jump, a snap or a squash pushes them away, a spin drags them round.
      y += feel * (Math.abs(m.shake) * 0.07 * near + (m.y - 0.2) * 0.03 * (s.deep - 1));
      const push = 1 + feel * m.squash * 0.35 + (1 - o.amount) * 0.7;
      const swing = feel * Math.sin(m.turn * 0.5) * 0.1;
      [x, y] = [(x * Math.cos(swing) - y * Math.sin(swing)) * push, (x * Math.sin(swing) + y * Math.cos(swing)) * push];
      // Tiny ones may pass behind a card, but not behind words that lie straight on the picture.
      const [ax, ay] = s.kind === 'tiny' ? [x * side, y] : [s.x, s.y];
      const words = s.kind !== 'tiny' || zones !== CARD;
      let room = 1;
      if (!portrait) {
        room = clear(LOGO, x, y);
        if (words) for (const z of zones) room = Math.min(room, clear(z, ax, ay));
      } else {
        // A phone is narrow: the shoe and its things share the top, and the words have the rest to themselves.
        y = y * 0.62 + 0.4;
        if (s.kind === 'big') x *= 1.16;
        if (!inCast) room = s.kind === 'big' && s.n === 3 ? 0 : clear([-1.4, 1.4, -2, -0.2], x, y);
      }
      const deep = s.deep * o.far;
      const tall = 2 * half * deep;
      const size = s.size * tall * o.amount * room * (portrait ? 0.43 : 1);
      for (const root of [sky.real, sky.ink]) {
        const g = root.children[i];
        g.visible = size > 0.0005;
        if (!g.visible) continue;
        g.position.set((x * cam.aspect * 0.5 - p.sx * shape) * tall, (y * 0.5 - p.sy) * tall, -deep);
        g.scale.setScalar(size);
        const spin = o.clock * (0.12 + r * 0.25) * (i % 2 ? 1 : -1) + past * 0.9 * (r - 0.5) * 2;
        // Big things show their face. Small ones tumble freely.
        if (s.kind === 'tiny') g.rotation.set(r * 9 + spin * 2, r * 5 + spin * 3, r * 7);
        else g.rotation.set(0.2 * Math.sin(r * 30 + spin) + s.y * 0.42, -s.x * side * 0.4 + 0.3 * Math.sin(r * 12 + spin), (r - 0.5) * 1.1 + 0.18 * Math.sin(spin * 1.4) + feel * m.roll * 0.12);
      }
    });
  }
}
