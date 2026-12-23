/** Builds SHIFT-01 from nothing but numbers and writes public/shoe.bin (and a lighter one for phones). */
import { mkdirSync, writeFileSync } from 'node:fs';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { P2, V3, add, clamp, cross, curve, dot, hash, mix, norm, poly, smax, smin, smooth, spline, sub } from './math';
import { X, centre, feather, ground, half, halfW, normalAt, on } from './last';
import { Mesh, Region, patch, solid, stitch, sweep } from './mesh';

const parts: { group: string; material: string; mesh: Mesh }[] = [];
const part = (group: string, material: string) => {
  const mesh = new Mesh();
  parts.push({ group, material, mesh });
  return mesh;
};

// ---------------------------------------------------------------- upper

const collar = curve([[0, 0.93], [0.05, 0.89], [0.16, 0.65], [0.24, 0.66], [0.33, 0.9], [0.37, 1.08], [0.42, 1.7]]);
const throat = curve([[0.33, 0.2], [0.42, 0.175], [0.55, 0.15], [0.68, 0.115], [0.75, 0.09]]);
const THROAT_END = 0.735;
/** Positive outside the lace opening. */
const offThroat = (t: number, g: number, G: number) => {
  const across = G - g - throat(t);
  const along = (t - THROAT_END) * 3;
  return along > 0 ? Math.hypot(along, Math.max(across + 0.09, 0)) - 0.09 : Math.max(across, along);
};
const shell: Region = (t, g, G) => smin(collar(t) - g, t > 0.3 ? offThroat(t, g, G) : 1, 0.08);

const panel = (pts: P2[], round = 0.02): Region => {
  const f = poly(pts);
  return (t, g, G, side) => smin(f(t * 3, g), shell(t, g, G, side) - 0.012, round);
};

const mudguard = panel([[1.5, -0.2], [1.74, 0.1], [2.1, 0.19], [2.32, 0.34], [2.58, 0.4], [2.72, 0.56], [3.2, 0.62], [3.2, -0.2]]);
const strap = panel([[1.2, 0.98], [1.56, 1.0], [1.66, 0.62], [2.08, 0.24], [2.0, -0.2], [1.62, -0.2], [1.72, 0.12], [1.42, 0.44], [1.36, 0.72]]);
const quarter = panel([
  [-0.2, 0.62], [0.28, 0.6], [0.5, 0.47], [0.74, 0.52], [1.0, 0.76], [1.12, 1.05], [1.33, 1.05], [1.28, 0.72], [1.08, 0.46], [1.2, 0.16], [1.36, -0.2],
  [1.06, -0.2], [0.94, 0.1], [0.82, 0.32], [0.5, 0.27], [0.24, 0.4], [-0.2, 0.42],
]);
const counter = panel([[-0.2, -0.2], [-0.2, 0.34], [0.2, 0.32], [0.42, 0.18], [0.62, 0.2], [0.72, -0.2]]);
const blade = panel([[0.86, -0.2], [1.08, -0.2], [0.8, 0.5], [0.73, 0.55], [0.56, 0.5]], 0.03);
const eyestay: Region = (t, g, G) => {
  const d = offThroat(t, g, G);
  const w = 0.15 + 0.05 * smooth(0.6, 0.42, t);
  return smin(Math.min(d - 0.006, w - d), Math.min((t - 0.335) * 3, (0.8 - t) * 3), 0.03);
};
const tongue: Region = (t, g, G) => smin(throat(Math.max(t, 0.33)) + 0.05 - (G - g), Math.min((t - 0.332) * 3, (0.78 - t) * 3), 0.16);

patch(part('upper', 'knit'), shell, { lift: 0, thick: 0.012, back: -0.035 });
patch(part('overlay', 'suede'), mudguard, { lift: 0.008, thick: 0.024 });
patch(part('overlay', 'suede'), eyestay, { lift: 0.022, thick: 0.026 });
patch(part('overlay', 'synthetic'), strap, { lift: 0.012, thick: 0.022 });
patch(part('overlay', 'accent'), quarter, { lift: 0.01, thick: 0.026 });
patch(part('overlay', 'synthetic'), counter, { lift: 0.018, thick: 0.03 });
patch(part('blade', 'tpu'), blade, { lift: 0.026, thick: 0.075, bevel: 0.11 });

