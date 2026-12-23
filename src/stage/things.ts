import {
  BoxGeometry, BufferGeometry, CapsuleGeometry, ConeGeometry, CylinderGeometry, Euler, ExtrudeGeometry, IcosahedronGeometry, LatheGeometry, Matrix4, Path, Quaternion, Shape, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ModelId } from '../models';

/**
 * Which of the world's colours a piece wears, so everything stays in one family:
 * a and b are the poster inks, c and d the shoe's own two colours, w paper, k black, g glass.
 */
export type Role = 'a' | 'b' | 'c' | 'd' | 'w' | 'k' | 'g';
/** One thing that floats in a shoe's world, about one unit across. A geometry for each colour in it. */
export type Thing = Map<Role, BufferGeometry>;
/** Big ones crop at the edges of the screen, mid ones surround the shoe, tiny ones are everywhere. */
export interface World {
  big: Thing[];
  mid: Thing[];
  tiny: Thing[];
  /** Which way the small ones drift: up like bubbles, or down like confetti. */
  drift: number;
}

type V3 = [number, number, number];
type Piece = [Role, BufferGeometry];
const put = (g: BufferGeometry, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0], size: number | V3 = 1) => {
  const s = typeof size === 'number' ? new Vector3(size, size, size) : new Vector3(...size);
  return g.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), s));
};
const thing = (...pieces: Piece[]): Thing => {
  const by = new Map<Role, BufferGeometry[]>();
  for (const [role, g] of pieces) by.set(role, [...(by.get(role) ?? []), g.index ? g.toNonIndexed() : g]);
  return new Map([...by].map(([role, list]) => [role, mergeGeometries(list)!]));
};
const TAU = Math.PI * 2;
const round = <T>(n: number, f: (angle: number, i: number) => T) => Array.from({ length: n }, (_, i) => f((i / n) * TAU, i));
const ball = (r: number, detail = 28) => new SphereGeometry(r, detail, Math.round(detail * 0.7));
const pill = (r: number, l: number) => new CapsuleGeometry(r, l, 6, 14);
/** Spins a profile around the y axis. */
const turned = (pts: [number, number][], seg = 40) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), seg);
/** Cuts a shape out of a thick, soft-edged sheet. */
const sheet = (pts: [number, number][], deep: number, bevel = 0.03, holes: Path[] = []) => {
  const s = new Shape(pts.map(([x, y]) => new Vector2(x, y)));
  s.holes.push(...holes);
  return new ExtrudeGeometry(s, { depth: deep, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 20 }).translate(0, 0, -deep / 2);
};
const star = (n: number, r: number, R: number) => round(n * 2, (a, i): [number, number] => [Math.sin(a) * (i % 2 ? r : R), Math.cos(a) * (i % 2 ? r : R)]);
const rock = (seed: number, detail = 1) => {
  const g = new IcosahedronGeometry(0.5, detail).toNonIndexed();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 0.78 + 0.3 * Math.abs(Math.sin(p.getX(i) * 9 + seed) * Math.cos(p.getY(i) * 7 + seed * 2) + Math.sin(p.getZ(i) * 8 + seed * 3) * 0.5);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.86, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
};

const clock = () =>
  thing(
    ['a', put(turned([[0, -0.17], [0.36, -0.17], [0.42, -0.1], [0.43, 0.1], [0.38, 0.17], [0.34, 0.17]]), [0, 0, 0], [Math.PI / 2, 0, 0])],
    ['w', put(new CylinderGeometry(0.35, 0.35, 0.02, 40), [0, 0, 0.13], [Math.PI / 2, 0, 0])],
    ...round(12, (r, i): Piece => ['k', put(new BoxGeometry(i % 3 ? 0.016 : 0.03, i % 3 ? 0.04 : 0.07, 0.02), [Math.sin(r) * 0.29, Math.cos(r) * 0.29, 0.145], [0, 0, -r])]),
    ['k', put(pill(0.018, 0.17), [0.075, 0.055, 0.16], [0, 0, -0.95])],
    ['k', put(pill(0.014, 0.23), [-0.035, 0.12, 0.17], [0, 0, 0.28])],
    ['d', put(ball(0.035, 12), [0, 0, 0.17])],
    ...[1, -1].flatMap((s): Piece[] => [
      ['d', put(new SphereGeometry(0.17, 24, 12, 0, TAU, 0, Math.PI / 2), [s * 0.27, 0.4, 0], [0, 0, -s * 0.6], [1, 0.8, 1])],
      ['k', put(pill(0.03, 0.12), [s * 0.27, -0.42, 0], [0, 0, s * 0.55])],
    ]),
    ['k', put(pill(0.02, 0.14), [0, 0.48, 0])],
    ['k', put(pill(0.045, 0.05), [0, 0.57, 0], [0, 0, Math.PI / 2])],
  );
