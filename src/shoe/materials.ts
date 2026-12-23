import { Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshPhysicalMaterial, RepeatWrapping, Vector2, Vector4 } from 'three';

import { ColorwayId, ModelId, wayOf } from '../models';

/** Tileable heights turned into a normal map with a cavity term in alpha. */
function weave(size: number, height: (u: number, v: number) => number, strength: number) {
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = height(x / size, y / size);
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = (at(x - 1, y) - at(x + 1, y)) * strength;
      const dy = (at(x, y - 1) - at(x, y + 1)) * strength;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      data[i] = (dx / l) * 127 + 128;
      data[i + 1] = (dy / l) * 127 + 128;
      data[i + 2] = (1 / l) * 127 + 128;
      data[i + 3] = Math.max(0, Math.min(1, at(x, y))) * 255;
    }
  const t = new DataTexture(data, size, size);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

// A fixed table of chance: looking a number up is far quicker than working one out.
const CHANCE = Float32Array.from({ length: 4096 }, (_, i) => {
  const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
  return s - Math.floor(s);
});
const rnd = (x: number, y: number) => CHANCE[(x * 739 + y * 1931 + ((x * y) << 2)) & 4095];
const noise = (u: number, v: number, f: number) => {
  const x = u * f;
  const y = v * f;
  const i = Math.floor(x);
  const j = Math.floor(y);
  const a = x - i;
  const b = y - j;
  const s = a * a * (3 - 2 * a);
  const t = b * b * (3 - 2 * b);
  const q = (m: number, n: number) => rnd((i + m) % f, (j + n) % f);
  return (q(0, 0) * (1 - s) + q(1, 0) * s) * (1 - t) + (q(0, 1) * (1 - s) + q(1, 1) * s) * t;
};

/** Engineered mesh: rows of open cells with a twisted yarn between them. */
const knitHeight = (u: number, v: number) => {
  const row = Math.floor(v * 4);
  const x = (((u * 4 + (row % 2) * 0.5) % 1) + 1) % 1 - 0.5;
  const y = ((v * 4) % 1) - 0.5;
  const hole = Math.min(1, Math.max(0, (Math.abs(x) * 1.5 + Math.abs(y) * 1.25 - 0.3) * 6));
  const yarn = 0.5 + 0.5 * Math.sin((u + v) * Math.PI * 2 * 24) * Math.sin((u - v) * Math.PI * 2 * 24);
  return hole * (0.72 + 0.28 * yarn);
};
const napHeight = (u: number, v: number) => 0.45 + 0.3 * noise(u, v, 90) + 0.2 * noise(u, v, 44) + 0.12 * noise(u, v, 9);
const grainHeight = (u: number, v: number) => 0.6 + 0.24 * Math.abs(noise(u, v, 34) - 0.5) + 0.12 * noise(u, v, 70);
const foamHeight = (u: number, v: number) => 0.8 - 0.34 * Math.pow(noise(u, v, 80), 4) + 0.06 * noise(u, v, 40);
/** Ridges that wander like water over the moulded blade. */
const flowHeight = (u: number, v: number) => 0.5 + 0.5 * Math.sin((v * 5 + 0.35 * Math.sin(u * Math.PI * 2) + 0.12 * Math.sin(u * Math.PI * 6)) * Math.PI * 2);
const clothHeight = (u: number, v: number) => 0.6 + 0.3 * Math.sin(u * Math.PI * 2 * 28) * Math.sin(v * Math.PI * 2 * 28);

export interface CutUniforms {
  /** Colour sweep: line normal (xy, screen space), offset, and 1 when a sweep is running. */
  uSweep: { value: Vector4 };
  uRes: { value: Vector2 };
}

export interface ShoeMaterials {
  get(name: string): MeshPhysicalMaterial;
  /** `a` is worn on the near side of the sweep line, `b` on the far side. */
  dress(model: ModelId, a: ColorwayId, b?: ColorwayId): void;
  /** The part's plain colours, for the flat print. */
  flat(name: string): { uColA: { value: Color }; uColB: { value: Color }; uToneA: { value: Color }; uToneB: { value: Color }; uToned: { value: number } };
  cut: CutUniforms;
}

/** Every shoe is cut from the same few cloths, however many sets of colours there are. */
const makeTextures = (size: number) => ({
  knit: weave(size, knitHeight, 2.6),
  nap: weave(size, napHeight, 1.7),
  grain: weave(size, grainHeight, 1.6),
  foam: weave(size, foamHeight, 1.4),
  cloth: weave(size, clothHeight, 1.2),
  flow: weave(size, flowHeight, 9),
});
let textures: ReturnType<typeof makeTextures> | undefined;

