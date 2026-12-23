import {
  Box3, BoxGeometry, BufferGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide, Euler, GLSL3, Group, HalfFloatType, LinearFilter, Mesh, MeshStandardMaterial,
  NearestFilter, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Quaternion, SRGBColorSpace, Scene, ShaderMaterial, ShadowMaterial, Texture, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import { ShoePart, loadShoe } from '../shoe/load';
import { ColorwayId, MODELS, ModelId, modelOf } from '../models';
import { ShoeMaterials, makeMaterials } from '../shoe/materials';
import { makeComposite } from './composite';
import { inkMaterial, inkUniforms } from './ink';
import { Look, Pose, at, ease, energyAt, moveAt, packAt, poseAt, slashAt, wordFor, worldOf } from './story';
import { NOTES } from './notes';
import { makeStudio } from './studio';

const LEVELS: Record<ShoePart['group'], [number, number]> = {
  // how far each layer travels when the shoe comes apart: up, and a little out of step
  lace: [1.5, 0.1], tongue: [1.5, 0.1], overlay: [0.98, -0.12], blade: [0.98, -0.12], upper: [0.2, 0.1], insole: [-0.12, -0.1], midsole: [-0.62, 0.1], outsole: [-1.02, -0.1],
};

const damp = (a: number, b: number, k: number, dt: number) => a + (b - a) * (1 - Math.exp(-k * dt));
const FOV = 24;
const floorShader = (body: string) => ({
  glslVersion: GLSL3,
  transparent: true,
  depthWrite: false,
  vertexShader: `out vec2 p; void main() { vec4 w = modelMatrix * vec4(position, 1.); p = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: body,
});

export type Ways = Record<ModelId, ColorwayId>;
/** The shoe being tried on, and the colour every shoe is wearing. */
interface Outfit {
  model: ModelId;
  ways: Ways;
}

export class Stage {
  /** Written by the page. */
  input = {
    t: 0, peel: 0, pointer: [0, 0] as [number, number], still: false,
    /** Nothing moves unless it is told to. For tests and printed stills. */
    steady: false,
    /** Seconds into the packing scene, or null when nobody is checking out. */
    pack: null as number | null,
    /** The pair being packed. */
    parcel: { model: 'shift', way: '01' } as { model: ModelId; way: ColorwayId },
  };
  /** Read by the page: where each note's anchor sits, in CSS pixels. */
  anchors = NOTES.map(() => [0, 0] as [number, number]);
  pose!: Pose;
  /** Set while the box has been kicked loose and physics is carrying it. */
  loose: { p: number[]; q: number[]; mid: number } | null = null;

  private scene = new Scene();
  private inkScene = new Scene();
  private postScene = new Scene();
  private postCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private cam = new PerspectiveCamera(FOV, 1, 0.1, 60);
  private post = makeComposite();
  private mats: ShoeMaterials;
  private realRT = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 });
  private realRT2 = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 });
  private inkRT = new WebGLRenderTarget(4, 4, { type: HalfFloatType, count: 3, minFilter: NearestFilter, magFilter: LinearFilter });
  private printRT = new WebGLRenderTarget(1024, 512, { generateMipmaps: true });
  private shoe = new Group();
  private inkShoe = new Group();
  private bodies = new Map<ModelId, { shoe: Group; ink: Group; layers: Map<string, Group[]> }>();
  private layers = new Map<string, Group[]>();
  private tissue: Group[] = [];
  private tape: Mesh[] = [];
  private box = new Group();
  private lid = new Group();
  private key = new DirectionalLight('#fff1df', 2.4);
  private cast = new ShadowMaterial({ opacity: 0.2 });
  private blob = { uShade: { value: 1 }, uSpread: { value: 1 } };
  private print = { tPrint: { value: this.printRT.texture }, uOn: { value: 0 }, uWalk: { value: 0 } };
  private words = new Map<string, Texture>();
  private w = 1;
  private h = 1;
  private dpr = 1;
  private born = -1;
  private sweep: { from: Outfit; to: Outfit; k: number } | null = null;
  private worn: Outfit = { model: 'shift', ways: Object.fromEntries(MODELS.map((m) => [m.id, '01'])) as Ways };
  private shake = 0;
  private clock = 0;
  private lastT = 0;
  private speed = 0;
  private lastScene = '';
  private cutter: ShaderMaterial | null = null;
  private peel = 0;
  private lean = [0, 0];
  private spin = 0;
  private spinTo = 0;
  private last = '';
  private lastShadow = '';

  constructor(private gl: WebGLRenderer, private lite: boolean) {
    gl.autoClear = false;
    gl.setClearColor(0x000000, 0);
    gl.shadowMap.enabled = true;
    gl.shadowMap.autoUpdate = false;
    this.mats = makeMaterials(lite);
    this.realRT.samples = this.realRT2.samples = lite ? 2 : 4;
    this.scene.environment = makeStudio(gl);
    this.scene.environmentIntensity = 0.95;
    this.key.position.set(-2.6, 5.4, 3.6);
    this.key.castShadow = true;
    this.key.shadow.mapSize.setScalar(lite ? 1024 : 2048);
    Object.assign(this.key.shadow.camera, { left: -2.9, right: 2.9, top: 3.4, bottom: -2.4, near: 0.5, far: 14 });
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.014;
    this.key.shadow.radius = 5;
    this.scene.add(this.key, this.shoe, this.box);
    this.inkScene.add(this.inkShoe);

    const plane = new PlaneGeometry(14, 14).rotateX(-Math.PI / 2);
    const ground = new Mesh(plane, this.cast);
    ground.receiveShadow = true;
    const shade = `precision highp float; in vec2 p; uniform float uShade, uSpread;
      float blob(vec2 q) { q = vec2((q.x - .02) / 1.62, q.y / .56) / uSpread; return exp(-pow(dot(q, q), 1.5) * 1.5) * uShade; }`;
    const contact = new Mesh(plane, new ShaderMaterial({ ...floorShader(`${shade} out vec4 o; void main() { o = vec4(0., 0., 0., blob(p) * .62); }`), uniforms: this.blob }));
    contact.position.y = 0.002;
    const mark = new Mesh(
      plane,
      new ShaderMaterial({
        ...floorShader(`precision highp float; in vec2 p; out vec4 o; uniform sampler2D tPrint; uniform float uOn, uWalk;
          float foot(vec2 q) { vec2 u = q / vec2(3.8, 1.9) + .5; return min(u.x, u.y) < 0. || max(u.x, u.y) > 1. ? 0. : texture(tPrint, u).r; }
          void main() {
            float a = foot(p) * uOn;
            // Somebody walks past behind it, one foot after the other.
            for (int i = 0; i < 9; i++) {
              float f = float(i), side = mod(f, 2.) * 2. - 1.;
              vec2 q = (p - vec2(8.2 - f * 2.05, -3.7 + side * .62)) * 1.25;
              q.y *= side;
              a = max(a, foot(q) * step(f + 1., uWalk * 9.) * .8);
            }
            o = vec4(.05, .05, .055, a * .94);
          }`),
        uniforms: this.print,
      }),
    );
    mark.position.y = 0.004;
    ground.renderOrder = -3;
    contact.renderOrder = -2;
    mark.renderOrder = -1;
    this.scene.add(ground, contact, mark);

    const inkFloor = inkMaterial(0, 0);
    inkFloor.vertexShader = inkFloor.vertexShader.replace('vObj = position;', 'vObj = (modelMatrix * vec4(position, 1.)).xyz;');
    inkFloor.fragmentShader = inkFloor.fragmentShader
      .replace('uniform vec3 uLight;', 'uniform vec3 uLight; uniform float uShade2, uSpread;')
      .replace(/void main\(\) \{[\s\S]*$/, `void main() {
        vec2 q = vec2((vObj.x - .12) / 1.95, (vObj.z + .1) / .8) / uSpread;
        float dark = exp(-pow(dot(q, q), 1.6) * 1.1) * .8 * uShade2;
        oInk = vec4(max(hatch(vObj.xz, .28, dark), hatch(vObj.xz, -.1, dark * dark) * .9), .55, 0., 0.);
        oData = vec4(0.);
        oFlat = vec4(0.);
      }`);
    Object.assign(inkFloor.uniforms, { uShade2: this.blob.uShade, uSpread: this.blob.uSpread });
    inkFloor.depthWrite = false;
    const f = new Mesh(plane, inkFloor);
    f.renderOrder = -1;
    this.inkScene.add(f);

    const tri = new BufferGeometry().copy(new PlaneGeometry(2, 2));
    const quad = new Mesh(tri, this.post);
    quad.frustumCulled = false;
    this.postScene.add(quad);
    this.makeBox();
  }

  async load() {
    await Promise.all([this.fetchModel('shift'), document.fonts.load('italic 900 200px "Anybody Variable"', 'OFFSTEP')]);
    this.mats.dress('shift', '01');
  }

  private pending = new Map<ModelId, Promise<void>>();
  /** Brings a shoe into the studio. Each one loads the first time somebody asks for it. */
  fetchModel(id: ModelId) {
    let p = this.pending.get(id);
    if (!p) {
      p = this.build(id).catch((e) => {
        // The stage asks again on every frame, so a failed shoe is left alone for a while.
        setTimeout(() => this.pending.delete(id), 5000);
        throw e;
      });
      this.pending.set(id, p);
    }
    return p;
  }

  private async build(id: ModelId) {
    const parts = await loadShoe(`${import.meta.env.BASE_URL}shoes/${id}${this.lite ? '-lite' : ''}.bin`);
    const body = { shoe: new Group(), ink: new Group(), layers: new Map<string, Group[]>() };
    body.shoe.visible = body.ink.visible = false;
    const shades: Record<string, number> = {
      knit: 0.62, canvas: 0.2, suede: 0.78, synthetic: 0.3, accent: 0.16, tpu: 0.02, foam: 0.02, rubber: 0.85, lace: 0.7, webbing: 0.7, lining: 0.8, tongue: 0.6, insole: 0.2, thread: 0, eyelet: 0,
    };
    parts.forEach((p, i) => {
      const slot = (root: Group) => {
        let g = root.children.find((c) => c.name === p.group) as Group;
        if (!g) {
          g = new Group();
          g.name = p.group;
          root.add(g);
          body.layers.set(p.group, [...(body.layers.get(p.group) ?? []), g]);
        }
        return g;
      };
      const m = new Mesh(p.geometry, this.mats.get(p.material));
      m.castShadow = p.material !== 'thread';
      m.receiveShadow = true;
      slot(body.shoe).add(m);
      slot(body.ink).add(new Mesh(p.geometry, inkMaterial(i + 1, shades[p.material], { ...this.mats.flat(p.material), ...this.mats.cut })));
      if (p.group === 'outsole' && id === 'shift') this.stampPrint(p.geometry);
    });
    this.shoe.add(body.shoe);
    this.inkShoe.add(body.ink);
    this.bodies.set(id, body);
  }

  /** Puts one shoe on the stand and the others away. */
  private show(id: ModelId) {
    // A shoe that is still on its way leaves the stand empty for a moment.
    if (!this.bodies.has(id)) void this.fetchModel(id).catch(() => {});
    for (const [k, b] of this.bodies) b.shoe.visible = b.ink.visible = k === id;
    this.layers = this.bodies.get(id)?.layers ?? new Map();
  }

  /** Reads the real outsole from below, so the footprint is the shoe's own. */
  private stampPrint(geometry: BufferGeometry) {
    const s = new Scene();
    s.add(
      new Mesh(
        geometry,
        new ShaderMaterial({
          side: DoubleSide,
          vertexShader: `varying float y; void main() { float t = (1.5 - position.x) / 3.; float heel = max(0., 1. - t / .16), toe = max(0., (t - .72) / .28); y = position.y - .17 * heel * heel - .22 * toe * toe; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
          fragmentShader: `varying float y; void main() { gl_FragColor = vec4(vec3(smoothstep(.055, .035, y)), 1.); }`,
        }),
      ),
    );
    const c = new OrthographicCamera(-1.9, 1.9, 0.95, -0.95, 0, 4);
    c.up.set(0, 0, 1);
    c.position.set(0, -2, 0);
    c.lookAt(0, 0, 0);
    this.gl.setRenderTarget(this.printRT);
    this.gl.clear();
    this.gl.render(s, c);
    this.gl.setRenderTarget(null);
  }

  private labels: ((code: string) => void)[] = [];
  private named: ModelId = 'shift';
  /** Prints the shoe's name on its box. */
  private nameBox(id: ModelId) {
    if (id === this.named) return;
    this.named = id;
    this.labels.forEach((f) => f(modelOf(id).code));
  }

  private makeBox() {
    const W = 3.9, H = 1.55, D = 1.85, w = 0.035;
    const card = new MeshStandardMaterial({ color: '#17171a', roughness: 0.78 });
    const inside = new MeshStandardMaterial({ color: '#e9e0d0', roughness: 0.95 });
    const label = (text: string, aspect: number) => {
      let sub = 'SHIFT-01';
      const c = document.createElement('canvas');
      c.width = 1536;
      c.height = Math.round(1536 / aspect);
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
        g.fillText(sub, c.width * 0.04, c.height * 0.932);
      };
      paint();
      const t = new CanvasTexture(c);
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = 8;
      Promise.all([document.fonts.load('italic 900 200px "Anybody Variable"'), document.fonts.load('700 40px "Schibsted Grotesk Variable"')]).then(() => {
        paint();
        t.needsUpdate = true;
        this.last = '';
      });
      this.labels.push((code) => {
        sub = code;
        paint();
        t.needsUpdate = true;
      });
      return new MeshStandardMaterial({ map: t, roughness: 0.72 });
    };
    const wall = (sx: number, sy: number, sz: number, x: number, y: number, z: number, into: Group, mat: MeshStandardMaterial | MeshStandardMaterial[]) => {
      const m = new Mesh(new BoxGeometry(sx, sy, sz), mat);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      into.add(m);
    };
    const front = label('OFFSTEP', W / H);
    wall(W, w, D, 0, w / 2, 0, this.box, [card, card, inside, card, card, card]);
    wall(W, H, w, 0, H / 2, D / 2, this.box, [card, card, card, card, front, inside]);
    wall(W, H, w, 0, H / 2, -D / 2, this.box, [card, card, card, card, inside, card]);
    wall(w, H, D, -W / 2, H / 2, 0, this.box, [inside, card, card, card, card, card]);
    wall(w, H, D, W / 2, H / 2, 0, this.box, [card, inside, card, card, card, card]);
    // The lid swings on its back edge.
    const L = this.lid;
    L.position.set(0, H + 0.01, -D / 2 - 0.02);
    const top = label('MOVE DIFFERENT', W / D);
    wall(W + 0.1, w, D + 0.1, 0, 0.02, D / 2, L, [card, card, top, inside, card, card]);
    wall(W + 0.1, 0.34, w, 0, -0.15, D + 0.05, L, card);
    wall(w, 0.34, D + 0.1, -W / 2 - 0.05, -0.15, D / 2, L, card);
    wall(w, 0.34, D + 0.1, W / 2 + 0.05, -0.15, D / 2, L, card);
    this.box.add(L);
    // Tissue flaps, front and back, waiting to be folded over.
    const thin = new MeshStandardMaterial({ color: '#f6efe2', roughness: 1, side: DoubleSide });
    for (const s of [1, -1]) {
      const flap = new Group();
      const sheet = new Mesh(new PlaneGeometry(W - 0.12, D * 0.56).rotateX(-Math.PI / 2).translate(0, 0, (-s * D * 0.56) / 2), thin);
      sheet.castShadow = sheet.receiveShadow = true;
      flap.add(sheet);
      flap.position.set(0, H * 0.94 + (s > 0 ? 0.012 : 0), (s * (D - 0.09)) / 2);
      this.box.add(flap);
      this.tissue.push(flap);
    }
    // One strip of tape: over the lid, then down the front.
    const sticky = new MeshStandardMaterial({ color: '#ff5a1c', roughness: 0.45 });
    const over = new Mesh(new BoxGeometry(0.36, 0.012, D + 0.16).translate(0, 0, (D + 0.16) / 2), sticky);
    over.position.set(1.66, 0.045, -0.03);
    const down = new Mesh(new BoxGeometry(0.36, 0.86, 0.012).translate(0, -0.43, 0), sticky);
    down.position.set(1.66, 0.05, D + 0.125);
    L.add(over, down);
    this.tape = [over, down];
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
    const paper = new Mesh(tissue.toNonIndexed(), new MeshStandardMaterial({ color: '#f1eadd', roughness: 1, side: DoubleSide, flatShading: true }));
    paper.receiveShadow = true;
    this.box.add(paper);
    this.box.visible = false;
  }

  private word(text: string) {
    let t = this.words.get(text);
    if (!t) {
      const c = document.createElement('canvas');
      c.width = this.lite ? 1024 : 2048;
      c.height = c.width / 4;
      const g = c.getContext('2d')!;
      const set = (px: number) => {
        g.font = `italic 900 ${px}px "Anybody Variable"`;
        g.fontStretch = 'ultra-expanded';
      };
      set(100);
      const size = Math.min((c.width * 0.95 * 100) / g.measureText(text).width, c.height * 0.98);
      set(size);
      g.fillStyle = '#fff';
      g.textBaseline = 'alphabetic';
      // One letter is always out of step.
      let x = (c.width - g.measureText(text).width) / 2;
      const odd = text === 'OFFSTEP' ? 2 : 1;
      [...text].forEach((ch, i) => {
        g.fillText(ch, x, c.height * 0.5 + size * 0.36 - (i === odd ? size * 0.09 : 0));
        x += g.measureText(ch).width;
      });
      t = new CanvasTexture(c);
      t.anisotropy = 4;
      this.words.set(text, t);
    }
    return t;
  }

  resize(w: number, h: number, dpr: number) {
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    const W = Math.round(w * dpr);
    const H = Math.round(h * dpr);
    this.realRT.setSize(W, H);
    this.realRT2.setSize(W, H);
    this.inkRT.setSize(W, H);
    this.post.uniforms.uRes.value.set(W, H);
    this.post.uniforms.uDpr.value = dpr;
    this.mats.cut.uRes.value.set(W, H);
    inkUniforms.uGap.value = 6.4 * dpr;
    this.last = '';
  }

  /** Begins drawing the first sketch. */
  open() {
    this.born = performance.now();
  }

  /** Dresses the shoes. What changed on the stage in front of you is swept on by the slash. */
  async wear(model: ModelId, ways: Ways, instant = false) {
    const to: Outfit = { model, ways };
    this.wanted = to;
    if (!this.bodies.has(model)) {
      // If it fails it still goes on the stand, which keeps asking until it arrives.
      await this.fetchModel(model).catch(() => {});
      // Somebody may have picked another shoe while this one was loading.
      if (this.wanted !== to) return;
    }
    const same = model === this.worn.model && MODELS.every((m) => ways[m.id] === this.worn.ways[m.id]);
    if (same) return;
    this.sweep = instant ? null : { from: this.sweep && this.sweep.k > 0.5 ? this.sweep.to : this.worn, to, k: 0 };
    this.worn = to;
    this.last = '';
  }
  private wanted: Outfit = this.worn;
  get outfit() {
    return this.worn.ways;
  }

  turn(by: number) {
    this.spinTo += by;
  }

  /** Fills in what a side of the slash leaves to the shoe, or to the visitor. */
  private side(l: Look, o: Outfit) {
    const model = l.model === 'mine' ? o.model : l.model;
    const way = l.way ?? o.ways[model];
    return { mode: l.mode, model, way, ...worldOf(model, way), ...(l.world ? { world: l.world, type: l.type!, pat: l.pat, ink: l.ink } : {}) };
  }

  /** Stands a shoe in its pose, with as much of its own move as the scene allows. */
  private stand(model: ModelId, p: Pose, energy: number) {
    const m = moveAt(model, this.clock);
    const e = this.input.steady || this.input.still ? 0 : energy;
    const q = new Quaternion().setFromEuler(new Euler(p.roll + m.roll * e, p.turn + this.spin + m.turn * e, p.pitch + m.pitch * e, 'YZX'));
    const pivot = new Vector3(0, 0.62, 0);
    const y = p.y + m.y * e;
    const s = m.squash * e;
    for (const g of [this.shoe, this.inkShoe]) {
      g.scale.set(1 + s * 0.5, 1 - s, 1 + s * 0.5);
      g.quaternion.copy(q);
      g.position.copy(pivot).sub(pivot.clone().applyQuaternion(q));
      g.position.y += y;
    }
    this.blob.uShade.value = p.shadow * (1 - p.apart * 0.45) * Math.max(0, 1 - y * 0.7);
    this.blob.uSpread.value = 1 + y * 0.35;
    this.shake = m.shake * e;
    this.shoe.updateMatrixWorld(true);
  }

  /** Points the camera. Tall shoes need it a step further back. */
  private aim(p: Pose, model: ModelId, packing: boolean, portrait: boolean, shape: number) {
    const aspect = this.w / this.h;
    const near = p.dist < 4;
    const fit = portrait ? Math.max(1, 0.462 / aspect) : Math.max(1, 1 / shape);
    const tall = packing ? 0 : ({ stomp: 0.3, scout: 0.16, snap: 0.1 } as Partial<Record<ModelId, number>>)[model] ?? 0;
    const dist = p.dist * (near ? 1 : fit) * (1 + tall);
    const az = p.az + this.lean[0] * 0.07;
    const el = p.el - this.lean[1] * 0.035;
    const ty = p.ty + tall * 1.4;
    const { cam } = this;
    cam.aspect = aspect;
    cam.position.set(p.tx + Math.sin(az) * Math.cos(el) * dist, ty + Math.sin(el) * dist, p.tz + Math.cos(az) * Math.cos(el) * dist);
    cam.lookAt(p.tx, ty, p.tz);
    cam.setViewOffset(this.w, this.h, -p.sx * this.h * shape, (p.sy + this.shake * 0.012) * this.h, this.w, this.h);
    cam.updateMatrixWorld();
  }

  frame(dt: number) {
    const { input, gl } = this;
    const t = input.t;
    const aspect = this.w / this.h;
    const portrait = aspect < 0.8;
    // Scenes are composed for 16:9. Other shapes keep the same proportions across the width.
    const shape = portrait ? 1 : Math.min(1.3, aspect / (16 / 9));
    const parcel = input.pack === null ? null : input.parcel;
    const packing = parcel !== null;
    const p = (this.pose = packing ? packAt(input.pack!, portrait, parcel.model === 'stomp' || parcel.model === 'scout', { ...this.pose }) : poseAt(t, portrait, this.pose));
    const alive = !input.steady && !input.still;
    if (alive) this.clock += dt;
    if (packing || t < at.buyHold - 0.4 || t > at.print + 0.2) this.spinTo = 0;
    this.spin = input.still ? this.spinTo : damp(this.spin, this.spinTo, 7, dt);
    this.lean[0] = damp(this.lean[0], input.pointer[0], 3, dt);
    this.lean[1] = damp(this.lean[1], input.pointer[1], 3, dt);
    this.speed = !alive || packing ? 0 : damp(this.speed, Math.min(1, Math.abs(t - this.lastT) / Math.max(dt, 0.004) / 1.7), 7, dt);
    if (this.speed < 0.004) this.speed = 0;
    this.lastT = t;
    const draw = this.born < 0 ? 0 : input.still ? 1 : Math.min(1, (performance.now() - this.born) / 2100);
    const energy = packing ? 0 : energyAt(t);

    // Which slash is in play: the story's, the visitor's change of shoe or colour, or the one they drag.
    const parcelLook: Look = { model: 'mine', mode: 1 };
    let { near, far, k } = packing ? { near: parcelLook, far: parcelLook, k: 0 } : slashAt(t);
    let from = packing ? { model: parcel.model, ways: { ...this.worn.ways, [parcel.model]: parcel.way } } : this.worn;
    let to = from;
    let width = 0.062 - 0.052 * ease((t - at.apart - 0.2) / 0.6) * (t < at.close + 0.5 ? 1 : 0);
    const u = this.post.uniforms;
    const reach = aspect * 0.47 + 0.17 + 0.2;
    let offset = reach - 2 * reach * k;
    if (this.sweep && !packing) {
      this.sweep.k += dt / 0.75;
      if (this.sweep.k >= 1 || (k > 0 && k < 1) || input.still) this.sweep = null;
      else {
        far = near;
        k = ease(this.sweep.k);
        from = this.sweep.from;
        offset = reach - 2 * reach * k;
      }
    }
    const peelOn = t > at.buyHold - 0.05 && t < at.print && !this.sweep && !packing;
    this.peel = peelOn ? damp(this.peel, input.peel, 9, input.still ? 9 : dt) * Math.min(1, (at.print - t) * 6) : 0;
    if (this.peel > 0.002) {
      far = near;
      near = { model: 'mine', mode: 0, world: '#ece4d6', type: '#141416' };
      const span = portrait ? aspect * 0.5 : 0.62 * Math.min(1, aspect / (16 / 9));
      offset = p.sx * 0.94 * shape - span + this.peel * span * 2 + p.sy * -0.34;
      k = 0.5;
      width = 0.011;
    }
    const a = this.side(near, from);
    const b = this.side(far, to);
    if (k <= 0) offset = 9;
    if (k >= 1) offset = -9;
    const visA = offset > -reach - 0.1;
    const visB = offset < reach + 0.1;
    // Two different shoes meet at the slash, so each side is photographed on its own.
    const pair = visA && visB && a.model !== b.model;
    const main = visA ? a : b;

    u.uLine.value.set(0.9403, -0.3403, offset, k <= 0 || k >= 1 ? 0 : width);
    u.uModeA.value = a.mode;
    u.uModeB.value = b.mode;
    const paint = (c: { value: Color }, hex: string) => c.value.set(hex).convertLinearToSRGB();
    paint(u.uWorldA, a.world);
    paint(u.uWorldB, b.world);
    paint(u.uTypeA, a.type);
    paint(u.uTypeB, b.type);
    paint(u.uInkA, a.ink ?? a.world);
    paint(u.uInkB, b.ink ?? b.world);
    u.uPatA.value.set(...(a.pat ?? [0, 0]));
    u.uPatB.value.set(...(b.pat ?? [0, 0]));
    // The slash is orange, except where orange would vanish.
    const warm = (c: string) => c === '#ff6a1e' || c === '#e8203a';
    paint(u.uSlash, this.peel > 0.002 ? '#ff6a1e' : a.mode && (warm(a.world) || warm(b.world)) && b.world !== '#ece4d6' ? '#141416' : '#ff4f12');
    this.mats.cut.uSweep.value.set(0.9403, -0.3403, offset, 1);

    // The box, the tape, the floor.
    this.cast.opacity = 0.2 * Math.max(p.shadow, p.box > 0.9 ? 1 : 0);
    this.print.uOn.value = ease((t - at.stamp - 0.25) / 0.1) * p.print;
    this.print.uWalk.value = Math.min(1, Math.max(0, (t - at.stamp - 0.15) / 0.75)) * p.print;
    this.box.visible = p.box > 0.001;
    if (!packing) this.loose = null;
    const tall = { shift: 1.12, skid: 0.92, stomp: 1.66, slip: 1.12, snap: 1.2, scout: 1.4, spike: 1.12, siesta: 0.86 }[main.model];
    this.box.scale.set(1 + p.squash * 0.5, tall * (1 - p.squash), 1 + p.squash * 0.5);
    this.tissue.forEach((g, i) => (g.rotation.x = (i ? -1 : 1) * (1 - p.fold) * (i ? 1.75 : 2.75)));
    this.tape[0].scale.z = Math.max(0.001, Math.min(1, p.tape * 1.6));
    this.tape[1].scale.y = Math.max(0.001, Math.min(1, p.tape * 2.6 - 1.6));
    this.tape.forEach((m) => (m.visible = p.tape > 0.01));
    if (this.loose) {
      this.box.quaternion.fromArray(this.loose.q);
      this.box.position.set(0, -this.loose.mid, 0).applyQuaternion(this.box.quaternion).add(new Vector3(...this.loose.p));
    } else {
      this.box.quaternion.identity();
      this.box.position.set(0, (1 - p.box) * -4.5, 0);
    }
    this.lid.rotation.x = -(1 - ease(p.lid)) * 1.95;
    this.shoe.visible = !packing || (input.pack! > 0.6 && p.fold < 0.96);
    if (packing) this.nameBox(main.model);
    this.show(main.model);
    for (const [name, groups] of this.layers) {
      const [up, over] = LEVELS[name as ShoePart['group']];
      for (const g of groups) g.position.set(over * p.apart, (up + 0.55) * p.apart, 0);
    }
    this.stand(main.model, p, energy);
    this.aim(p, main.model, packing, portrait, shape);

    // Type and construction lines.
    const wordA = packing ? '' : wordFor(near, t);
    const wordB = packing ? '' : wordFor(far, t);
    u.tWord.value = this.word(wordA || wordB || 'OFFSTEP');
    u.tWord2.value = this.word(wordB || wordA || 'OFFSTEP');
    u.uWord2.value = wordB ? 1 : 0;
    u.uWord.value.set(p.wx, p.wy, p.ww * Math.min(1, shape), p.word * (wordA || (wordB && !visA) ? 1 : 0));
    u.uDraw.value = draw < 1 ? 1 - Math.pow(1 - draw, 1.6) : 1;
    u.uGuideInk.value = p.guides * (k > 0 && k < 1 ? 1 : a.mode ? 0 : 1);
    this.project();

    // Small signs of life: the pencil line trembles, the wallpaper moves. Only the last pass redraws for these.
    const boil = alive && (a.mode !== 1 || b.mode !== 1) ? Math.floor(this.clock * 7) % 4 : 0;
    const moving = alive && [a, b].some((l) => l.pat);
    u.uSeed.value = boil * 13.7;
    u.uTime.value = moving ? this.clock : 0;
    u.uSpeed.value = this.speed;
    const scene = [
      t, draw, offset, this.spin, this.lean[0].toFixed(4), this.lean[1].toFixed(4), a.model, a.way, b.model, b.way, this.bodies.size, this.peel.toFixed(4), this.w, this.h, this.dpr, input.pack,
      alive && energy > 0.001 ? this.clock : 0,
    ].join();
    const sig = [scene, boil, moving ? this.clock : 0, this.speed].join();
    if (sig === this.last) return false;
    const fresh = this.last === '' || scene !== this.lastScene;
    this.last = sig;
    this.lastScene = scene;

    if (fresh) {
      const photograph = (side: typeof a, target: WebGLRenderTarget) => {
        const shadow = [side.model, this.shoe.position.toArray(), this.shoe.quaternion.toArray(), this.shoe.scale.y, p.apart, p.box, p.lid, p.fold, p.squash, p.tape].join();
        if (shadow !== this.lastShadow) {
          gl.shadowMap.needsUpdate = true;
          this.lastShadow = shadow;
        }
        gl.setRenderTarget(target);
        gl.clear();
        gl.render(this.scene, this.cam);
      };
      if ((visA && a.mode === 1) || (visB && b.mode === 1)) {
        this.mats.dress(main.model, pair ? main.way : a.way, pair ? main.way : b.model === main.model ? b.way : main.way);
        photograph(main, this.realRT);
      } else this.mats.dress(main.model, a.way, b.model === main.model ? b.way : a.way);
      if ((visA && a.mode !== 1) || (visB && b.mode !== 1)) {
        gl.setRenderTarget(this.inkRT);
        gl.clear();
        gl.render(this.inkScene, this.cam);
      }
      if (pair) {
        this.show(b.model);
        this.stand(b.model, p, energy);
        this.aim(p, b.model, packing, portrait, shape);
        this.mats.dress(b.model, b.way, b.way);
        photograph(b, this.realRT2);
      }
    }
    u.tReal.value = this.realRT.texture;
    u.tReal2.value = (pair ? this.realRT2 : this.realRT).texture;
    u.tInk.value = this.inkRT.textures[0];
    u.tData.value = this.inkRT.textures[1];
    u.tFlat.value = this.inkRT.textures[2];
    gl.setRenderTarget(null);
    gl.render(this.postScene, this.postCam);
    return true;
  }

  private project() {
    const v = new Vector3();
    const aspect = this.w / this.h;
    NOTES.forEach((n, i) => {
      const g = this.layers.get(n.group)?.[0];
      if (!g) return;
      v.set(...n.at).add(g.position).applyMatrix4(this.shoe.matrixWorld).project(this.cam);
      this.anchors[i] = [(v.x * 0.5 + 0.5) * this.w, (0.5 - v.y * 0.5) * this.h];
    });
    // The drawing's construction lines frame the shoe as it is seen.
    const b = new Box3(new Vector3(-1.62, 0, -0.55), new Vector3(1.66, 1.62, 0.55));
    let x0 = 9, y0 = 9, x1 = -9, y1 = -9;
    for (let i = 0; i < 8; i++) {
      v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? 0.3 : -0.3).applyMatrix4(this.shoe.matrixWorld).project(this.cam);
      x0 = Math.min(x0, v.x * 0.5 * aspect);
      x1 = Math.max(x1, v.x * 0.5 * aspect);
      y0 = Math.min(y0, v.y * 0.5);
      y1 = Math.max(y1, v.y * 0.5);
    }
    this.post.uniforms.uGuides.value.set(x0, y0, x1, y1);
  }

  /** Draws every kind of frame once behind the loader, so nothing stutters on first sight. */
  async warm() {
    const keep = this.input.t;
    // One step at a time, so the opening keeps marching while this happens behind it.
    const breathe = () => new Promise((r) => setTimeout(r, 30));
    this.show('shift');
    // Every shader is handed to the graphics driver at once, and it works on them in the background.
    const { gl } = this;
    const jobs: Promise<unknown>[] = [];
    for (const [target, scene, cam] of [[this.realRT, this.scene, this.cam], [this.inkRT, this.inkScene, this.cam], [null, this.postScene, this.postCam]] as const) {
      gl.setRenderTarget(target);
      jobs.push(gl.compileAsync(scene, cam));
      gl.setRenderTarget(null);
      await breathe();
    }
    await Promise.all(jobs).catch(() => {});
    for (const w of ['OFFSTEP', 'YOURS']) {
      this.gl.initTexture(this.word(w));
      await breathe();
    }
    for (const t of [at.cut + 0.6, at.apartHold + 0.2, at.mesh, at.tpu, at.soleHold, at.line - 0.2, at.print + 0.4, at.end]) {
      this.input.t = t;
      this.last = '';
      this.frame(0);
      await breathe();
    }
    this.input.pack = 2.4;
    this.last = '';
    this.frame(0);
    this.input.pack = null;
    this.input.t = keep;
    this.last = '';
  }

  /** The outsole's print as white on nothing. For tools/stills.mjs. */
  footprint() {
    const { width: w, height: h } = this.printRT;
    const px = new Uint8Array(w * h * 4);
    this.gl.readRenderTargetPixels(this.printRT, 0, 0, w, h, px);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    const d = g.createImageData(w, h);
    for (let i = 0; i < w * h; i++) d.data.set([255, 255, 255, px[i * 4]], i * 4);
    g.putImageData(d, 0, 0);
    return c.toDataURL('image/webp', 0.9);
  }

  /** Cuts the current shoe out as a printed sticker. For tools/stills.mjs. */
  sticker(model: ModelId, way: ColorwayId, pose: Partial<Pose>, seed: number) {
    const u = this.post.uniforms;
    const p = { ...poseAt(0, false), ...pose };
    this.input.t = 0;
    this.last = '';
    this.frame(0);
    this.show(model);
    this.mats.dress(model, way);
    const q = new Quaternion().setFromEuler(new Euler(p.roll, p.turn, p.pitch, 'YZX'));
    const pivot = new Vector3(0, 0.62, 0);
    this.inkShoe.quaternion.copy(q);
    this.inkShoe.position.copy(pivot).sub(pivot.clone().applyQuaternion(q));
    this.cam.clearViewOffset();
    this.cam.position.set(p.tx + Math.sin(p.az) * Math.cos(p.el) * p.dist, p.ty + Math.sin(p.el) * p.dist, Math.cos(p.az) * Math.cos(p.el) * p.dist);
    this.cam.lookAt(p.tx, p.ty, 0);
    this.cam.updateMatrixWorld();
    const { gl } = this;
    gl.setRenderTarget(this.inkRT);
    gl.clear();
    gl.render(this.inkScene, this.cam);
    const post = (this.cutter ??= makeComposite(true));
    Object.assign(post.uniforms, u);
    (this.postScene.children[0] as Mesh).material = post;
    u.uSeed.value = seed;
    gl.setRenderTarget(null);
    gl.clear();
    gl.render(this.postScene, this.postCam);
    (this.postScene.children[0] as Mesh).material = this.post;
  }

  redraw() {
    this.last = '';
    this.lastShadow = '';
  }
}
