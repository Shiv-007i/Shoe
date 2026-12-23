import {
  BoxGeometry, CanvasTexture, DoubleSide, Euler, Group, Mesh, MeshStandardMaterial, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3,
} from 'three';
import { ColorwayId, ModelId, modelOf } from '../models';
import { ShoeMaterials, makeMaterials } from '../shoe/materials';
import { LOAD, Look, PACK, Pose, TURN, boxAt, ease, packCam, packPlan, startOf } from './story';

/** One pair in one box. */
export interface Parcel {
  model: ModelId;
  way: ColorwayId;
}
/** Where a box is once physics has hold of it. */
export type Loose = { p: number[]; q: number[] }[];

const W = 3.9, H = 1.55, D = 1.85, w = 0.035;
/** How high each shoe needs its box to be. */
const HIGH: Record<ModelId, number> = { shift: 1.12, skid: 0.92, stomp: 1.66, slip: 1.12, snap: 1.2, scout: 1.4, spike: 1.12, siesta: 0.86 };

/** An open box, and the shoe that goes into it. There are four, used again and again. */
interface Bench {
  root: Group;
  box: Group;
  lid: Group;
  flaps: Group[];
  tape: Mesh[];
  mats: ShoeMaterials;
  shoes: Map<ModelId, Group>;
  front: Mesh;
  top: Mesh;
  holds: Parcel | null;
}

/** Packs a whole order: up to four boxes at a time, and every finished one jumps onto the pile. */
export class Packing {
  root = new Group();
  /** The finished boxes, for the camera and for physics: centre, height. */
  pile: { x: number; y: number; z: number; h: number }[] = [];
  private parcels: Parcel[] = [];
  private portrait = false;
  private benches: Bench[] = [];
  private done: Group[] = [];
  private card = new MeshStandardMaterial({ color: '#17171a', roughness: 0.78 });
  private inside = new MeshStandardMaterial({ color: '#e9e0d0', roughness: 0.95 });
  private thin = new MeshStandardMaterial({ color: '#f6efe2', roughness: 1, side: DoubleSide });
  private creased = new MeshStandardMaterial({ color: '#f1eadd', roughness: 1, side: DoubleSide, flatShading: true });
  private sticky = new MeshStandardMaterial({ color: '#ff5a1c', roughness: 0.45 });
  private labels = new Map<string, MeshStandardMaterial>();

  constructor(private lite: boolean, private shoeOf: (id: ModelId) => Group | undefined, private changed: () => void) {
    this.root.visible = false;
  }

  /** The order that is about to be packed. */
  set(parcels: Parcel[]) {
    this.parcels = parcels;
    while (this.benches.length < Math.min(LOAD, parcels.length)) this.benches.push(this.makeBench());
    this.done.forEach((g) => this.root.remove(g));
    this.done = parcels.map((p) => this.makeClosed(p));
    this.stack();
  }
  /** Works out where every box ends up: columns of boxes, each as high as its shoe. */
  private stack() {
    const n = this.parcels.length;
    const columns = n < 3 ? 1 : n < 9 ? 2 : 4;
    const tops = new Array(columns).fill(0);
    const z = n === 1 ? 0 : this.portrait ? -11 : -6.5;
    this.pile = this.parcels.map(({ model }, i) => {
      const c = i % columns;
      const h = H * HIGH[model] + 0.06;
      const y = tops[c] + h / 2;
      tops[c] += h;
      // Nobody stacks boxes perfectly.
      const off = n === 1 ? 0 : 0.12 * Math.sin(i * 7.3);
      return { x: (columns === 1 ? 0 : c % 2 ? 2.05 : -2.05) + off, y, z: z - (c > 1 ? 2.1 : 0), h };
    });
  }
  /** Where a box stands while it is packed. */
  private slot(i: number): [number, number] {
    const inLoad = Math.min(LOAD, this.parcels.length - Math.floor(i / LOAD) * LOAD);
    const j = i % LOAD;
    if (!this.portrait) return [(j - (inLoad - 1) / 2) * 4.7, 0];
    const alone = j === inLoad - 1 && j % 2 === 0;
    return [alone ? 0 : j % 2 ? 2.25 : -2.25, inLoad > 2 && j < 2 ? -5.6 : 0];
  }

