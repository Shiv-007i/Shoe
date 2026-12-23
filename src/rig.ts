/** Development only: photographs any moment of the story. Open /rig.html, or use tools/shots.mjs. */
import '@fontsource-variable/anybody/standard-italic.css';
import '@fontsource-variable/schibsted-grotesk/index.css';
import { WebGLRenderer } from 'three';
import type { ColorwayId } from './shoe/materials';
import { Stage } from './stage/Stage';

const gl = new WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
document.body.append(gl.domElement);
gl.debug.checkShaderErrors = true;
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
  shot(t: string, way: string, peel = 0) {
    stage.input.t = +t;
    stage.input.peel = peel;
    stage.wear((way || '01') as ColorwayId, true);
    stage.redraw();
    stage.frame(1);
  },
});