// The mark: a bolt caught mid-stride. Once on the tongue, once on the heel.
const bolt = poly([[-1, -0.62], [0.12, -0.12], [0.3, -0.75], [0.46, 0.02], [1.05, 0.2], [0.42, 0.24], [0.1, 0.9], [0.02, 0.2], [-0.5, 0.14], [-0.12, 0.02]]);
const mark = (cx: number, cy: number, size: number, f: (t: number, g: number, G: number, side: number) => P2): Region => (t, g, G, side) => {
  const [x, y] = f(t, g, G, side);
  return bolt((x - cx) / size, (y - cy) / size) * size;
};
patch(part('tongue', 'accent'), mark(0, -1.085, 0.075, (t, g, G, side) => [(G - g) * side, -t * 3]), { lift: 0.002, thick: 0.014, bevel: 0.01 });
patch(part('overlay', 'tpu'), mark(0, 0.19, 0.11, (t, g, _G, side) => [t * 3 * side, g]), { lift: 0.047, thick: 0.014, bevel: 0.01 });
patch(part('tongue', 'tongue'), tongue, { lift: -0.03, thick: 0.03, bevel: 0.07, back: -0.07 });

const thread = part('overlay', 'thread');
const above: Region = (_t, g) => g - 0.09;
stitch(thread, mudguard, 0.034, 0.034, above);
stitch(thread, eyestay, 0.03, 0.05);
stitch(thread, strap, 0.03, 0.035, above);
stitch(thread, quarter, 0.032, 0.037, above);
stitch(thread, counter, 0.034, 0.049, above);

// Padded collar: a soft roll along the opening.
{
  const roll: V3[] = [];
  const nor: V3[] = [];
  const K = 90;
  for (let k = -K; k <= K; k++) {
    const t = Math.pow(Math.abs(k) / K, 1.3) * 0.355;
    const side = k < 0 ? -1 : 1;
    roll.push(on(t, collar(t) - 0.012, side, -0.018));
    nor.push(normalAt(t, collar(t), side));
  }
  // At the heel the two sides meet, so ease the seam.
  for (let pass = 0; pass < 12; pass++)
    for (let i = K - 9; i <= K + 9; i++) {
      roll[i] = [0, 1, 2].map((q) => (roll[i - 1][q] + 2 * roll[i][q] + roll[i + 1][q]) / 4) as V3;
      nor[i] = norm(add(nor[i - 1], nor[i + 1]));
    }
  sweep(part('upper', 'lining'), roll, (i) => nor[i], 0.05, 0.047, 2, (k) => 0.35 + 0.65 * smooth(0, 0.12, Math.min(k, 1 - k)));
}

// Insole.
{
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
}

// ---------------------------------------------------------------- laces