  /** How much bigger than one box the scene is, for the light. */
  get spread() {
    return this.parcels.length > 1 ? 4.6 : 1;
  }
  camera(s: number, portrait: boolean, out: Pose) {
    if (portrait !== this.portrait) {
      this.portrait = portrait;
      this.stack();
    }
    const tallest = Math.max(...this.pile.map((b) => b.y + b.h / 2));
    return packCam(s, this.parcels.length, portrait, { z: this.pile[0].z, high: tallest, wide: this.parcels.length > 2, tall: HIGH[this.parcels[0].model] > 1.3 }, out);
  }
  /** The world is the colour of the shoe at the front of the queue. The slash brings in the next one. */
  looks(s: number): { near: Look; far: Look; k: number } {
    const n = this.parcels.length;
    const t = s * packPlan(n).rate;
    const look = (load: number): Look => ({ ...this.parcels[Math.min(load, Math.floor((n - 1) / LOAD)) * LOAD], mode: 1 });
    const load = Math.max(0, Math.floor((t + 0.4) / TURN));
    const k = load && load <= Math.floor((n - 1) / LOAD) ? ease((t + 0.4 - load * TURN) / 0.8) : 1;
    return { near: look(Math.max(0, load - 1)), far: look(load), k };
  }

  update(s: number, loose: Loose | null) {
    const n = this.parcels.length;
    const t = s * packPlan(n).rate;
    const many = n > 1;
    this.benches.forEach((b, j) => {
      const load = Math.min(Math.floor((n - 1 - j) / LOAD), Math.max(0, Math.floor((t - startOf(j)) / TURN)));
      const i = load * LOAD + j;
      const u = t - startOf(i);
      b.root.visible = j < n && u < PACK.sealed;
      if (!b.root.visible) return;
      const parcel = this.parcels[i];
      const p = boxAt(u);
      const [x, z] = this.slot(i);
      this.fill(b, parcel);
      // One box comes up from below. A queue of them slides in from the side.
      b.root.position.set(x + (many ? (1 - p.box) * (this.portrait ? 15 : 26) : 0), many ? 0 : (1 - p.box) * -4.5, z);
      b.box.scale.set(1 + p.squash * 0.5, HIGH[parcel.model] * (1 - p.squash), 1 + p.squash * 0.5);
      b.flaps.forEach((g, k) => (g.rotation.x = (k ? -1 : 1) * (1 - p.fold) * (k ? 1.75 : 2.75)));
      b.tape[0].scale.z = Math.max(0.001, Math.min(1, p.tape * 1.6));
      b.tape[1].scale.y = Math.max(0.001, Math.min(1, p.tape * 2.6 - 1.6));
      b.tape.forEach((m) => (m.visible = p.tape > 0.01));
      b.lid.rotation.x = -(1 - ease(p.lid)) * 1.95;
      for (const [id, g] of b.shoes) {
        g.visible = id === parcel.model && u > 0.6 && p.fold < 0.96;
        g.rotation.z = p.pitch;
        g.position.set(0, 0.62, 0).sub(new Vector3(0, 0.62, 0).applyQuaternion(g.quaternion));
        // It falls into its box even while the box is still sliding to a stop.
        g.position.y += p.y;
      }
    });
    this.done.forEach((g, i) => {
      const u = t - startOf(i);
      g.visible = u >= PACK.sealed;
      if (!g.visible) return;
      const at = this.pile[i];
      if (loose) {
        g.quaternion.fromArray(loose[i].q);
        g.position.set(0, -at.h / 2, 0).applyQuaternion(g.quaternion).add(new Vector3(...loose[i].p));
        return;
      }
      const [x, z] = this.slot(i);
      const k = many ? ease((u - PACK.sealed) / PACK.hop) : 1;
      const base = at.y - at.h / 2;
      const thump = many && k === 1 ? 0.07 * Math.exp(-(u - PACK.sealed - PACK.hop) * 9) * Math.cos((u - PACK.sealed - PACK.hop) * 26) : 0;
      g.quaternion.setFromEuler(new Euler(many ? -0.5 * Math.sin(k * Math.PI) : 0, 0.06 * Math.sin(i * 4.1) * (many ? k : 0), 0));
      g.position.set(x + (at.x - x) * k, base * k + (many ? 4 * k * (1 - k) * (2.4 + base * 0.35) : 0), z + (at.z - z) * k);
      g.scale.y = 1 - thump;
    });
  }

