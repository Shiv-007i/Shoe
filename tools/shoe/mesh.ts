import { P2, V3, add, clamp, cross, dot, lerp3, mix, norm, sub } from './math';
import type { Last } from './last';

/** Growable mesh. `tone` is a free 0..1 channel the materials use for two-tone parts. */
export class Mesh {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  tone: number[] = [];
  idx: number[] = [];
  v(p: V3, n: V3, uv: P2 = [0, 0], tone = 0) {
    this.pos.push(...p);
    this.nor.push(...n);
    this.uv.push(...uv);
    this.tone.push(tone);
    return this.tone.length - 1;
  }
  tri(a: number, b: number, c: number) {
    if (a !== b && b !== c && a !== c) this.idx.push(a, b, c);
  }
}

/** Signed distance on the last. t: heel to toe, g: up the side, G: half girth, side: outer/inner. */
export type Region = (t: number, g: number, G: number, side: number) => number;

interface PatchOptions {
  lift: number;
  thick: number;
  bevel?: number;
  back?: number;
}

const field = ({ T, P, girths, nv }: Last, region: Region) =>
  T.map((t, i) =>
    P[i].map((_, j) => {
      const G = girths[i] / 2;
      const g = (j / nv) * girths[i];
      return region(t, g <= G ? g : 2 * G - g, G, g <= G ? 1 : -1);
    }),
  );

/**
 * Cuts a panel out of the last's surface: walk the grid, clip each cell to the region,
 * lift it off the surface with a rounded edge, then add the cut wall around it.
 */
export function patch(m: Mesh, last: Last, region: Region, { lift, thick, bevel = 0.03, back }: PatchOptions) {
  const { T, P, N3, girths, nu, nv } = last;
  const D = field(last, region);
  const cache = new Map<string, { top: number; under: number; p: V3; n: V3 }>();
  const make = (key: string, p: V3, n: V3, d: number, uv: P2) => {
    let e = cache.get(key);
    if (!e) {
      const q = clamp(d / bevel);
      const h = lift + thick * (0.5 + 0.5 * Math.sqrt(1 - (1 - q) * (1 - q)));
      e = {
        top: m.v(add(p, n, h), n, uv),
        under: back === undefined ? -1 : m.v(add(p, n, back), [-n[0], -n[1], -n[2]], uv, 1),
        p,
        n,
      };
      cache.set(key, e);
    }
    return e;
  };
  const uvAt = (i: number, j: number): P2 => [T[i] * 3, (j / nv) * girths[i]];
  const corner = (i: number, j: number) => make(`${i},${j}`, P[i][j], N3[i][j], D[i][j], uvAt(i, j));
  const cut = (i: number, j: number, a: number, b: number) => {
    const swap = i > a || j > b;
    const [i0, j0, i1, j1] = swap ? [a, b, i, j] : [i, j, a, b];
    const k = D[i0][j0] / (D[i0][j0] - D[i1][j1]);
    const u0 = uvAt(i0, j0);
    const u1 = uvAt(i1, j1);
    return make(
      `${i0},${j0}|${i1},${j1}`,
      lerp3(P[i0][j0], P[i1][j1], k),
      norm(lerp3(N3[i0][j0], N3[i1][j1], k)),
      0,
      [mix(u0[0], u1[0], k), mix(u0[1], u1[1], k)],
    );
  };
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const ring: [number, number][] = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]];
      const out: { e: ReturnType<typeof make>; edge: boolean }[] = [];
      for (let k = 0; k < 4; k++) {
        const [a, b] = ring[k];
        const [c, d] = ring[(k + 1) % 4];
        const ina = D[a][b] > 0;
        const inb = D[c][d] > 0;
        if (ina) out.push({ e: corner(a, b), edge: false });
        if (ina !== inb) out.push({ e: cut(a, b, c, d), edge: ina });
      }
      for (let k = 1; k + 1 < out.length; k++) {
        m.tri(out[0].e.top, out[k].e.top, out[k + 1].e.top);
        if (back !== undefined) m.tri(out[0].e.under, out[k + 1].e.under, out[k].e.under);
      }
      out.forEach(({ e: a, edge }, k) => {
        if (!edge) return;
        const b = out[(k + 1) % out.length].e;
        const side = norm(cross(sub(b.p, a.p), a.n));
        const low = back ?? lift - 0.012;
        const hi = lift + thick * 0.5;
        const q = [
          m.v(add(a.p, a.n, hi), side),
          m.v(add(b.p, b.n, hi), side),
          m.v(add(b.p, b.n, low), side),
          m.v(add(a.p, a.n, low), side),
        ];
        m.tri(q[0], q[3], q[2]);
        m.tri(q[0], q[2], q[1]);
      });
    }
  }
}