{
  const m = part('lace', 'lace');
  const rings = part('lace', 'eyelet');
  const rows = [0.4, 0.458, 0.516, 0.574, 0.632, 0.69];
  const hole = (i: number, side: number, lift: number) => on(rows[i], half(rows[i]) - throat(rows[i]) - 0.075, side, lift);
  const bar = (i0: number, s0: number, i1: number, s1: number, over: number) => {
    const g = (t: number, k: number) => half(t) - Math.abs(k) * (throat(t) + 0.075);
    const pts: V3[] = [];
    const ups: V3[] = [];
    for (let k = 0; k <= 28; k++) {
      const f = k / 28;
      const t = mix(rows[i0], rows[i1], f);
      const a = mix(s0, s1, f);
      const wob = 0.004 * Math.sin(f * 9 + i0 * 2.3 + s0);
      const lift = 0.028 + 0.052 * Math.pow(Math.sin(Math.PI * f), 0.6) + over * Math.exp(-Math.pow((f - 0.5) / 0.16, 2)) - 0.03 * (smooth(0.08, 0, f) + smooth(0.92, 1, f));
      pts.push(on(t + wob, g(t, a), a >= 0 ? 1 : -1, lift));
      ups.push(normalAt(t, g(t, a), a >= 0 ? 1 : -1));
    }
    sweep(m, pts, (i) => ups[i], 0.042, 0.0145, 2.6);
  };
  bar(5, -1, 5, 1, 0);
  for (let i = 0; i < 5; i++) {
    bar(i, 1, i + 1, -1, 0);
    bar(i, -1, i + 1, 1, 0.03);
  }
  for (let i = 0; i < 6; i++)
    for (const side of [1, -1]) {
      const c = hole(i, side, 0.056);
      const n = normalAt(rows[i], half(rows[i]) - throat(rows[i]) - 0.075, side);
      const a = norm(add([1, 0, 0], n, -n[0]));
      const b: V3 = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]];
      const ring = Array.from({ length: 21 }, (_, k) => {
        const q = (k / 20) * Math.PI * 2;
        return add(add(c, a, Math.cos(q) * 0.034), b, Math.sin(q) * 0.034);
      });
      sweep(rings, ring, () => n, 0.011, 0.009, 2);
    }
  // The bow: two loops and two loose ends, a little uneven, because a person tied it.
  const top = on(0.392, half(0.392), 1, 0.075);
  const at = (x: number, y: number, z: number): V3 => [top[0] + x, top[1] + y, top[2] + z];
  const tie = (pts: V3[], up: V3) => sweep(m, spline(pts, 46), () => up, 0.04, 0.0135, 2.6);
  tie([at(0, 0, 0), at(-0.03, 0.05, 0.13), at(-0.1, 0.0, 0.3), at(-0.16, -0.13, 0.37), at(-0.17, -0.12, 0.29), at(-0.09, 0.0, 0.14), at(0, 0.01, 0)], [-0.4, 1, 0.5]);
  tie([at(0, 0, 0), at(-0.03, 0.05, -0.13), at(-0.12, 0.01, -0.28), at(-0.2, -0.13, -0.35), at(-0.2, -0.12, -0.27), at(-0.1, 0.0, -0.13), at(0, 0.01, 0)], [-0.4, 1, -0.5]);
  tie([at(0, 0.005, 0), at(-0.09, 0.02, 0.1), at(-0.24, -0.09, 0.2), at(-0.33, -0.25, 0.32), at(-0.35, -0.42, 0.4)], [-0.7, 0.7, 0.4]);
  tie([at(0, 0.005, 0), at(-0.1, 0.02, -0.08), at(-0.26, -0.1, -0.19), at(-0.36, -0.25, -0.3), at(-0.4, -0.4, -0.38)], [-0.7, 0.7, -0.4]);
  const knot = [at(0.035, 0.0, -0.03), at(0.0, 0.035, 0), at(-0.04, 0.012, 0.03)];
  sweep(m, spline(knot, 12), () => [0, 1, 0], 0.045, 0.03, 2.2);
}

// Heel pull loop.
{
  const m = part('upper', 'webbing');
  const pts: V3[] = [[1.525, 1.0, 0], [1.53, 1.16, 0], [1.52, 1.32, 0], [1.56, 1.47, 0], [1.6, 1.6, 0], [1.55, 1.68, 0], [1.47, 1.64, 0], [1.44, 1.52, 0], [1.42, 1.4, 0], [1.4, 1.28, 0]];
  const path = spline(pts, 60);
  sweep(m, path, (i) => {
    const a = path[Math.max(i - 1, 0)];
    const b = path[Math.min(i + 1, path.length - 1)];
    return norm([b[1] - a[1], -(b[0] - a[0]), 0]);
  }, 0.066, 0.014, 4);
}

// ---------------------------------------------------------------- sole

const outline: P2[] = [];
for (let k = 0; k <= 110; k++) {
  const t = (1 - Math.cos((Math.PI * k) / 110)) / 2;
  outline.push([X(t), centre(t) + halfW(t, 1)]);
}
for (let k = 109; k > 0; k--) {
  const t = (1 - Math.cos((Math.PI * k) / 110)) / 2;
  outline.push([X(t), centre(t) - halfW(t, -1)]);
}
// Distance to the footprint, on a grid so the solids below stay quick to sample.
const FP = { x0: -1.8, z0: -0.85, h: 0.02, nx: 181, nz: 86, d: new Float32Array(181 * 86) };
{
  const f = poly(outline);
  for (let j = 0; j < FP.nz; j++) for (let i = 0; i < FP.nx; i++) FP.d[i + j * FP.nx] = -f(FP.x0 + i * FP.h, FP.z0 + j * FP.h);
}
const print = (x: number, z: number) => {
  const a = clamp((x - FP.x0) / FP.h, 0, FP.nx - 1.001);
  const b = clamp((z - FP.z0) / FP.h, 0, FP.nz - 1.001);
  const i = Math.floor(a);
  const j = Math.floor(b);
  const q = (u: number, v: number) => FP.d[i + u + (j + v) * FP.nx];
  return mix(mix(q(0, 0), q(1, 0), a - i), mix(q(0, 1), q(1, 1), a - i), b - j);
};