  /** Puts the right shoe, in the right colour, and the right name on a bench. */
  private fill(b: Bench, parcel: Parcel) {
    if (!b.shoes.has(parcel.model)) {
      const from = this.shoeOf(parcel.model);
      if (from) {
        const g = new Group();
        from.traverse((o) => {
          if (!(o instanceof Mesh)) return;
          const m = new Mesh(o.geometry, b.mats.get(o.name));
          m.castShadow = o.castShadow;
          m.receiveShadow = true;
          g.add(m);
        });
        b.shoes.set(parcel.model, g);
        b.root.add(g);
      }
    }
    if (b.holds === parcel) return;
    b.holds = parcel;
    b.mats.dress(parcel.model, parcel.way);
    (b.front.material as MeshStandardMaterial[])[4] = this.label('OFFSTEP', W / H, parcel.model);
    (b.top.material as MeshStandardMaterial[])[2] = this.label('MOVE DIFFERENT', W / D, parcel.model);
  }

  /** The print on a box, with the shoe's name on the stripe. */
  private label(text: string, aspect: number, id: ModelId) {
    const key = text + id;
    const old = this.labels.get(key);
    if (old) return old;
    const c = document.createElement('canvas');
    c.width = this.lite ? 768 : 1536;
    c.height = Math.round(c.width / aspect);
    const g = c.getContext('2d')!;
    const paint = () => {
      g.fillStyle = '#17171a';
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = '#ece4d6';
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      g.font = 'italic 900 200px "Anybody Variable"';
      g.fontStretch = 'ultra-expanded';
      const s = (c.width * 0.8) / g.measureText(text).width;
      g.font = `italic 900 ${200 * s}px "Anybody Variable"`;
      g.fontStretch = 'ultra-expanded';
      g.fillText(text, c.width / 2, c.height * 0.47);
      g.fillStyle = '#ff5a1c';
      g.fillRect(0, c.height * 0.86, c.width, c.height * 0.14);
      g.fillStyle = '#17171a';
      g.font = `700 ${c.height * 0.07}px "Schibsted Grotesk Variable"`;
      g.textAlign = 'left';
      g.fillText(modelOf(id).code, c.width * 0.04, c.height * 0.932);
    };
    paint();
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    void Promise.all([document.fonts.load('italic 900 200px "Anybody Variable"'), document.fonts.load('700 40px "Schibsted Grotesk Variable"')]).then(() => {
      paint();
      t.needsUpdate = true;
      this.changed();
    });
    const m = new MeshStandardMaterial({ map: t, roughness: 0.72 });
    this.labels.set(key, m);
    return m;
  }

  private slab(size: [number, number, number], at: [number, number, number], into: Group, mat: MeshStandardMaterial | MeshStandardMaterial[]) {
    const m = new Mesh(new BoxGeometry(...size), mat);
    m.position.set(...at);
    m.castShadow = m.receiveShadow = true;
    into.add(m);
    return m;
  }

