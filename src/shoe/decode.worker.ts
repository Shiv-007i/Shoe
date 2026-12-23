import { MeshoptDecoder } from 'meshoptimizer/decoder';

/** One part of a shoe, ready for the graphics card. */
export interface RawPart {
  group: string;
  material: string;
  pos: Float32Array;
  nor: Int8Array;
  uv: Float32Array;
  tone: Float32Array;
  index: Uint32Array;
}

/** Unpacks the shoes written by tools/shoe/build.ts, away from the page so nothing stutters. */
self.onmessage = async ({ data: { id, url } }: MessageEvent<{ id: number; url: string }>) => {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`The shoe did not load (${res.status})`);
    const [file] = await Promise.all([res.arrayBuffer(), MeshoptDecoder.ready]);
    const head = new DataView(file).getUint32(0, true);
    const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, head)));
    const body = new Uint8Array(file, 4 + head);
    const parts: RawPart[] = meta.map((m: { group: string; material: string; vertices: number; indices: number; v: number[]; i: number[] }) => {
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
          pos[i * 3 + k] = (a[i * 8 + k] / 32767) * 3;
          nor[i * 4 + k] = b[i * 16 + 8 + k];
        }
        tone[i] = a[i * 8 + 3] / 32767;
        uv[i * 2] = (a[i * 8 + 6] / 32767) * 4;
        uv[i * 2 + 1] = (a[i * 8 + 7] / 32767) * 4;
      }
      return { group: m.group, material: m.material, pos, nor, uv, tone, index };
    });
    postMessage({ id, parts }, { transfer: parts.flatMap((p) => [p.pos.buffer, p.nor.buffer, p.uv.buffer, p.tone.buffer, p.index.buffer]) });
  } catch (e) {
    postMessage({ id, error: e instanceof Error ? e.message : String(e) });
  }
};