const flash = () => thing(['a', sheet([[-0.12, 0.5], [0.24, 0.5], [0.06, 0.12], [0.3, 0.12], [-0.16, -0.52], [-0.02, -0.06], [-0.26, -0.06]], 0.1)]);

const wheel = () =>
  thing(
    ['w', put(turned([[0.2, -0.17], [0.38, -0.19], [0.47, -0.13], [0.5, 0], [0.47, 0.13], [0.38, 0.19], [0.2, 0.17]], 48), [0, 0, 0], [Math.PI / 2, 0, 0])],
    ['a', put(new TorusGeometry(0.31, 0.03, 10, 48), [0, 0, 0.17])],
    ['a', put(turned([[0.13, -0.15], [0.21, -0.15], [0.21, 0.15], [0.13, 0.15]]), [0, 0, 0], [Math.PI / 2, 0, 0])],
    ['k', put(turned([[0.05, -0.12], [0.13, -0.12], [0.13, 0.12], [0.05, 0.12]]), [0, 0, 0], [Math.PI / 2, 0, 0])],
    ...round(7, (r): Piece => ['w', put(ball(0.026, 10), [Math.sin(r) * 0.092, Math.cos(r) * 0.092, 0.12])]),
  );
const cone = () =>
  thing(
    ['a', put(new BoxGeometry(0.72, 0.07, 0.72), [0, -0.46, 0])],
    ['a', turned([[0.29, -0.43], [0.225, -0.16]])],
    ['w', turned([[0.226, -0.16], [0.17, 0.08]])],
    ['a', turned([[0.171, 0.08], [0.09, 0.42], [0.075, 0.46], [0, 0.47]])],
  );
const plaster = () => {
  const strip: [number, number][] = [...round(24, (r) => r)].map((r) => [Math.sin(r) * 0.15 + (Math.sin(r) > 0 ? 0.35 : -0.35), Math.cos(r) * 0.15]);
  return thing(
    ['a', sheet(strip, 0.02, 0.012)],
    ['w', put(new BoxGeometry(0.3, 0.24, 0.05), [0, 0, 0.012])],
    ...[1, -1].flatMap((s) => [0.24, 0.32, 0.4].flatMap((x) => [0.05, -0.05].map((y): Piece => ['k', put(ball(0.012, 8), [s * x, y, 0.024])]))),
  );
};
const nut = () => {
  const hole = new Path();
  hole.absarc(0, 0, 0.24, 0, TAU, true);
  return thing(['w', sheet(round(6, (r): [number, number] => [Math.sin(r) * 0.46, Math.cos(r) * 0.46]), 0.24, 0.03, [hole])]);
};

const horn = () =>
  thing(
    ['a', put(turned([[0.1, -0.4], [0.13, -0.15], [0.2, 0.12], [0.36, 0.38], [0.33, 0.38], [0.17, 0.12], [0.02, -0.1]]), [0, 0, 0], [0, 0, -1.2])],
    ['w', put(new TorusGeometry(0.355, 0.035, 12, 40), [0.355, 0.137, 0], [0, Math.PI / 2, 0.37])],
    ['k', put(turned([[0, -0.52], [0.1, -0.52], [0.13, -0.47], [0.13, -0.38], [0, -0.38]]), [0, 0, 0], [0, 0, -1.2])],
    ['k', put(pill(0.05, 0.2), [-0.12, -0.24, 0], [0, 0, 0.25])],
    ['d', put(new BoxGeometry(0.07, 0.09, 0.06), [-0.06, -0.17, 0], [0, 0, 0.25])],
  );

const duck = () =>
  thing(
    ['a', put(ball(0.4), [0.02, -0.16, 0], [0, 0, 0.1], [1, 0.72, 0.82])],
    ['a', put(new ConeGeometry(0.17, 0.32, 20), [0.38, 0.04, 0], [0, 0, -0.75])],
    ['a', put(ball(0.25), [-0.2, 0.23, 0])],
    ...[1, -1].flatMap((s): Piece[] => [
      ['a', put(ball(0.2), [0.1, -0.12, s * 0.27], [0, 0, 0.3], [1, 0.62, 0.4])],
      ['w', put(ball(0.055, 14), [-0.36, 0.31, s * 0.13])],
      ['k', put(ball(0.034, 12), [-0.4, 0.315, s * 0.145])],
    ]),
    ['d', put(ball(0.13), [-0.45, 0.19, 0], [0, 0, 0.12], [1, 0.32, 1])],
  );