  private makeClosed({ model }: Parcel) {
    const { card } = this;
    const g = new Group();
    const h = H * HIGH[model];
    this.slab([W, h, D], [0, h / 2, 0], g, [card, card, card, card, this.label('OFFSTEP', W / H, model), card]);
    this.slab([W + 0.1, 0.34 * HIGH[model], D + 0.1], [0, h + 0.03 - 0.17 * HIGH[model], 0.03], g, [card, card, this.label('MOVE DIFFERENT', W / D, model), card, card, card]);
    this.slab([0.36, 0.012, D + 0.16], [1.66, h + 0.04, 0.035], g, this.sticky);
    this.slab([0.36, 0.86 * HIGH[model], 0.012], [1.66, h + 0.045 - 0.43 * HIGH[model], D / 2 + 0.115], g, this.sticky);
    g.visible = false;
    this.root.add(g);
    return g;
  }

  private makeBench(): Bench {
    const { card, inside } = this;
    const root = new Group();
    const box = new Group();
    root.add(box);
    this.slab([W, w, D], [0, w / 2, 0], box, [card, card, inside, card, card, card]);
    const front = this.slab([W, H, w], [0, H / 2, D / 2], box, [card, card, card, card, card, inside]);
    this.slab([W, H, w], [0, H / 2, -D / 2], box, [card, card, card, card, inside, card]);
    this.slab([w, H, D], [-W / 2, H / 2, 0], box, [inside, card, card, card, card, card]);
    this.slab([w, H, D], [W / 2, H / 2, 0], box, [card, inside, card, card, card, card]);
    // The lid swings on its back edge.
    const lid = new Group();
    lid.position.set(0, H + 0.01, -D / 2 - 0.02);
    const top = this.slab([W + 0.1, w, D + 0.1], [0, 0.02, D / 2], lid, [card, card, card, inside, card, card]);
    this.slab([W + 0.1, 0.34, w], [0, -0.15, D + 0.05], lid, card);
    this.slab([w, 0.34, D + 0.1], [-W / 2 - 0.05, -0.15, D / 2], lid, card);
    this.slab([w, 0.34, D + 0.1], [W / 2 + 0.05, -0.15, D / 2], lid, card);
    box.add(lid);
    // Tissue flaps, front and back, waiting to be folded over.
    const flaps = [1, -1].map((s) => {
      const flap = new Group();
      const sheet = new Mesh(new PlaneGeometry(W - 0.12, D * 0.56).rotateX(-Math.PI / 2).translate(0, 0, (-s * D * 0.56) / 2), this.thin);
      sheet.castShadow = sheet.receiveShadow = true;
      flap.add(sheet);
      flap.position.set(0, H * 0.94 + (s > 0 ? 0.012 : 0), (s * (D - 0.09)) / 2);
      box.add(flap);
      return flap;
    });
    // One strip of tape: over the lid, then down the front.
    const over = new Mesh(new BoxGeometry(0.36, 0.012, D + 0.16).translate(0, 0, (D + 0.16) / 2), this.sticky);
    over.position.set(1.66, 0.045, -0.03);
    const down = new Mesh(new BoxGeometry(0.36, 0.86, 0.012).translate(0, -0.43, 0), this.sticky);
    down.position.set(1.66, 0.05, D + 0.125);
    lid.add(over, down);
    // Tissue paper, creased.
    const tissue = new PlaneGeometry(W - 0.1, D - 0.1, 26, 14).rotateX(-Math.PI / 2);
    const p = tissue.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const e = Math.max(Math.abs(x) / (W / 2), Math.abs(z) / (D / 2));
      p.setY(i, 0.08 + 0.1 * Math.abs(Math.sin(x * 5.1 + z * 3.3) * Math.cos(z * 7.7 - x * 2.1)) + 0.75 * Math.pow(e, 7) * (0.75 + 0.25 * Math.sin(x * 9 + z * 11)));
    }
    tissue.computeVertexNormals();
    const paper = new Mesh(tissue.toNonIndexed(), this.creased);
    paper.receiveShadow = true;
    box.add(paper);
    root.visible = false;
    this.root.add(root);
    return { root, box, lid, flaps, tape: [over, down], mats: makeMaterials(this.lite), shoes: new Map(), front, top, holds: null };
  }
}
