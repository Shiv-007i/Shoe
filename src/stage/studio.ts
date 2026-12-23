import { BackSide, BoxGeometry, Color, Mesh, MeshBasicMaterial, PMREMGenerator, PlaneGeometry, Scene, WebGLRenderer } from 'three';

/** A photo studio built from glowing cards, turned into the shoe's reflections. Dark gaps between the cards shape the edges. */
export function makeStudio(gl: WebGLRenderer) {
  const s = new Scene();
  s.add(new Mesh(new BoxGeometry(20, 12, 20), new MeshBasicMaterial({ color: new Color(0.07, 0.07, 0.075), side: BackSide })));
  const card = (w: number, h: number, x: number, y: number, z: number, power: number, tint = '#ffffff') => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(power) }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  card(5, 3.4, -4.5, 5.4, 4.6, 8, '#fff6ea'); // key
  card(1.2, 6, 8, 2, 3, 9, '#eaf1ff'); // rim strip, heel side
  card(1, 5, -9, 1.5, -2, 6, '#eaf1ff'); // rim strip, toe side
  card(9, 2, 0, 5.8, -4, 6); // overhead bank
  card(8, 1.4, 1, 1.4, -9, 3); // low back glow
  const pmrem = new PMREMGenerator(gl);
  const env = pmrem.fromScene(s, 0.03).texture;
  pmrem.dispose();
  return env;
}
