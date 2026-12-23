import { P2, V3, add, clamp, cross, curve, lerp3, mix, norm, sub } from './math';

/** The numbers that make one shoe's foot-shaped form different from another's. */
export interface LastSpec {
  lat: P2[];
  med: P2[];
  /** Height of the closed form above the sole. */
  top: P2[];
  /** Where the upper meets the sole, and where the sole meets the ground. */
  feather: P2[];
  ground: P2[];
  /** How far the back of the heel leans, by height. */
  heel: P2[];
  /** Where the toe starts to round off, and how blunt it is. */
  toe: [number, number];
  /** How square the toe is seen from above. */
  square?: number;
}

/**
 * The last: the foot-shaped form everything is wrapped around.
 * t runs heel (0) to toe (1). x = 1.5 at the heel, -1.5 at the toe. One unit is 10 cm.
 * +z is the outer side of the foot.
 */
export const X = (t: number) => 1.5 - 3 * t;
export type Last = ReturnType<typeof makeLast>;

export function makeLast(spec: LastSpec) {
  const latW = curve(spec.lat);
  const medW = curve(spec.med);
  const ends = (t: number) => {
    const h = 1 - clamp(t / 0.14);
    const k = clamp((t - 0.78) / 0.22);
    return Math.pow(1 - Math.pow(h, 2.3), 1 / 2.3) * Math.pow(1 - Math.pow(k, spec.square ?? 2.5), 1 / 2.2);
  };
  const halfW = (t: number, side: number) => (side > 0 ? latW(t) : medW(t)) * ends(t);
  const centre = curve([[0, 0], [0.35, 0.02], [0.65, 0.01], [1, -0.07]]);

  const feather = curve(spec.feather);
  const ground = curve(spec.ground);

  const topH = curve(spec.top);
  const toeRound = (t: number) => {
    const k = clamp((t - spec.toe[0]) / (1 - spec.toe[0]));
    return Math.pow(1 - Math.pow(k, spec.toe[1]), 1 / 2);
  };
  const heelLine = curve(spec.heel);

  const NU = 460;
  const NV = 280;
  const tOf = (i: number) => {
    const u = i / NU;
    return mix(u, (1 - Math.cos(Math.PI * u)) / 2, 0.8);
  };

  function section(t: number): { pts: V3[]; girth: number } {
    const raw: V3[] = [];
    const h = topH(t) * toeRound(t);
    const nz = mix(2.3, 2.5, clamp(t * 1.5));
    const N = 260;
    for (let j = 0; j <= N; j++) {
      const a = (j / N) * Math.PI;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const w = halfW(t, c >= 0 ? 1 : -1);
      const y = h * Math.pow(Math.abs(s), 2 / 2.2);
      const bulge = 1 + 0.07 * Math.exp(-Math.pow((y - 0.2) / 0.17, 2));
      const z = centre(t) + Math.sign(c) * w * bulge * Math.pow(Math.abs(c), 2 / nz);
      const back = Math.pow(clamp(1 - t / 0.2), 2) * heelLine(y);
      raw.push([X(t) + back, feather(t) + y, z]);
    }
    const acc = [0];
    for (let j = 1; j <= N; j++) acc.push(acc[j - 1] + Math.hypot(...sub(raw[j], raw[j - 1])));
    const girth = acc[N];
    const pts: V3[] = [];
    let k = 0;
    for (let j = 0; j <= NV; j++) {
      const g = (j / NV) * girth;
      while (k < N - 1 && acc[k + 1] < g) k++;
      const seg = acc[k + 1] - acc[k];
      pts.push(lerp3(raw[k], raw[k + 1], seg > 1e-9 ? clamp((g - acc[k]) / seg) : 0));
    }
    return { pts, girth };
  }

  const T = Array.from({ length: NU + 1 }, (_, i) => tOf(i));
  const sections = T.map(section);
  const nu = NU;
  const nv = NV;
  const P = sections.map((s) => s.pts);
  const girths = sections.map((s) => s.girth);

  const N3: V3[][] = P.map((row, i) =>
    row.map((_, j) => {
      const a = P[Math.max(i - 1, 0)][j];
      const b = P[Math.min(i + 1, NU)][j];
      const c = row[Math.max(j - 1, 0)];
      const d = row[Math.min(j + 1, NV)];
      return norm(cross(sub(d, c), sub(b, a)));
    }),
  );
  // The heel and toe close along a seam, so share one normal across it.
  for (const [end, near] of [[0, 2], [NU, NU - 2]]) {
    for (let j = 0; j <= NV; j++) N3[end][j] = norm(add(N3[near][j], N3[near][NV - j]));
  }

  const rowOf = (t: number) => {
    let lo = 0;
    let hi = NU;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (T[m] <= t) lo = m;
      else hi = m;
    }
    return lo + clamp((t - T[lo]) / (T[hi] - T[lo]));
  };
  const sample = (G: V3[][], t: number, v: number): V3 => {
    const fi = rowOf(clamp(t));
    const i = Math.min(Math.floor(fi), NU - 1);
    const fj = clamp(v) * NV;
    const j = Math.min(Math.floor(fj), NV - 1);
    return lerp3(
      lerp3(G[i][j], G[i][j + 1], fj - j),
      lerp3(G[i + 1][j], G[i + 1][j + 1], fj - j),
      fi - i,
    );
  };
  /** Half the distance around the foot at t: g = 0 at the sole, g = half at the centre line on top. */
  const half = (t: number) => {
    const f = rowOf(clamp(t));
    const i = Math.min(Math.floor(f), NU - 1);
    return mix(girths[i], girths[i + 1], f - i) / 2;
  };
  /** A point on the last, given how far up the side it is, lifted off the surface by `lift`. */
  function on(t: number, g: number, side: number, lift = 0): V3 {
    const v = g / (2 * half(t));
    const q = side > 0 ? v : 1 - v;
    return add(sample(P, t, q), norm(sample(N3, t, q)), lift);
  }
  const normalAt = (t: number, g: number, side: number): V3 => {
    const v = g / (2 * half(t));
    return norm(sample(N3, t, side > 0 ? v : 1 - v));
  };
  return { halfW, centre, feather, ground, T, P, N3, girths, nu, nv, half, on, normalAt };
}
