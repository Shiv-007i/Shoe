/** Builds every OFFSTEP shoe from nothing but numbers: npm run shoe, or npm run shoe -- skid */
import { mkdirSync, writeFileSync } from 'node:fs';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import type { Part } from './kit';
import { V3, clamp, cross, dot, sub } from './math';
import { builders } from './models';

await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const SCALE = 3; // positions are stored as 16-bit fractions of +-3 units
function pack(parts: Part[], file: string, keep: Record<string, number>, error: number) {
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
  writeFileSync(file, out);
  console.log(file, `${Math.round(out.length / 1024)} KB`, `${Math.round(tris / 1000)}k triangles`);
}
mkdirSync('public/shoes', { recursive: true });
const only = process.argv.slice(2);
for (const [id, make] of Object.entries(builders)) {
  if (only.length && !only.includes(id)) continue;
  const parts = make();
  pack(parts, `public/shoes/${id}.bin`, { rest: 0.5, thread: 1, foam: 0.35, rubber: 0.4, lace: 1 }, 0.0009);
  pack(parts, `public/shoes/${id}-lite.bin`, { rest: 0.16, thread: 0.45, foam: 0.12, rubber: 0.14, lace: 0.4, eyelet: 0.3 }, 0.004);
}
