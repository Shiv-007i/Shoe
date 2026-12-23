import type { World } from '@dimforge/rapier3d-compat';
import type { Stage } from './Stage';
import { at } from './story';
import { film } from '../clock';

const MID = 0.8; // the box's centre above its base
let kick: ((strength: number) => void) | null = null;
let kicks = 0;

/** Physics cannot play backwards, so it stays out of the story and lives only here. Loads on the first kick. */
export async function kickBox(stage: Stage) {
  if (!kick) kick = await start(stage);
  kick(Math.min(1 + kicks++ * 0.18, 1.8));
}

async function start(stage: Stage) {
  const R = await import('@dimforge/rapier3d-compat');
  await R.init();
  const world: World = new R.World({ x: 0, y: -14, z: 0 });
  world.createCollider(R.ColliderDesc.cuboid(20, 0.5, 20).setTranslation(0, -0.5, 0).setFriction(0.8));
  // Unseen walls keep the box in the picture.
  for (const [x, z, a, b] of [[-3.6, 0, 0.2, 9], [3.6, 0, 0.2, 9], [0, -5, 9, 0.2], [0, 2.6, 9, 0.2]])
    world.createCollider(R.ColliderDesc.cuboid(a, 9, b).setTranslation(x, 9, z).setRestitution(0.35));
  const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0, MID, 0).setAngularDamping(0.5));
  world.createCollider(R.ColliderDesc.cuboid(2.0, 0.79, 0.98).setRestitution(0.22).setFriction(0.7).setMass(1), body);
  let running = false;
  let last = 0;
  const home = () => {
    body.setTranslation({ x: 0, y: MID, z: 0 }, false);
    body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, false);
    body.setLinvel({ x: 0, y: 0, z: 0 }, false);
    body.setAngvel({ x: 0, y: 0, z: 0 }, false);
    stage.loose = null;
    stage.redraw();
    running = false;
    kicks = 0;
  };
  const step = (now: number) => {
    // Scrolling away tidies up: the story needs its box back.
    if (film.t < at.shut) return home();
    world.timestep = Math.min((now - last) / 1000, 1 / 30) || 1 / 60;
    last = now;
    world.step();
    const p = body.translation();
    const q = body.rotation();
    stage.loose = { p: [p.x, p.y, p.z], q: [q.x, q.y, q.z, q.w], mid: MID };
    stage.redraw();
    if (body.isSleeping()) running = false;
    else requestAnimationFrame(step);
  };
  return (strength: number) => {
    const s = () => Math.random() - 0.5;
    const away = body.translation().x > 0 ? -1 : 1;
    body.applyImpulse({ x: (2.2 + Math.random()) * away * strength, y: 6.2 * strength, z: s() * 2 }, true);
    body.applyTorqueImpulse({ x: s() * 5 * strength, y: s() * 2.5, z: -3.4 * away * strength }, true);
    if (!running) {
      running = true;
      last = performance.now();
      requestAnimationFrame(step);
    }
  };
}