/** A row of thread following the inside edge of a panel. */
export function stitch(m: Mesh, last: Last, region: Region, inset: number, height: number, keep: Region = () => 1) {
  const { P, N3, nu, nv } = last;
  const D = field(last, (t, g, G, s) => region(t, g, G, s) - inset);
  const K = field(last, keep);
  const segs: { a: V3; b: V3; n: V3; ka: string; kb: string }[] = [];
  const crossing = (i0: number, j0: number, i1: number, j1: number) => {
    const k = D[i0][j0] / (D[i0][j0] - D[i1][j1]);
    return { p: lerp3(P[i0][j0], P[i1][j1], k), key: `${Math.min(i0, i1)},${Math.min(j0, j1)},${i0 === i1 ? 'j' : 'i'}` };
  };
  for (let i = 0; i < nu; i++)
    for (let j = 1; j < nv - 1; j++) {
      if (K[i][j] <= 0) continue;
      const c = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]];
      const hits = [];
      for (let k = 0; k < 4; k++) {
        const [a, b] = c[k];
        const [e, f] = c[(k + 1) % 4];
        if (D[a][b] > 0 !== D[e][f] > 0) hits.push(crossing(a, b, e, f));
      }
      if (hits.length === 2) segs.push({ a: hits[0].p, b: hits[1].p, n: N3[i][j], ka: hits[0].key, kb: hits[1].key });
    }
  const ends = new Map<string, number[]>();
  segs.forEach((s, i) => [s.ka, s.kb].forEach((k) => ends.set(k, [...(ends.get(k) ?? []), i])));
  const used = new Set<number>();
  const pitch = 0.042;
  for (let s0 = 0; s0 < segs.length; s0++) {
    if (used.has(s0)) continue;
    // Walk to one end first, then lay thread from there.
    let cur = s0;
    let key = segs[s0].ka;
    const seen = new Set([s0]);
    for (;;) {
      const next = ends.get(key)!.find((i) => !seen.has(i) && !used.has(i));
      if (next === undefined) break;
      seen.add(next);
      cur = next;
      key = segs[next].ka === key ? segs[next].kb : segs[next].ka;
    }
    let carry = pitch / 2;
    for (;;) {
      used.add(cur);
      const s = segs[cur];
      const [a, b, out] = s.ka === key ? [s.a, s.b, s.kb] : [s.b, s.a, s.ka];
      const l = Math.hypot(...sub(b, a));
      while (carry < l) {
        thread(m, add(lerp3(a, b, carry / l), s.n, height), norm(sub(b, a)), s.n);
        carry += pitch;
      }
      carry -= l;
      key = out;
      const next = ends.get(key)!.find((i) => !used.has(i));
      if (next === undefined) break;
      cur = next;
    }
  }
}

function thread(m: Mesh, c: V3, dir: V3, n: V3) {
  const side = norm(cross(dir, n));
  const rings = [[-0.015, 0.2], [-0.008, 1], [0.008, 1], [0.015, 0.2]];
  const S = 5;
  const base = m.tone.length;
  for (const [o, r] of rings)
    for (let k = 0; k < S; k++) {
      const a = (k / S) * Math.PI * 2;
      const nn = norm(add([side[0] * Math.cos(a), side[1] * Math.cos(a), side[2] * Math.cos(a)], n, Math.sin(a)));
      m.v(add(add(c, dir, o), nn, 0.0062 * r), nn);
    }
  for (let i = 0; i < rings.length - 1; i++)
    for (let k = 0; k < S; k++) {
      const a = base + i * S + k;
      const b = base + i * S + ((k + 1) % S);
      m.tri(a, a + S, b);
      m.tri(b, a + S, b + S);
    }
}

