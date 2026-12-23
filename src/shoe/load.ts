import { BufferAttribute, BufferGeometry } from 'three';
import type { RawPart } from './decode.worker';

export interface ShoePart {
  group: 'upper' | 'overlay' | 'blade' | 'tongue' | 'lace' | 'insole' | 'midsole' | 'outsole';
  material: string;
  geometry: BufferGeometry;
}

let worker: Worker | null = null;
let count = 0;
const waiting = new Map<number, { done: (p: RawPart[]) => void; fail: (e: Error) => void }>();
function start() {
  const w = new Worker(new URL('./decode.worker.ts', import.meta.url), { type: 'module' });
  w.onmessage = ({ data }: MessageEvent<{ id: number; parts?: RawPart[]; error?: string }>) => {
    const job = waiting.get(data.id);
    waiting.delete(data.id);
    if (data.parts) job?.done(data.parts);
    else job?.fail(new Error(data.error));
  };
  w.onerror = () => {
    waiting.forEach((j) => j.fail(new Error('The shoe unpacker did not start')));
    waiting.clear();
    worker = null;
  };
  return w;
}

export async function loadShoe(url: string): Promise<ShoePart[]> {
  worker ??= start();
  const id = count++;
  const parts = await new Promise<RawPart[]>((done, fail) => {
    waiting.set(id, { done, fail });
    worker!.postMessage({ id, url: new URL(url, location.href).href });
  });
  return parts.map((p) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(p.pos, 3));
    geometry.setAttribute('normal', new BufferAttribute(p.nor, 4, true));
    geometry.setAttribute('uv', new BufferAttribute(p.uv, 2));
    geometry.setAttribute('tone', new BufferAttribute(p.tone, 1));
    geometry.setIndex(new BufferAttribute(p.index, 1));
    geometry.computeBoundingSphere();
    return { group: p.group as ShoePart['group'], material: p.material, geometry };
  });
}
