import { Color, GLSL3, IUniform, ShaderMaterial, Vector3 } from 'three';

/** Shared by every pencilled part. */
export const inkUniforms = {
  uLight: { value: new Vector3(-0.45, 0.72, 0.53) },
  /** Pixels between pencil strokes. */
  uGap: { value: 7 },
};

/**
 * Draws a part twice at once: strokes that stick to its surface, and the data
 * (direction, part number, distance) the final pass turns into outlines.
 */
export function inkMaterial(id: number, shade: number, flat?: Record<string, IUniform>) {
  const none = { value: new Color() };
  const plain = flat ?? { uColA: none, uColB: none, uToneA: none, uToneB: none, uToned: { value: 0 }, uSweep: { value: null }, uRes: { value: null } };
  return new ShaderMaterial({
    glslVersion: GLSL3,
    uniforms: { ...inkUniforms, ...plain, uId: { value: id }, uShade: { value: shade } },
    vertexShader: /* glsl */ `
      in float tone;
      out vec3 vObj, vObjN, vN, vWN;
      out float vDepth, vTone;
      void main() {
        vObj = position;
        vObjN = normal;
        vN = normalMatrix * normal;
        vWN = mat3(modelMatrix) * normal;
        vTone = tone;
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      layout(location = 0) out vec4 oInk;
      layout(location = 1) out vec4 oData;
      layout(location = 2) out vec4 oFlat;
      in vec3 vObj, vObjN, vN, vWN;
      in float vDepth, vTone;
      uniform vec3 uLight;
      uniform float uGap, uId, uShade, uToned;
      uniform vec3 uColA, uColB, uToneA, uToneB;
      uniform vec4 uSweep;
      uniform vec2 uRes;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
      }
      float row(float s, float a, float freq, float dark, float aa) {
        float x = s * freq;
        float line = floor(x);
        float d = abs(fract(x) - .5) * 2.;
        float r = hash(vec2(line, uId));
        float press = noise(vec2(a * 5. + r * 40., line)) * .55 + noise(vec2(a * 19., line * 3.)) * .25;
        float w = dark * 1.05 - press * .75 - r * .12;
        return smoothstep(w + aa, w - aa, d) * step(.02, w);
      }
      // Strokes keep a steady width on screen: as the camera nears, new strokes slip in between the old.
      float hatch(vec2 p, float ang, float dark) {
        float c = cos(ang), n = sin(ang);
        float s = p.x * n + p.y * c, a = p.x * c - p.y * n;
        s += .006 * sin(a * 11. + p.x * 3.) + .012 * noise(p * 5.);
        float px = max(length(vec2(dFdx(s), dFdy(s))), 1e-6);
        float l = log2(px * uGap), f = floor(l);
        float aa = 2. / uGap;
        return mix(row(s, a, exp2(-f), dark, aa), row(s, a, exp2(-f - 1.), dark, aa), smoothstep(.2, .8, l - f));
      }
      void main() {
        vec3 n = normalize(vN), w = normalize(vWN);
        float face = gl_FrontFacing ? 1. : -1.;
        float lit = max(dot(w * face, normalize(uLight)), 0.) * .85 + .15 * (w.y * .5 + .5);
        float tone = uShade * (1. - .55 * vTone);
        float dark = clamp((1. - lit) * .66 + tone * .62 - .12, 0., 1.);
        vec3 b = pow(abs(normalize(vObjN)), vec3(6.));
        b /= b.x + b.y + b.z;
        vec2 px = vObj.zy, py = vObj.xz, pz = vObj.xy;
        float h = hatch(px, .7, dark) * b.x + hatch(py, .62, dark) * b.y + hatch(pz, .62, dark) * b.z;
        float deep = smoothstep(.5, .95, dark) * .95;
        h = max(h, (hatch(px, -.5, deep) * b.x + hatch(py, -.42, deep) * b.y + hatch(pz, -.42, deep) * b.z) * .85);
        vec2 q = (gl_FragCoord.xy / uRes - .5) * vec2(uRes.x / uRes.y, 1.);
        float far = step(uSweep.z, dot(q, uSweep.xy));
        oFlat = vec4(mix(mix(uColA, uColB, far), mix(uToneA, uToneB, far), uToned * smoothstep(.35, .65, vTone)), lit);
        oInk = vec4(h, dark, 0., 1.);
        oData = vec4(n.xy * .5 + .5, (uId + step(.5, vTone) * .5) / 32., vDepth);
      }`,
  });
}