const lip = curve([[0, 0.23], [0.07, 0.19], [0.17, 0.06], [0.34, 0.09], [0.5, 0.045], [0.75, 0.05], [0.9, 0.07], [1, 0.1]]);
const holeA = poly([[0.16, 0.25], [0.3, 0.45], [0.7, 0.4], [0.56, 0.2]]);
const holeB = poly([[0.74, 0.19], [0.87, 0.38], [1.24, 0.31], [1.08, 0.18]]);
const wing = poly([[1.18, 0.4], [1.42, 0.17], [2.05, 0.13], [2.6, 0.2], [3.2, 0.34], [3.2, 0.42], [2.5, 0.29], [2.0, 0.25], [1.62, 0.31], [1.44, 0.44]]);
const heelFrame = poly([[-0.3, 0.14], [0.5, 0.1], [1.3, 0.12], [1.42, 0.33], [0.9, 0.46], [0.24, 0.54], [-0.3, 0.44]]);
const scoop = poly([[1.5, 0.42], [1.68, 0.335], [2.05, 0.28], [2.42, 0.31], [2.1, 0.36], [1.8, 0.42]]);

const tOfX = (x: number) => clamp((1.5 - x) / 3, 0, 1);
const midsole = (x: number, y: number, z: number) => {
  const t = tOfX(x);
  const s = 1.5 - x;
  const lo = ground(t);
  const top = feather(t) + lip(t);
  const k = clamp((y - lo) / (top - lo));
  const flare =
    mix(0.1, 0.06, smooth(0.1, 0.6, t)) * (1 - k) + 0.035 +
    0.05 * smooth(-0.012, 0.028, heelFrame(s, y)) +
    0.045 * smooth(-0.012, 0.022, wing(s, y)) -
    0.035 * smooth(-0.005, 0.03, scoop(s, y)) +
    // The heel kicks out behind the foot.
    0.13 * smooth(0.42, 0, s) * smooth(0.12, 0.42, y) * smooth(0.95, 0.55, y);
  const wall = print(x, z) - flare;
  let d = smax(wall, y - top, 0.04);
  d = smax(d, lo + 0.075 - y, 0.03);
  d = smax(d, holeA(s, y) + 0.005, 0.035);
  d = smax(d, holeB(s, y) + 0.005, 0.035);
  // Hollow where the foot sits.
  return smax(d, -Math.max(print(x, z) + 0.05, feather(t) + 0.06 - y), 0.02);
};
solid(part('midsole', 'foam'), midsole, [-1.75, 0.0, -0.82], [1.78, 0.9, 0.84], 0.0135, (p) => [p[0], p[1] + p[2]], (p) => smooth(-0.004, 0.012, wing(1.5 - p[0], p[1])));

// Outsole: a thin skin with angular lugs cut from a warped cell pattern.
const cell = (x: number, z: number) => {
  const u = x * 4.6 + z * 1.6;
  const v = z * 4.9 - Math.abs(z) * 1.2;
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
  return { gap: (b - a) / 9.5, id };
};
const arch = (x: number, z: number) => smooth(0.36, 0.44, tOfX(x)) * smooth(0.6, 0.5, tOfX(x)) * smooth(0.36, 0.1, Math.abs(z - 0.02));
const outsole = (x: number, y: number, z: number) => {
  const t = tOfX(x);
  const lo = ground(t);
  const wrap = 0.2 * smooth(0.9, 1, t) + 0.05 * smooth(0.07, 0, t);
  const edge = print(x, z) - mix(0.115, 0.085, smooth(0.1, 0.6, t)) - 0.01 * smooth(0.9, 1, t);
  let skin = smax(edge, y - (lo + 0.1 + wrap), 0.02);
  skin = smax(skin, lo + 0.065 + 0.03 * arch(x, z) - y, 0.012);
  const c = cell(x, z);
  let lug = smax(edge + 0.012, lo + 0.05 * arch(x, z) * 2 - y, 0.014);
  lug = smax(lug, 0.024 - c.gap * 0.9, 0.012);
  lug = smax(lug, arch(x, z) * 0.2 - 0.012, 0.02);
  lug = Math.max(lug, y - (lo + 0.085));
  return Math.min(skin, lug);
};
solid(part('outsole', 'rubber'), outsole, [-1.75, -0.03, -0.82], [1.78, 0.56, 0.84], 0.0125, (p) => [p[0], p[1] + p[2]], (p, n) => {
  const t = tOfX(p[0]);
  const c = cell(p[0], p[2]);
  const centreBand = Math.abs(p[2] - centre(t)) < 0.24;
  return n[1] < 0.4 && c.gap > 0.02 && p[1] < ground(t) + 0.055 && centreBand && c.id > 0.45 ? 1 : 0;
});