const ring = () =>
  thing(
    ['w', new TorusGeometry(0.36, 0.13, 20, 56)],
    ...round(4, (r): Piece => ['d', put(new TorusGeometry(0.36, 0.134, 20, 14, 0.62), [0, 0, 0], [0, 0, r])]),
  );
const drop = () => thing(['a', turned([[0, -0.4], [0.16, -0.36], [0.26, -0.22], [0.27, -0.06], [0.18, 0.16], [0.07, 0.36], [0, 0.48]])]);
const bubble = () => thing(['g', ball(0.5, 20)]);

const fish = () =>
  thing(
    ['w', put(pill(0.022, 0.72), [0.06, 0, 0], [0, 0, Math.PI / 2])],
    ...[0, 1, 2, 3, 4].map((i): Piece => ['w', put(pill(0.02, 0.36 - i * 0.055), [-0.12 + i * 0.11, 0, 0], [0, 0, -0.22])]),
    ['w', sheet([[-0.2, 0.19], [-0.52, 0.02], [-0.44, -0.03], [-0.5, -0.08], [-0.2, -0.17], [-0.15, 0]], 0.07, 0.03)],
    ['k', put(ball(0.035, 12), [-0.31, 0.055, 0.06])],
    ['w', sheet([[0.36, 0], [0.54, 0.19], [0.49, 0], [0.54, -0.19]], 0.04, 0.02)],
  );
const eye = () =>
  thing(['w', ball(0.45)], ['a', put(ball(0.24), [0, 0, 0.27], [0, 0, 0], [1, 1, 0.82])], ['b', put(ball(0.235), [0, 0, 0.285], [0, 0, 0], [1, 1, 0.8])], ['k', put(ball(0.12), [0, 0, 0.42], [0, 0, 0], [1, 1, 0.55])]);
const tooth = () => thing(['w', put(turned([[0, -0.45], [0.05, -0.36], [0.13, -0.1], [0.19, 0.18], [0.19, 0.32], [0.1, 0.4], [0, 0.4]], 24), [0, 0, 0], [0, 0, 0.2])]);
const bone = () => thing(['w', pill(0.075, 0.55)], ...[1, -1].flatMap((y) => [1, -1].map((x): Piece => ['w', put(ball(0.115, 18), [x * 0.085, y * 0.33, 0])])));

const pine = () =>
  thing(
    ['c', put(new CylinderGeometry(0.055, 0.07, 0.24, 8), [0, -0.42, 0])],
    ...[0, 1, 2].flatMap((i): Piece[] => [
      ['b', put(new ConeGeometry(0.36 - i * 0.075, 0.42 - i * 0.04, 8).toNonIndexed(), [0, -0.16 + i * 0.22, 0], [0, i * 0.4, 0])],
      ['w', put(new ConeGeometry((0.36 - i * 0.075) * 0.42, (0.42 - i * 0.04) * 0.42, 8).toNonIndexed(), [0, -0.025 + i * 0.22, 0], [0, i * 0.4, 0], 1.02)],
    ]),
  );
const tent = () =>
  thing(
    ['a', sheet([[-0.46, -0.3], [0, 0.36], [0.46, -0.3]], 0.72, 0.02)],
    ['k', put(sheet([[-0.17, -0.29], [0, 0.12], [0.17, -0.29]], 0.02, 0.005), [0, 0, 0.385])],
    ['d', put(pill(0.018, 0.78), [0, 0.37, 0], [Math.PI / 2, 0, 0])],
    ['w', put(new BoxGeometry(1.02, 0.03, 0.8), [0, -0.33, 0])],
  );
const leaf = () => thing(['a', sheet([[0, -0.4], [0.17, -0.2], [0.23, 0.02], [0.14, 0.26], [0, 0.44], [-0.14, 0.26], [-0.23, 0.02], [-0.17, -0.2]], 0.02, 0.02)], ['d', put(pill(0.014, 0.85), [0, -0.04, 0.02])]);

const cup = () =>
  thing(
    ['a', turned([[0, -0.2], [0.06, -0.2], [0.2, -0.1], [0.29, 0.1], [0.32, 0.4], [0.35, 0.42], [0.32, 0.44], [0.28, 0.4], [0.25, 0.1], [0, -0.06]])],
    ['a', turned([[0.04, -0.2], [0.035, -0.32], [0.16, -0.37], [0.16, -0.4], [0, -0.4]])],
    ['k', put(new CylinderGeometry(0.2, 0.22, 0.13, 32), [0, -0.46, 0])],
    ...[1, -1].map((s): Piece => ['a', put(new TorusGeometry(0.14, 0.03, 10, 28, Math.PI * 1.25), [s * 0.31, 0.18, 0], [0, s > 0 ? 0 : Math.PI, -1.9])]),
    ['w', put(sheet(star(5, 0.045, 0.105), 0.03, 0.008), [0, 0.18, 0.305])],
  );
