import { Canvas, useFrame, useThree } from '@react-three/fiber';
import Lenis from 'lenis';
import { useEffect, useRef } from 'react';
import { film } from './clock';
import { Stage } from './stage/Stage';
import { at } from './stage/story';
import { get, subscribe } from './store';

const phone = () => matchMedia('(pointer: coarse)').matches || innerWidth <= 820;

function Projector({ onReady, onFail }: { onReady: () => void; onFail: () => void }) {
  const { gl, size, viewport, setDpr } = useThree();
  const stage = useRef<Stage>(null);
  const slow = useRef({ n: 0, sum: 0, cap: 0 });

  useEffect(() => {
    const s = new Stage(gl, phone());
    stage.current = s;
    film.stage = s;
    let gone = false;
    s.load()
      .then(() => {
        if (gone) return;
        s.resize(size.width, size.height, viewport.dpr);
        s.wear(get().way, true);
        s.warm();
        onReady();
        s.open();
      })
      .catch((e) => {
        console.warn(e);
        onFail();
      });
    const lenis = new Lenis({ autoRaf: false, lerp: 0.11 });
    film.lenis = lenis;
    const point = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') s.input.pointer = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1];
    };
    addEventListener('pointermove', point, { passive: true });
    const off = subscribe(() => s.wear(get().way));
    return () => {
      gone = true;
      off();
      removeEventListener('pointermove', point);
      lenis.destroy();
      film.lenis = null;
      film.stage = null;
    };
  }, [gl]);

  useEffect(() => stage.current?.resize(size.width, size.height, viewport.dpr), [size, viewport.dpr]);

  // Priority 1 hands the whole frame to the stage.
  useFrame((_, dt) => {
    const s = stage.current;
    if (!s) return;
    film.lenis?.raf(performance.now());
    const len = film.length();
    film.t = s.input.t = len > 0 ? Math.min(1, Math.max(0, scrollY / len)) * at.end : 0;
    s.input.peel = film.peel;
    const drew = s.frame(Math.min(dt, 0.05));
    film.listeners.forEach((f) => f(film.t));
    // If the machine keeps falling behind, draw fewer pixels rather than fewer frames.
    const w = slow.current;
    if (drew && dt < 0.2) {
      w.n++;
      w.sum += dt;
      if (w.n === 50) {
        if (w.sum / 50 > 0.024 && viewport.dpr > 0.8) setDpr(Math.max(0.75, viewport.dpr * 0.82));
        w.n = w.sum = 0;
      }
    }
  }, 1);
  return null;
}

export default function Film(props: { onReady: () => void; onFail: () => void }) {
  return (
    <div className="film" aria-hidden="true">
      <Canvas shadows="percentage" dpr={[1, phone() ? 1.5 : 1.75]} flat linear gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}>
        <Projector {...props} />
      </Canvas>
    </div>
  );
}