/** Sweeps a soft rectangle (or a round tube) along a path. `up` is the flat face's direction. */
export function sweep(m: Mesh, path: V3[], up: (i: number) => V3, w: number, h: number, power = 3, taper?: (k: number) => number) {
  const S = 14;
  const base = m.tone.length;
  let run = 0;
  path.forEach((p, i) => {
    const d = norm(sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]));
    if (i) run += Math.hypot(...sub(p, path[i - 1]));
    let u = up(i);
    u = norm(add(u, d, -dot(u, d)));
    const s = norm(cross(d, u));
    const f = taper ? taper(i / (path.length - 1)) : 1;
    for (let k = 0; k <= S; k++) {
      const a = (k / S) * Math.PI * 2;
      const c = Math.cos(a);
      const q = Math.sin(a);
      const x = Math.sign(c) * Math.pow(Math.abs(c), 2 / power);
      const y = Math.sign(q) * Math.pow(Math.abs(q), 2 / power);
      const n = norm(add([s[0] * c * h, s[1] * c * h, s[2] * c * h], u, q * w));
      m.v(add(add(p, s, x * w * f), u, y * h * f), n, [run, (k / S) * (w + h) * 2]);
    }
  });
  const R = S + 1;
  for (let i = 0; i < path.length - 1; i++)
    for (let k = 0; k < S; k++) {
      const a = base + i * R + k;
      m.tri(a, a + 1, a + R);
      m.tri(a + 1, a + R + 1, a + R);
    }
  // Close both ends.
  for (const i of [0, path.length - 1]) {
    const d = norm(sub(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]));
    const n: V3 = i ? d : [-d[0], -d[1], -d[2]];
    const c = m.v(path[i], n);
    const ring = Array.from({ length: S }, (_, k) => {
      const o = (base + i * R + k) * 3;
      return m.v([m.pos[o], m.pos[o + 1], m.pos[o + 2]], n);
    });
    ring.forEach((r, k) => (i ? m.tri(c, r, ring[(k + 1) % S]) : m.tri(c, ring[(k + 1) % S], r)));
  }
}

/** Turns a signed distance function (negative inside) into a smooth mesh with surface nets. */
export function solid(
  m: Mesh,
  f: (x: number, y: number, z: number) => number,
  lo: V3,
  hi: V3,
  h: number,
  uv: (p: V3) => P2,
  tone: (p: V3, n: V3) => number,
) {
  const n = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / h) + 1);
  const at = (i: number, j: number, k: number) => i + n[0] * (j + n[1] * k);
  const F = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++)
    for (let j = 0; j < n[1]; j++)
      for (let i = 0; i < n[0]; i++) F[at(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const vert = new Int32Array(F.length).fill(-1);
  const e = h * 0.4;
  for (let k = 0; k < n[2] - 1; k++)
    for (let j = 0; j < n[1] - 1; j++)
      for (let i = 0; i < n[0] - 1; i++) {
        let c = 0;
        const s: V3 = [0, 0, 0];
        for (let a = 0; a < 8; a++) {
          const A = [a & 1, (a >> 1) & 1, a >> 2];
          for (let ax = 0; ax < 3; ax++) {
            if (A[ax]) continue;
            const B = [...A];
            B[ax] = 1;
            const fa = F[at(i + A[0], j + A[1], k + A[2])];
            const fb = F[at(i + B[0], j + B[1], k + B[2])];
            if (fa < 0 === fb < 0) continue;
            const q = fa / (fa - fb);
            c++;
            for (let d = 0; d < 3; d++) s[d] += A[d] + (d === ax ? q : 0);
          }
        }
        if (!c) continue;
        let p: V3 = [lo[0] + (i + s[0] / c) * h, lo[1] + (j + s[1] / c) * h, lo[2] + (k + s[2] / c) * h];
        const grad = (q: V3): V3 => [
          f(q[0] + e, q[1], q[2]) - f(q[0] - e, q[1], q[2]),
          f(q[0], q[1] + e, q[2]) - f(q[0], q[1] - e, q[2]),
          f(q[0], q[1], q[2] + e) - f(q[0], q[1], q[2] - e),
        ];
        const g = grad(p);
        const gl = Math.hypot(...g) / (2 * e) || 1;
        p = add(p, norm(g), -clamp(f(...p) / gl, -h * 0.5, h * 0.5));
        const nn = norm(grad(p));
        vert[at(i, j, k)] = m.v(p, nn, uv(p), tone(p, nn));
      }
  for (let k = 1; k < n[2] - 1; k++)
    for (let j = 1; j < n[1] - 1; j++)
      for (let i = 1; i < n[0] - 1; i++) {
        const a = F[at(i, j, k)] < 0;
        const quad = (b: boolean, q: number[]) => {
          if (a === b) return;
          const [w, x, y, z] = a ? q : [q[3], q[2], q[1], q[0]];
          m.tri(w, x, y);
          m.tri(w, y, z);
        };
        quad(F[at(i + 1, j, k)] < 0, [vert[at(i, j - 1, k - 1)], vert[at(i, j, k - 1)], vert[at(i, j, k)], vert[at(i, j - 1, k)]]);
        quad(F[at(i, j + 1, k)] < 0, [vert[at(i - 1, j, k - 1)], vert[at(i - 1, j, k)], vert[at(i, j, k)], vert[at(i, j, k - 1)]]);
        quad(F[at(i, j, k + 1)] < 0, [vert[at(i - 1, j - 1, k)], vert[at(i, j - 1, k)], vert[at(i, j, k)], vert[at(i - 1, j, k)]]);
      }
}
