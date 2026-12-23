import { Color, GLSL3, ShaderMaterial, Texture, Vector2, Vector4 } from 'three';

/**
 * The Cut. Every pixel is on one side of the slash or the other, and each side has its own look:
 * a pencil drawing on paper, or the real shoe in a coloured world.
 */
export function makeComposite(sticker = false) {
  return new ShaderMaterial({
    // Cutting stickers is a studio job. Visitors' machines never have to compile it.
    defines: sticker ? { STICKER: '' } : {},
    glslVersion: GLSL3,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tReal: { value: null as Texture | null },
      tReal2: { value: null as Texture | null }, // the shoe on the far side of the slash
      tInk: { value: null as Texture | null },
      tData: { value: null as Texture | null },
      tFlat: { value: null as Texture | null },
      tWord: { value: null as Texture | null },
      tWord2: { value: null as Texture | null },
      uWord2: { value: 1 }, // 0 where the far side has no word
      uRes: { value: new Vector2(1, 1) },
      uDpr: { value: 1 },
      uLine: { value: new Vector4(0.94, -0.34, 2, 0.05) }, // normal, offset, half width of the slash
      uModeA: { value: 0 }, // 0 pencil, 1 real, 2 print
      uModeB: { value: 1 },
      uWorldA: { value: new Color() },
      uWorldB: { value: new Color() },
      uTypeA: { value: new Color() },
      uTypeB: { value: new Color() },
      uSlash: { value: new Color('#ff4f12') },
      uWord: { value: new Vector4(0, 0, 1, 0) }, // centre x, y, width, opacity
      uDraw: { value: 1 }, // how much of the drawing exists yet
      uGuides: { value: new Vector4(0, 0, 0, 0) }, // the shoe's box on screen, for construction lines
      uGuideInk: { value: 0 },
      uSeed: { value: 0 },
      uTime: { value: 0 },
      uSpeed: { value: 0 }, // how hard the visitor is scrolling
      uPatA: { value: new Vector2(0, 0) }, // background pattern: kind, strength
      uPatB: { value: new Vector2(0, 0) },
      uInkA: { value: new Color() },
      uInkB: { value: new Color() },
    },
    vertexShader: `out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      in vec2 vUv;
      out vec4 outColor;
      uniform sampler2D tReal, tReal2, tInk, tData, tFlat, tWord, tWord2;
      uniform float uWord2;
      float gFar = 0.;
      uniform vec2 uRes;
      uniform float uDpr, uModeA, uModeB, uDraw, uGuideInk, uSeed, uTime, uSpeed;
      uniform vec2 uPatA, uPatB;
      uniform vec3 uInkA, uInkB;
      uniform vec4 uLine, uWord, uGuides;
      uniform vec3 uWorldA, uWorldB, uTypeA, uTypeB, uSlash;

      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
      }
      float fbm(vec2 p) { return noise(p) * .5 + noise(p * 2.1) * .3 + noise(p * 4.3) * .2; }

      vec3 aces(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, c)); }

      float outline(vec2 uv, float r) {
        vec2 e = r / uRes;
        vec4 c = texture(tData, uv);
        vec4 a = texture(tData, uv + vec2(e.x, 0.)), b = texture(tData, uv - vec2(e.x, 0.));
        vec4 d = texture(tData, uv + vec2(0., e.y)), f = texture(tData, uv - vec2(0., e.y));
        float id = step(.004, abs(a.z - b.z)) + step(.004, abs(d.z - f.z));
        float edge = step(.001, abs(sign(a.z) - sign(b.z)) + abs(sign(d.z) - sign(f.z)));
        float n = length(a.xy - b.xy) + length(d.xy - f.xy);
        float z = abs(a.w + b.w - 2. * c.w) + abs(d.w + f.w - 2. * c.w);
        return clamp(max(max(edge * 1.2, id * .75), max(smoothstep(.22, .6, n) * .7, smoothstep(.03, .09, z) * step(.001, c.z))), 0., 1.);
      }
      float word(vec2 q) {
        vec2 p = (q - uWord.xy) / uWord.z;
        p.y *= 4.;
        p += .5;
        if (p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1.) return 0.;
        return gFar < .5 ? texture(tWord, p).r : texture(tWord2, p).r * uWord2;
      }
      // Moving wallpaper. Every kind is a hard-edged shape, like cut paper.
      float pattern(vec2 q, float kind) {
        float t = uTime;
        if (kind < .5) return 0.;
        vec2 r = vec2(q.x * .94 - q.y * .34, q.x * .34 + q.y * .94);
        if (kind < 1.5) { // speed bars
          float row = floor(r.y * 13.);
          float x = r.x * .9 + t * (.5 + hash(vec2(row, 2.)) * .9) + hash(vec2(row, 7.)) * 9.;
          return step(.62, fract(x)) * step(.35, hash(vec2(row, floor(x)))) * step(.16, fract(r.y * 13.));
        }
        if (kind < 2.5) { // checker, rolling
          vec2 c = floor(vec2(r.x * 7. + t * .7, r.y * 7.));
          return mod(c.x + c.y, 2.);
        }
        if (kind < 3.5) { // burst, ticking round
          float a = atan(q.y + .06, q.x) / 6.28318 + floor(t * 6.) / 160.;
          return step(.5, fract(a * 20.)) * smoothstep(.1, .12, length(q));
        }
        if (kind < 4.5) { // waves
          float y = q.y * 9. + sin(q.x * 9. + t * 1.6) * .32 + sin(q.x * 4. - t) * .3;
          return step(.5, fract(y));
        }
        if (kind < 5.5) return step(.5, fract(length(q + vec2(0., .32)) * 7. - t * .8)); // rings, thrown off by the bounce
        if (kind < 6.5) { // mountains, passing at different speeds
          float m = 0.;
          for (float i = 0.; i < 3.; i++) {
            float x = q.x * (1.6 + i * .7) + t * (.12 + i * .1) + i * .37;
            float peak = abs(fract(x) - .5) * 2. * (.62 - i * .13) - .12 - i * .17;
            m = mix(m, mod(i + 1., 2.), step(q.y, peak));
          }
          return m;
        }
        if (kind < 7.5) { // spiral
          float a = atan(q.y, q.x) / 6.28318;
          return step(.5, fract(a * 6. + log(length(q) + .04) * 2.4 + t * .7));
        }
        vec2 c = vec2(q.x * 3.2 + t * .1, q.y * 3.2 + sin(t * .7) * .08); // slow dots, like counting sheep
        c.x += step(1., mod(c.y, 2.)) * .5;
        return step(length(fract(c) - .5), .27 + .05 * sin(t * 1.3 + floor(c.x)));
      }
      float ruled(float d, float along, float px) {
        float wob = (noise(vec2(along * 6., 3.)) - .5) * 2. * px;
        return smoothstep(1.1 * px, 0., abs(d + wob)) * (.45 + .55 * noise(vec2(along * 22., 9.)));
      }

      vec3 pencil(vec2 uv, vec2 q, vec3 paper) {
        vec2 fp = uv * uRes / uDpr;
        float fibre = fbm(fp * .035) * .6 + noise(fp * vec2(.9, .55)) * .4;
        float tooth = noise(fp * 1.35) * .6 + noise(fp * .62 + 9.) * .4;
        vec3 col = paper * (.955 + .07 * fibre) - .018 * step(.992, hash(floor(fp * .5)));
        // A hand never draws the same line twice.
        vec2 w1 = (vec2(noise(fp * .021 + uSeed), noise(fp * .021 + 40.)) - .5) * 3.4 * uDpr / uRes;
        vec2 w2 = (vec2(noise(fp * .014 + 70.), noise(fp * .014 + 90. + uSeed)) - .5) * 9. * uDpr / uRes;
        float l1 = outline(uv + w1, .95 * uDpr);
        float l2 = outline(uv + w2, .7 * uDpr);
        vec4 ink = texture(tInk, uv + w1 * .5);
        float wordA = 0.;
        float px = 1. / (uRes.y / uDpr);
        if (uWord.w > 0.) {
          float m = word(q), o = 2.2 * px;
          float rim = abs(word(q + vec2(o, 0.) + w1 * 1.5) - word(q - vec2(o, 0.) + w1 * 1.5)) + abs(word(q + vec2(0., o) + w1) - word(q - vec2(0., o) + w1));
          float s = q.x * .5 + q.y * .86 + noise(q * 8.) * .008;
          float stroke = smoothstep(.62, .2, abs(fract(s * 95.) - .5) * 2.) * (.35 + .65 * noise(vec2(floor(s * 95.), (q.x - q.y) * 9.)));
          wordA = max(clamp(rim, 0., 1.) * .8, m * stroke * .42) * uWord.w * (1. - ink.a);
        }
        float guide = 0.;
        if (uGuideInk > 0.) {
          vec4 g = uGuides;
          guide = max(max(ruled(q.y - g.y, q.x, px), ruled(q.y - g.w, q.x + 4., px)), max(ruled(q.x - g.x, q.y, px), ruled(q.x - g.z, q.y + 4., px)));
          guide = max(guide, ruled(q.y - mix(g.y, g.w, .42) - (q.x - g.x) * .06, q.x + 9., px) * .7);
          guide *= .3 * uGuideInk * (1. - ink.a * .6);
        }
        float graphite = max(l1 * .95, l2 * .42);
        graphite = max(graphite, ink.r * (.5 + .42 * ink.g));
        graphite = max(graphite, ink.a * smoothstep(.4, 1., ink.g) * .3);
        // The drawing arrives stroke by stroke, along the direction a right hand travels.
        float front = uDraw * 2.5 - .5 - (q.x * .5 + .5 - q.y * .55 + (fbm(q * 7.) - .5) * .5);
        float drawn = smoothstep(0., .22, front);
        graphite = max(max(graphite * drawn, wordA * smoothstep(0., .3, front + .35)), guide * smoothstep(-.4, 0., front));
        graphite *= mix(.62, 1.12, tooth) ;
        col = mix(col, vec3(.135, .13, .135), clamp(graphite, 0., .94));
        // The sheet under the shoe is a touch smudged.
        return col;
      }
      /** Screen print: three flat tones, halftone in the shade, one heavy line. */
      vec4 screen(vec2 uv, vec2 q, vec3 world, vec3 type, vec3 ink2, vec2 pat) {
        vec2 fp = uv * uRes / uDpr;
        vec2 w = (vec2(noise(fp * .02 + uSeed), noise(fp * .02 + 40. + uSeed)) - .5) * 3.2 * uDpr / uRes;
        vec2 u = uv + w;
        vec4 f = texture(tFlat, u);
        float on = texture(tInk, u).a;
        vec3 col = srgb(f.rgb);
        vec2 g = mat2(.8, .6, -.6, .8) * fp / 6.5;
        float shade = smoothstep(.62, .12, f.a);
        float dots = smoothstep(.06, -.06, length(fract(g) - .5) - sqrt(shade) * .72);
        vec3 deep = col * vec3(.6, .55, .72) + vec3(.02, .015, .05);
        col = mix(col, deep, dots);
        col = mix(col, mix(col, vec3(1.), .6), step(.93, f.a) * step(dot(col, vec3(.33)), .9));
        float line = max(outline(u, 1.5 * uDpr), outline(uv + w * .6, 2.6 * uDpr) * .9);
        col = mix(col, vec3(.075, .075, .085), clamp(line * 1.25, 0., 1.));
        on = max(on, step(.5, line));
        #ifdef STICKER
        {
          float halo = on;
          for (int i = 0; i < 20; i++) {
            float a = float(i) * .31416;
            vec2 o = vec2(cos(a), sin(a)) * uDpr / uRes;
            halo = max(halo, max(texture(tInk, u + o * 9.).a, texture(tInk, u + o * 5.).a));
          }
          halo = smoothstep(.3, .7, halo);
          return vec4(mix(vec3(1.), col, on) * halo, halo);
        }
        #endif
        vec3 bg = mix(world, ink2, pattern(q, pat.x) * pat.y);
        bg = mix(bg, type, word(q) * uWord.w);
        // A hard shadow, printed a little off register.
        float drop = texture(tInk, uv + vec2(-.016 * uRes.y / uRes.x, .024)).a;
        bg = mix(bg, vec3(.075, .075, .085), drop * .9);
        return vec4(mix(bg, col, on), 1.);
      }
      vec3 real(vec2 uv, vec2 q, vec3 world, vec3 type, vec3 ink2, vec2 pat) {
        vec2 fp = uv * uRes / uDpr;
        float glow = exp(-dot(q - vec2(-.08, .06), q - vec2(-.08, .06)) * 1.9);
        vec3 bg = mix(world, ink2, pattern(q, pat.x) * pat.y);
        if (uSpeed > .01) {
          vec2 r = vec2(dot(q, vec2(.94, -.34)), dot(q, vec2(.34, .94)));
          float n = noise(vec2(r.y * 130., r.x * 1.1 + 3.)) * noise(vec2(r.y * 41., r.x * .6));
          bg = mix(bg, type, smoothstep(.42, .5, n) * uSpeed * .55);
        }
        bg *= .84 + .2 * glow;
        bg *= .985 + .03 * noise(fp * .9);
        float m = word(q) * uWord.w;
        bg = mix(bg, type, m);
        vec4 s = gFar < .5 ? texture(tReal, uv) : texture(tReal2, uv);
        vec3 c = s.a > .001 ? srgb(aces(s.rgb / s.a * 1.02)) : vec3(0.);
        return bg * (1. - s.a) + c * s.a;
      }
      void main() {
        vec2 q = (vUv - .5) * vec2(uRes.x / uRes.y, 1.);
        float along = dot(q, vec2(-uLine.y, uLine.x));
        float rough = (fbm(vec2(along * 5., 1.7)) - .5) * .035 + (noise(vec2(along * 46., 4.)) - .5) * .009;
        rough *= min(1., uLine.w * 14.);
        float d = dot(q, uLine.xy) - uLine.z;
        float far = step(0., d);
        gFar = far;
        float mode = mix(uModeA, uModeB, far);
        vec3 world = mix(uWorldA, uWorldB, far);
        vec3 type = mix(uTypeA, uTypeB, far);
        vec3 ink2 = mix(uInkA, uInkB, far);
        vec2 pat = mix(uPatA, uPatB, far);
        #ifdef STICKER
        outColor = screen(vUv, q, world, type, ink2, pat);
        return;
        #endif
        vec3 c = mode < .5 ? pencil(vUv, q, world) : mode < 1.5 ? real(vUv, q, world, type, ink2, pat) : screen(vUv, q, world, type, ink2, pat).rgb;
        if (uLine.w > 0.) {
          // Dry-brushed slab: solid at the heart, streaky where it lifts off the page.
          float w = uLine.w;
          float streak = noise(vec2(d * 210., along * 2.6)) * .65 + noise(vec2(d * 520., along * 7.)) * .35;
          float body = smoothstep(w + rough + .004, w + rough, abs(d));
          float tail = smoothstep(w * 2.5, w * .8, abs(d + w * .3)) * smoothstep(.56, .66, streak);
          vec3 paint = uSlash * (.93 + .12 * streak);
          c = mix(c, paint, clamp(max(body, tail), 0., 1.));
        }
        outColor = vec4(c, 1.);
      }`,
  });
}
