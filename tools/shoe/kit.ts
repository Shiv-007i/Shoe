import { Last, LastSpec, X, makeLast } from './last';
import { P2, V3, add, clamp, curve, hash, mix, norm, poly, smax, smin, smooth, spline } from './math';
import { Mesh, Region, patch, solid, stitch, sweep } from './mesh';

export interface Part {
  group: string;
  material: string;
  mesh: Mesh;
}
export interface KitSpec extends LastSpec {
  /** Top edge of the shoe, up the side from the sole. */
  collar: P2[];
  /** Half width of the lace opening. Left out for a shoe without laces. */
  throat?: P2[];
  throatEnd?: number;
}

/** The brand's bolt, caught mid-stride. */
export const bolt = poly([[-1, -0.62], [0.12, -0.12], [0.3, -0.75], [0.46, 0.02], [1.05, 0.2], [0.42, 0.24], [0.1, 0.9], [0.02, 0.2], [-0.5, 0.14], [-0.12, 0.02]]);
export const tOfX = (x: number) => clamp((1.5 - x) / 3, 0, 1);

/** Angular cells for lugs: distance to the nearest gap, and a number for each cell. */
export const cell = (u: number, v: number) => {
  let a = 9;
  let b = 9;
  let id = 0;
  const iu = Math.floor(u);
  const iv = Math.floor(v);
  for (let i = -1; i <= 1; i++)
    for (let j = -1; j <= 1; j++) {
      const cx = iu + i + 0.2 + 0.6 * hash(iu + i, iv + j);
      const cy = iv + j + 0.2 + 0.6 * hash(iv + j + 7.7, iu + i);
      const d = Math.abs(u - cx) * 0.75 + Math.abs(v - cy) * 0.75 + Math.hypot(u - cx, v - cy) * 0.35;
      if (d < a) [b, a, id] = [a, d, hash(iu + i + 3.1, iv + j + 9.2)];
      else if (d < b) b = d;
    }
  return { gap: b - a, id };
};

