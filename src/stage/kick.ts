import type { RigidBody, World } from '@dimforge/rapier3d-compat';
import type { Stage } from './Stage';

let kick: ((strength: number) => void) | null = null;
let kicks = 0;
let engine: Promise<typeof import('@dimforge/rapier3d-compat')> | null = null;

/** Physics cannot play backwards, so it stays out of the story and lives only here, once the order is packed. Loads on the first kick. */
export async function kickBox(stage: Stage) {
  // Nothing is loose yet, so this is a fresh pile.
  if (!stage.loose) {
    engine ??= import('@dimforge/rapier3d-compat').then(async (R) => (await R.init(), R));
    kick = start(stage, await engine);
    kicks = 0;
  }
  kick!(Math.min(1 + kicks++ * 0.15, 1.5));
}

function start(stage: Stage, R: Awaited<NonNullable<typeof engine>>) {
  const world: World = new R.World({ x: 0, y: -14, z: 0 });
  const { pile } = stage.packing;
  const z = pile[0].z;
  const wide = Math.max(...pile.map((b) => Math.abs(b.x))) + 3.6;
  const high = Math.max(...pile.map((b) => b.y)) + 9;
  world.createCollider(R.ColliderDesc.cuboid(30, 0.5, 30).setTranslation(0, -0.5, z).setFriction(0.8));
  // Unseen walls keep the boxes in the picture.
  for (const [x, dz, a, b] of [[-wide, 0, 0.2, 12], [wide, 0, 0.2, 12], [0, -5, 12, 0.2], [0, 2.6, 12, 0.2]])
    world.createCollider(R.ColliderDesc.cuboid(a, high, b).setTranslation(x, high, z + dz).setRestitution(0.35));
  const bodies: RigidBody[] = pile.map((b) => {
    const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(b.x, b.y, b.z).setAngularDamping(0.5));
    world.createCollider(R.ColliderDesc.cuboid(2.0, b.h / 2 - 0.005, 0.98).setRestitution(0.22).setFriction(0.7).setMass(1), body);
    return body;
  });
  let running = false;
  let last = 0;
  const step = (now: number) => {
    if (stage.input.pack === null) return world.free();
    world.timestep = Math.min((now - last) / 1000, 1 / 30) || 1 / 60;
    last = now;
    world.step();
    stage.loose = bodies.map((b) => {
      const p = b.translation();
      const q = b.rotation();
      return { p: [p.x, p.y, p.z], q: [q.x, q.y, q.z, q.w] };
    });
    stage.redraw();
    if (bodies.every((b) => b.isSleeping())) running = false;
    else requestAnimationFrame(step);
  };
  return (strength: number) => {
    const s = () => Math.random() - 0.5;
    for (const body of bodies) {
      // One box takes the whole kick. In a pile, each box flies its own way.
      const share = bodies.length > 1 ? strength * (0.7 + Math.random() * 1.2) : strength;
      const x = body.translation().x;
      const away = bodies.length > 1 ? Math.sign(s()) : x > 0 ? -1 : 1;
      body.applyImpulse({ x: (2.2 + Math.random()) * away * share, y: 3.9 * share, z: s() * 2 }, true);
      body.applyTorqueImpulse({ x: s() * 3 * share, y: s() * 2.5, z: -2.3 * away * share }, true);
    }
    if (!running) {
      running = true;
      last = performance.now();
      requestAnimationFrame(step);
    }
  };
}
