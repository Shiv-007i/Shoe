import { BufferAttribute, BufferGeometry } from 'three';
import { MeshoptDecoder } from 'meshoptimizer/decoder';

export interface ShoePart {
  group: 'upper' | 'overlay' | 'blade' | 'tongue' | 'lace' | 'insole' | 'midsole' | 'outsole';
  material: string;
  geometry: BufferGeometry;
}

/** Decodes the shoe written by tools/shoe/build.ts. */
export async function loadShoe(url: string): Promise<ShoePart[]> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`The shoe did not load (${res.status})`);
  const [file] = await Promise.all([res.arrayBuffer(), MeshoptDecoder.ready]);
  const head = new DataView(file).getUint32(0, true);
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, head)));
  const body = new Uint8Array(file, 4 + head);
  return meta.map((m: { group: ShoePart['group']; material: string; vertices: number; indices: number; v: number[]; i: number[] }) => {
    const raw = new Uint8Array(m.vertices * 16);
    MeshoptDecoder.decodeVertexBuffer(raw, m.vertices, 16, body.subarray(m.v[0], m.v[0] + m.v[1]));
    const index = new Uint32Array(m.indices);
    MeshoptDecoder.decodeIndexBuffer(new Uint8Array(index.buffer), m.indices, 4, body.subarray(m.i[0], m.i[0] + m.i[1]));
    const a = new Int16Array(raw.buffer);
    const b = new Int8Array(raw.buffer);
    const pos = new Float32Array(m.vertices * 3);
    const nor = new Int8Array(m.vertices * 4);
    const uv = new Float32Array(m.vertices * 2);
    const tone = new Float32Array(m.vertices);
    for (let i = 0; i < m.vertices; i++) {
      for (let k = 0; k < 3; k++) {
        pos[i * 3 + k] = (a[i * 8 + k] / 32767) * 2;
        nor[i * 4 + k] = b[i * 16 + 8 + k];
      }
      tone[i] = a[i * 8 + 3] / 32767;
      uv[i * 2] = (a[i * 8 + 6] / 32767) * 4;
      uv[i * 2 + 1] = (a[i * 8 + 7] / 32767) * 4;
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(pos, 3));
    geometry.setAttribute('normal', new BufferAttribute(nor, 4, true));
    geometry.setAttribute('uv', new BufferAttribute(uv, 2));
    geometry.setAttribute('tone', new BufferAttribute(tone, 1));
    geometry.setIndex(new BufferAttribute(index, 1));
    geometry.computeBoundingSphere();
    return { group: m.group, material: m.material, geometry };
  });
}