// ---------------------------------------------------------------- pack

await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const SCALE = 2; // positions are stored as 16-bit fractions of +-2 units
function pack(file: string, keep: Record<string, number>, error: number) {
  const chunks: Uint8Array[] = [];
  let offset = 0;
  const push = (b: Uint8Array) => {
    chunks.push(b);
    const o = offset;
    offset += b.length;
    return [o, b.length];
  };
  let tris = 0;
  const meta = parts.map(({ group, material, mesh }) => {
    const n = mesh.tone.length;
    let idx: Uint32Array = new Uint32Array(mesh.idx);
    // Make every face agree with its normals, so nothing renders inside out.
    const at = (k: number): V3 => [mesh.pos[k * 3], mesh.pos[k * 3 + 1], mesh.pos[k * 3 + 2]];
    for (let i = 0; i < idx.length; i += 3) {
      const [a, b, c] = [idx[i], idx[i + 1], idx[i + 2]];
      const face = cross(sub(at(b), at(a)), sub(at(c), at(a)));
      const n: V3 = [0, 1, 2].map((k) => mesh.nor[a * 3 + k] + mesh.nor[b * 3 + k] + mesh.nor[c * 3 + k]) as V3;
      if (dot(face, n) < 0) [idx[i + 1], idx[i + 2]] = [c, b];
    }
    const ratio = keep[material] ?? keep.rest;
    if (ratio < 1) {
      const target = Math.floor((idx.length * ratio) / 3) * 3;
      const attrs = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) attrs.set([mesh.nor[i * 3], mesh.nor[i * 3 + 1], mesh.nor[i * 3 + 2], mesh.tone[i]], i * 4);
      idx = MeshoptSimplifier.simplifyWithAttributes(idx, new Float32Array(mesh.pos), 3, attrs, 4, [0.4, 0.4, 0.4, 0.5], null, target, error)[0];
    }
    const [remap, used] = MeshoptEncoder.reorderMesh(idx, true, true);
    const buf = new ArrayBuffer(used * 16);
    const i16 = new Int16Array(buf);
    const i8 = new Int8Array(buf);
    for (let i = 0; i < n; i++) {
      const r = remap[i];
      if (r === 0xffffffff) continue;
      for (let k = 0; k < 3; k++) {
        i16[r * 8 + k] = Math.round((mesh.pos[i * 3 + k] / SCALE) * 32767);
        i8[r * 16 + 8 + k] = Math.round(clamp(mesh.nor[i * 3 + k], -1, 1) * 127);
      }
      i16[r * 8 + 3] = Math.round(mesh.tone[i] * 32767);
      for (let k = 0; k < 2; k++) i16[r * 8 + 6 + k] = Math.round((clamp(mesh.uv[i * 2 + k], -4, 4) / 4) * 32767);
    }
    tris += idx.length / 3;
    return {
      group,
      material,
      vertices: used,
      indices: idx.length,
      v: push(MeshoptEncoder.encodeVertexBuffer(new Uint8Array(buf), used, 16)),
      i: push(MeshoptEncoder.encodeIndexBuffer(new Uint8Array(idx.buffer, idx.byteOffset, idx.byteLength), idx.length, 4)),
    };
  });
  const head = new TextEncoder().encode(JSON.stringify(meta));
  const out = new Uint8Array(4 + head.length + offset);
  new DataView(out.buffer).setUint32(0, head.length, true);
  out.set(head, 4);
  let o = 4 + head.length;
  for (const c of chunks) {
    out.set(c, o);
    o += c.length;
  }
  mkdirSync('public', { recursive: true });
  writeFileSync(file, out);
  console.log(file, `${Math.round(out.length / 1024)} KB`, `${Math.round(tris / 1000)}k triangles`);
}
pack('public/shoe.bin', { rest: 0.5, thread: 1, foam: 0.35, rubber: 0.4, lace: 1 }, 0.0009);
pack('public/shoe-lite.bin', { rest: 0.16, thread: 0.45, foam: 0.12, rubber: 0.14, lace: 0.4, eyelet: 0.3 }, 0.004);