/** The pieces every shoe is made from, cut to fit one last. */
export function kit(spec: KitSpec) {
  const L: Last = makeLast(spec);
  const { on, half, normalAt, halfW, centre, feather } = L;
  const parts: Part[] = [];
  const part = (group: string, material: string) => {
    const mesh = new Mesh();
    parts.push({ group, material, mesh });
    return mesh;
  };
  const collar = curve(spec.collar);
  const throat = spec.throat ? curve(spec.throat) : () => 0;
  const end = spec.throatEnd ?? 0.735;
  /** Positive outside the lace opening. */
  const offThroat = (t: number, g: number, G: number) => {
    if (!spec.throat) return 1;
    const across = G - g - throat(t);
    const along = (t - end) * 3;
    return along > 0 ? Math.hypot(along, Math.max(across + 0.09, 0)) - 0.09 : Math.max(across, along);
  };
  const shell: Region = (t, g, G) => smin(collar(t) - g, t > 0.26 ? offThroat(t, g, G) : 1, 0.08);
  /** Keeps a shape inside the shoe's edges. */
  const trim = (f: Region, round = 0.02): Region => (t, g, G, side) => smin(f(t, g, G, side), shell(t, g, G, side) - 0.012, round);
  const panel = (pts: P2[], round?: number) => {
    const f = poly(pts);
    return trim((t, g) => f(t * 3, g), round);
  };
  const eyestay = (from: number, to: number, w: number): Region => (t, g, G) => {
    const d = offThroat(t, g, G);
    return smin(Math.min(d - 0.006, w + 0.05 * smooth(0.6, 0.42, t) - d, collar(t) - g - 0.01), Math.min((t - from) * 3, (to - t) * 3), 0.03);
  };
  const tongue = (from: number): Region => (t, g, G) => smin(throat(Math.max(t, 0.33)) + 0.05 - (G - g), Math.min((t - from) * 3, (end + 0.045 - t) * 3), 0.16);
  const mark = (cx: number, cy: number, size: number, where: 'top' | 'side'): Region => (t, g, G, side) => {
    const [x, y] = where === 'top' ? [(G - g) * side, -t * 3] : [t * 3 * side, g];
    return bolt((x - cx) / size, (y - cy) / size) * size;
  };

  /** Padded collar: a soft roll along the opening. */
  const roll = (to: number, r: number, material = 'lining') => {
    const pts: V3[] = [];
    const nor: V3[] = [];
    const K = 90;
    for (let k = -K; k <= K; k++) {
      const t = Math.pow(Math.abs(k) / K, 1.3) * to;
      const side = k < 0 ? -1 : 1;
      const g = Math.min(collar(t), half(t) - 0.001);
      pts.push(on(t, g - 0.012, side, -0.018));
      nor.push(normalAt(t, g, side));
    }
    // At the heel the two sides meet, so ease the seam.
    for (let pass = 0; pass < 12; pass++)
      for (let i = K - 9; i <= K + 9; i++) {
        pts[i] = [0, 1, 2].map((q) => (pts[i - 1][q] + 2 * pts[i][q] + pts[i + 1][q]) / 4) as V3;
        nor[i] = norm(add(nor[i - 1], nor[i + 1]));
      }
    sweep(part('upper', material), pts, (i) => nor[i], r, r * 0.94, 2, (k) => 0.35 + 0.65 * smooth(0, 0.12, Math.min(k, 1 - k)));
  };
  const insole = () => {
    const m = part('insole', 'insole');
    const A = 90;
    const B = 24;
    for (let i = 0; i <= A; i++)
      for (let j = 0; j <= B; j++) {
        const t = mix(0.012, 0.985, i / A);
        const k = (j / B) * 2 - 1;
        const w = halfW(t, k > 0 ? 1 : -1) * 0.93;
        m.v([X(t), feather(t) + 0.1 + 0.05 * k * k * smooth(0.6, 0.2, t), centre(t) + k * w], norm([0, 1, -k * 0.15]), [t * 3, k * w]);
      }
    for (let i = 0; i < A; i++)
      for (let j = 0; j < B; j++) {
        const a = i * (B + 1) + j;
        m.tri(a, a + B + 1, a + 1);
        m.tri(a + 1, a + B + 1, a + B + 2);
      }
  };
  /** Criss-cross laces through metal eyelets, and a bow somebody tied. */
  const laces = (rows: number[], w = 0.042, lift = 0) => {
    const m = part('lace', 'lace');
    const rings = part('lace', 'eyelet');
    const edge = (t: number) => half(t) - throat(t) - 0.075;
    const bar = (i0: number, s0: number, i1: number, s1: number, over: number) => {
      const g = (t: number, k: number) => half(t) - Math.abs(k) * (throat(t) + 0.075);
      const pts: V3[] = [];
      const ups: V3[] = [];
      for (let k = 0; k <= 28; k++) {
        const f = k / 28;
        const t = mix(rows[i0], rows[i1], f);
        const a = mix(s0, s1, f);
        const wob = 0.004 * Math.sin(f * 9 + i0 * 2.3 + s0);
        const up =
          lift + 0.028 + 0.052 * Math.pow(Math.sin(Math.PI * f), 0.6) + over * Math.exp(-Math.pow((f - 0.5) / 0.16, 2)) -
          0.03 * (smooth(0.08, 0, f) + smooth(0.92, 1, f));
        pts.push(on(t + wob, g(t, a), a >= 0 ? 1 : -1, up));
        ups.push(normalAt(t, g(t, a), a >= 0 ? 1 : -1));
      }
      sweep(m, pts, (i) => ups[i], w, w * 0.345, 2.6);
    };
    const n = rows.length - 1;
    bar(n, -1, n, 1, 0);
    for (let i = 0; i < n; i++) {
      bar(i, 1, i + 1, -1, 0);
      bar(i, -1, i + 1, 1, 0.03);
    }
    for (const t of rows)
      for (const side of [1, -1]) {
        const c = on(t, edge(t), side, 0.056);
        const q = normalAt(t, edge(t), side);
        const a = norm(add([1, 0, 0], q, -q[0]));
        const b: V3 = [q[1] * a[2] - q[2] * a[1], q[2] * a[0] - q[0] * a[2], q[0] * a[1] - q[1] * a[0]];
        const ring = Array.from({ length: 21 }, (_, k) => {
          const f = (k / 20) * Math.PI * 2;
          return add(add(c, a, Math.cos(f) * 0.034), b, Math.sin(f) * 0.034);
        });
        sweep(rings, ring, () => q, 0.011, 0.009, 2);
      }
    const t0 = rows[0] - 0.008;
    const top = on(t0, half(t0), 1, 0.075 + lift);
    const at = (x: number, y: number, z: number): V3 => [top[0] + x, top[1] + y, top[2] + z];
    const tie = (pts: V3[], up: V3) => sweep(m, spline(pts, 46), () => up, w * 0.95, w * 0.32, 2.6);
    tie([at(0, 0, 0), at(-0.03, 0.05, 0.13), at(-0.1, 0.0, 0.3), at(-0.16, -0.13, 0.37), at(-0.17, -0.12, 0.29), at(-0.09, 0.0, 0.14), at(0, 0.01, 0)], [-0.4, 1, 0.5]);
    tie([at(0, 0, 0), at(-0.03, 0.05, -0.13), at(-0.12, 0.01, -0.28), at(-0.2, -0.13, -0.35), at(-0.2, -0.12, -0.27), at(-0.1, 0.0, -0.13), at(0, 0.01, 0)], [-0.4, 1, -0.5]);
    tie([at(0, 0.005, 0), at(-0.09, 0.02, 0.1), at(-0.24, -0.09, 0.2), at(-0.33, -0.25, 0.32), at(-0.35, -0.42, 0.4)], [-0.7, 0.7, 0.4]);
    tie([at(0, 0.005, 0), at(-0.1, 0.02, -0.08), at(-0.26, -0.1, -0.19), at(-0.36, -0.25, -0.3), at(-0.4, -0.4, -0.38)], [-0.7, 0.7, -0.4]);
    sweep(m, spline([at(0.035, 0.0, -0.03), at(0.0, 0.035, 0), at(-0.04, 0.012, 0.03)], 12), () => [0, 1, 0], 0.045, 0.03, 2.2);
  };
  /** A webbing loop standing on edge, for pulling the shoe on. */
  const loop = (pts: V3[], w = 0.066) => {
    const path = spline(pts, 60);
    sweep(part('upper', 'webbing'), path, (i) => {
      const a = path[Math.max(i - 1, 0)];
      const b = path[Math.min(i + 1, path.length - 1)];
      return norm([b[1] - a[1], -(b[0] - a[0]), 0]);
    }, w, 0.014, 4);
  };

  // Distance to the footprint, on a grid so the soles stay quick to sample.
  const outline: P2[] = [];
  for (let k = 0; k <= 110; k++) {
    const t = (1 - Math.cos((Math.PI * k) / 110)) / 2;
    outline.push([X(t), centre(t) + halfW(t, 1)]);
  }
  for (let k = 109; k > 0; k--) {
    const t = (1 - Math.cos((Math.PI * k) / 110)) / 2;
    outline.push([X(t), centre(t) - halfW(t, -1)]);
  }
  const F = { x0: -1.85, z0: -0.9, h: 0.02, nx: 187, nz: 91 };
  const d = new Float32Array(F.nx * F.nz);
  const f = poly(outline);
  for (let j = 0; j < F.nz; j++) for (let i = 0; i < F.nx; i++) d[i + j * F.nx] = -f(F.x0 + i * F.h, F.z0 + j * F.h);
  const print = (x: number, z: number) => {
    const a = clamp((x - F.x0) / F.h, 0, F.nx - 1.001);
    const b = clamp((z - F.z0) / F.h, 0, F.nz - 1.001);
    const i = Math.floor(a);
    const j = Math.floor(b);
    const q = (u: number, v: number) => d[i + u + (j + v) * F.nx];
    return mix(mix(q(0, 0), q(1, 0), a - i), mix(q(0, 1), q(1, 1), a - i), b - j);
  };
  /** Hollows a sole where the foot sits. */
  const hollow = (v: number, x: number, y: number, z: number) => smax(v, -Math.max(print(x, z) + 0.05, feather(tOfX(x)) + 0.06 - y), 0.02);
  const sole = (group: string, material: string, h: number, shape: (x: number, y: number, z: number) => number, tone: (p: V3, n: V3) => number, top = 0.95) =>
    solid(part(group, material), shape, [-1.8, -0.03, -0.86], [1.8, top, 0.88], h, (p) => [p[0], p[1] + p[2]], tone);

  return {
    L, parts, part, shell, panel, trim, eyestay, tongue, mark, roll, insole, laces, loop, print, hollow, sole,
    patch: (group: string, material: string, r: Region, o: Parameters<typeof patch>[3]) => patch(part(group, material), L, r, o),
    stitch: (r: Region, inset: number, height: number) => {
      const m = parts.find((p) => p.group === 'overlay' && p.material === 'thread')?.mesh ?? part('overlay', 'thread');
      stitch(m, L, r, inset, height, (_t, g) => g - 0.09);
    },
  };
}
