/** Development only: photographs the shoe from fixed angles. Open /rig.html. */
import { ACESFilmicToneMapping, Color, DirectionalLight, Group, Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShadowMaterial, WebGLRenderer, MeshBasicMaterial } from 'three';
import { loadShoe } from './shoe/load';
import { ColorwayId, makeMaterials } from './shoe/materials';
import { makeStudio } from './stage/studio';

const gl = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
gl.setSize(innerWidth, innerHeight);
gl.toneMapping = ACESFilmicToneMapping;
gl.shadowMap.enabled = true;
document.body.append(gl.domElement);
const scene = new Scene();
scene.environment = makeStudio(gl);
const cam = new PerspectiveCamera(24, innerWidth / innerHeight, 0.1, 50);
const key = new DirectionalLight('#fff3e2', 2.2);
key.position.set(-2.5, 5, 3.5);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -2.2, right: 2.2, top: 2.2, bottom: -2.2 });
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.012;
scene.add(key);
const floor = new Mesh(new PlaneGeometry(20, 20), new ShadowMaterial({ opacity: 0.35 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);
const shoe = new Group();
scene.add(shoe);
const mats = makeMaterials();
mats.cut.uRes.value.set(gl.domElement.width, gl.domElement.height);
const flat = new MeshBasicMaterial({ color: '#111' });

const views: Record<string, [number, number, number, number]> = {
  side: [0, 0.68, 0, 7.6],
  hero: [-0.62, 0.68, 0.3, 7.6],
  back: [1.57, 0.7, 0.12, 6],
  front: [-1.35, 0.6, 0.25, 6],
  top: [0, 0.6, 1.5, 7.6],
  inner: [Math.PI, 0.68, 0.1, 7.6],
  sole: [-0.3, 0.6, -1.25, 7.6],
  heel: [0.7, 0.75, 0.22, 4.4],
};
const ready = loadShoe('/shoe.bin').then((parts) => {
  for (const p of parts) {
    const m = new Mesh(p.geometry, mats.get(p.material));
    m.castShadow = m.receiveShadow = true;
    m.userData.mat = m.material;
    shoe.add(m);
  }
});
Object.assign(window, {
  ready,
  shot(name: string, way: ColorwayId = '01', silhouette = false, zoom = 1, tx = 0) {
    const [a, y, e, d] = views[name];
    mats.dress(way);
    shoe.children.forEach((m) => ((m as Mesh).material = silhouette ? flat : m.userData.mat));
    floor.visible = !silhouette && name !== 'sole';
    scene.background = new Color('#cfccc4');
    const r = d / zoom;
    cam.position.set(tx + Math.sin(a) * Math.cos(e) * r, y + Math.sin(e) * r, Math.cos(a) * Math.cos(e) * r);
    cam.lookAt(tx, y, 0);
    gl.render(scene, cam);
  },
});