export function makeMaterials(lite = false): ShoeMaterials {
  const maps = (textures ??= makeTextures(lite ? 256 : 512));
  const cut: CutUniforms = { uSweep: { value: new Vector4(1, 0, 0, 0) }, uRes: { value: new Vector2(1, 1) } };
  type Look = { map?: keyof typeof maps; tile?: number; bump?: number; cavity?: number; rough: number; sheen?: number; coat?: number; glow?: number; tone?: string };
  const looks: Record<string, Look> = {
    knit: { map: 'knit', tile: 5.6, bump: 1.1, cavity: 0.85, rough: 0.82, sheen: 0.35 },
    canvas: { map: 'cloth', tile: 4.6, bump: 1, cavity: 0.5, rough: 0.9, sheen: 0.4 },
    suede: { map: 'nap', tile: 3.2, bump: 0.55, cavity: 0.35, rough: 0.96, sheen: 1 },
    accent: { map: 'nap', tile: 3.2, bump: 0.5, cavity: 0.4, rough: 0.92, sheen: 0.7 },
    synthetic: { map: 'grain', tile: 2.4, bump: 0.35, cavity: 0.2, rough: 0.42, coat: 0.15 },
    tpu: { map: 'flow', tile: 2.2, bump: 0.55, cavity: 0.42, rough: 0.14, coat: 1, glow: 0.08 },
    foam: { map: 'foam', tile: 2.6, bump: 0.5, cavity: 0.25, rough: 0.74, tone: 'foamTone' },
    rubber: { map: 'grain', tile: 3, bump: 0.3, cavity: 0.2, rough: 0.55, tone: 'rubberTone' },
    lace: { map: 'cloth', tile: 4, bump: 0.9, cavity: 0.6, rough: 0.85, sheen: 0.5 },
    webbing: { map: 'cloth', tile: 3, bump: 0.8, cavity: 0.5, rough: 0.8, sheen: 0.4 },
    lining: { map: 'cloth', tile: 4, bump: 0.5, cavity: 0.4, rough: 0.92, sheen: 0.6 },
    tongue: { map: 'knit', tile: 4, bump: 0.6, cavity: 0.5, rough: 0.9, sheen: 0.4, tone: 'lining' },
    insole: { map: 'cloth', tile: 3, bump: 0.5, cavity: 0.3, rough: 0.9, sheen: 0.4 },
    thread: { rough: 0.6 },
    eyelet: { rough: 0.35 },
  };
  const made = new Map<string, { m: MeshPhysicalMaterial; u: { uB: { value: Color }; uToneA: { value: Color }; uToneB: { value: Color } }; tone?: string }>();
  for (const [name, look] of Object.entries(looks)) {
    const m = new MeshPhysicalMaterial({ roughness: look.rough, metalness: name === 'eyelet' ? 0.8 : 0, envMapIntensity: 1 });
    if (look.sheen) {
      m.sheen = look.sheen;
      m.sheenRoughness = 0.45;
    }
    if (look.coat) {
      m.clearcoat = look.coat;
      m.clearcoatRoughness = 0.18;
    }
    if (look.map) {
      m.normalMap = maps[look.map];
      m.normalScale = new Vector2(look.bump, look.bump);
    }
    const u = { uB: { value: new Color() }, uToneA: { value: new Color() }, uToneB: { value: new Color() } };
    m.defines = { ...m.defines, USE_UV: '' };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u, cut);
      const tile = (look.tile ?? 1).toFixed(2);
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float tone;\nvarying float vTone;')
        .replace('#include <uv_vertex>', `#include <uv_vertex>\nvTone = tone;${look.map ? `\nvNormalMapUv = uv * ${tile};` : ''}`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vTone;\nuniform vec3 uB, uToneA, uToneB;\nuniform vec4 uSweep;\nuniform vec2 uRes;')
        .replace(
          '#include <color_fragment>',
          `{
            vec2 q = (gl_FragCoord.xy / uRes - .5) * vec2(uRes.x / uRes.y, 1.);
            float far = uSweep.w * step(uSweep.z, dot(q, uSweep.xy));
            vec3 base = mix(diffuseColor.rgb, uB, far);
            ${look.tone ? 'base = mix(base, mix(uToneA, uToneB, far), smoothstep(.35, .65, vTone));' : ''}
            ${look.map && look.cavity ? `base *= mix(1., texture2D(normalMap, vNormalMapUv).a, ${look.cavity.toFixed(2)}) * ${(1 + look.cavity * 0.25).toFixed(2)};` : ''}
            diffuseColor.rgb = base;
          }`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          look.glow ? `totalEmissiveRadiance += diffuseColor.rgb * ${look.glow.toFixed(2)};` : '#include <emissivemap_fragment>',
        );
    };
    m.customProgramCacheKey = () => `shoe-${name}`;
    made.set(name, { m, u, tone: look.tone });
  }
  return {
    cut,
    get: (name) => made.get(name)!.m,
    flat(name) {
      const { m, u, tone } = made.get(name)!;
      return { uColA: { value: m.color }, uColB: u.uB, uToneA: u.uToneA, uToneB: u.uToneB, uToned: { value: tone ? 1 : 0 } };
    },
    dress(model, a, b = a) {
      const near = wayOf(model, a).palette;
      const far = wayOf(model, b).palette;
      for (const [name, { m, u, tone }] of made) {
        if (!near[name]) continue;
        m.color.set(near[name]);
        u.uB.value.set(far[name]);
        if (m.sheen) m.sheenColor.set(near[name]).lerp(new Color('#ffffff'), 0.08);
        if (tone) {
          u.uToneA.value.set(near[tone]);
          u.uToneB.value.set(far[tone]);
        }
      }
    },
  };
}