const medal = () =>
  thing(
    ['a', put(turned([[0, -0.05], [0.25, -0.05], [0.3, -0.03], [0.31, 0], [0.3, 0.05], [0.26, 0.05], [0.25, 0.03], [0, 0.03]]), [0, -0.18, 0], [Math.PI / 2, 0, 0])],
    ['w', put(sheet(star(5, 0.07, 0.17), 0.03, 0.01), [0, -0.18, 0.05])],
    ...[1, -1].map((s): Piece => [s > 0 ? 'c' : 'd', put(new BoxGeometry(0.15, 0.52, 0.025), [s * 0.12, 0.28, -0.02 * s], [0, 0, -s * 0.4])]),
  );
const pip = () => thing(['a', sheet(star(5, 0.2, 0.48), 0.14, 0.04)]);
const scrap = (role: Role) => thing([role, put(new CylinderGeometry(0.4, 0.4, 0.5, 12, 1, true, 0, 1.6), [0, 0, -0.3])]);

const beach = () => thing(...round(6, (r, i): Piece => [(['w', 'a', 'w', 'd', 'w', 'c'] as Role[])[i], new SphereGeometry(0.5, 10, 28, r, TAU / 6)]), ['w', put(ball(0.09, 16), [0, 0.45, 0])]);
const parasol = () =>
  thing(
    ...round(8, (r, i): Piece => [i % 2 ? 'w' : 'd', new ConeGeometry(0.5, 0.24, 6, 1, true, r, TAU / 8).translate(0, 0.28, 0)]),
    ...round(8, (r, i): Piece => [i % 2 ? 'w' : 'd', put(new ConeGeometry(0.5, 0.2, 6, 1, true, r, TAU / 8), [0, 0.27, 0])]),
    ['w', put(pill(0.018, 0.86), [0, -0.05, 0])],
    ['a', put(ball(0.09, 18), [0, -0.44, 0])],
  );
const cloud = () => thing(...([[0, 0, 0.27], [-0.28, -0.05, 0.2], [0.29, -0.04, 0.21], [0.12, 0.15, 0.2], [-0.13, 0.11, 0.19]] as V3[]).map(([x, y, r]): Piece => ['w', put(ball(r), [x, y, 0])]));
const zed = () => thing(['w', sheet([[-0.32, 0.4], [0.34, 0.4], [0.34, 0.22], [-0.06, -0.22], [0.34, -0.22], [0.34, -0.4], [-0.34, -0.4], [-0.34, -0.22], [0.06, 0.22], [-0.32, 0.22]], 0.14, 0.03)]);
const bead = (role: Role) => thing([role, ball(0.42, 14)]);

export const WORLDS: Record<ModelId, () => World> = {
  shift: () => ({ big: [clock()], mid: [flash(), clock()], tiny: [flash(), bead('w')], drift: 0.03 }),
  skid: () => ({ big: [wheel(), cone()], mid: [plaster(), wheel(), nut()], tiny: [nut(), bead('a')], drift: -0.03 }),
  stomp: () => ({ big: [horn()], mid: [thing(['c', rock(1)]), thing(['a', rock(4)]), horn()], tiny: [thing(['c', rock(2, 0)]), thing(['w', rock(7, 0)])], drift: -0.05 }),
  slip: () => ({ big: [duck(), ring()], mid: [drop(), bubble(), duck()], tiny: [bubble(), drop()], drift: 0.09 }),
  snap: () => ({ big: [fish(), eye()], mid: [tooth(), eye(), bone()], tiny: [bubble(), bead('w')], drift: 0.08 }),
  scout: () => ({ big: [pine(), tent()], mid: [thing(['c', rock(3)]), leaf(), pine()], tiny: [leaf(), bead('w')], drift: -0.06 }),
  spike: () => ({ big: [cup(), medal()], mid: [pip(), medal()], tiny: [scrap('a'), scrap('c'), scrap('d'), scrap('w')], drift: -0.1 }),
  siesta: () => ({ big: [beach(), parasol()], mid: [cloud(), zed(), parasol()], tiny: [zed(), bead('a')], drift: 0.025 }),
};
