/** Development only: photographs any moment of the story, and prints the stickers. Open /rig.html, or use tools/shots.mjs. */
import '@fontsource-variable/anybody/standard-italic.css';
import '@fontsource-variable/schibsted-grotesk/index.css';
import { WebGLRenderer } from 'three';
import type { ColorwayId, ModelId } from './models';
import { Stage } from './stage/Stage';
import { LINEUP, Pose } from './stage/story';

const gl = new WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
document.body.append(gl.domElement);
const stage = new Stage(gl, location.search.includes('lite'));
const size = () => {
  gl.setPixelRatio(1);
  gl.setSize(innerWidth, innerHeight);
  stage.resize(innerWidth, innerHeight, 1);
};
size();
addEventListener('resize', size);
stage.input.still = true;
const ready = stage.load().then(() => stage.open());
Object.assign(window, {
  stage,
  ready,
  async shot(t: string, model: ModelId, way: ColorwayId, peel = 0) {
    stage.input.pack = t.startsWith('p') ? +t.slice(1) : null;
    stage.input.t = t.startsWith('p') ? 0 : +t;
    stage.input.peel = peel;
    await Promise.all([...LINEUP, model].map((m) => stage.fetchModel(m)));
    stage.input.parcel = { model, way };
    await stage.wear(model, { ...stage.outfit, [model]: way }, true);
    stage.redraw();
    stage.frame(1);
  },
  async sticker(model: ModelId, way: ColorwayId, pose: Partial<Pose>, seed: number) {
    await stage.fetchModel(model);
    stage.sticker(model, way, pose, seed);
  },
});
