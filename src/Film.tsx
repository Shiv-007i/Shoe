import { Canvas, useFrame, useThree } from '@react-three/fiber';
import Lenis from 'lenis';
import { useEffect, useRef, useState } from 'react';
import { film } from './clock';
import { Stage } from './stage/Stage';
import { CHAPTER, LINEUP, at } from './stage/story';
import { get, subscribe } from './store';

const phone = () => matchMedia('(pointer: coarse)').matches || innerWidth <= 820;

interface Props {
  /** Holds idle movement still. */
  steady: boolean;
  onReady: () => void;
  onFail: () => void;
  /** The graphics card was reset: everything on it has to be made again. */
  onReset?: () => void;
}

function Projector({ steady, onReady, onFail, onReset }: Props) {
  const { gl, size, viewport, setDpr } = useThree();
  const stage = useRef<Stage>(null);
  const slow = useRef({ n: 0, sum: 0, cap: 0 });
  /** The height of one screen of film in the last frame. 0 while the film is away. */
  const tall = useRef(0);

  useEffect(() => {
    const s = new Stage(gl, phone());
    s.input.steady = steady;
    let gone = false;
    s.load()
      .then(async () => {
        if (gone) return;
        s.resize(size.width, size.height, viewport.dpr);
        await s.warm();
        if (gone) return;
        await s.wear(get().model, get().ways, true);
        if (gone) return;
        stage.current = s;
        film.stage = s;
        onReady();
      })
      .catch((e) => {
        console.warn(e);
        onFail();
      });
    const lenis = new Lenis({ autoRaf: false, lerp: 0.11 });
    film.lenis = lenis;
    if (get().panel) lenis.stop();
    // Browsers can take the graphics card away. If it is not back soon, the printed version takes over.
    // Phones do it to pages in the background, so only time spent looking at the page counts.
    let giveUp = 0;
    const lost = () => {
      clearTimeout(giveUp);
      if (gl.getContext().isContextLost() && !document.hidden) giveUp = window.setTimeout(onFail, 4000);
    };
    const back = () => (clearTimeout(giveUp), onReset?.());
    gl.domElement.addEventListener('webglcontextlost', lost);
    document.addEventListener('visibilitychange', lost);
    gl.domElement.addEventListener('webglcontextrestored', back);
    // The other shoes are fetched one at a time: all of them on a computer, just the next two on a phone.
    let next = 0;
    const fetching = setInterval(() => {
      if (!film.stage || film.away || document.hidden) return;
      const ahead = phone() ? Math.floor((film.t - at.line) / CHAPTER) + 3 : LINEUP.length;
      if (next < Math.min(ahead, LINEUP.length)) void s.fetchModel(LINEUP[next++]).catch(() => {});
    }, 450);
    const point = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') s.input.pointer = [(e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1];
    };
    addEventListener('pointermove', point, { passive: true });
    const off = subscribe(() => {
      // While an order is being packed, the stage belongs to the order.
      if (film.pack === null) void s.wear(get().model, get().ways);
    });
    return () => {
      gone = true;
      clearInterval(fetching);
      clearTimeout(giveUp);
      gl.domElement.removeEventListener('webglcontextlost', lost);
      document.removeEventListener('visibilitychange', lost);
      gl.domElement.removeEventListener('webglcontextrestored', back);
      off();
      removeEventListener('pointermove', point);
      lenis.destroy();
      film.lenis = null;
      film.stage = null;
    };
  }, [gl]);

  // The stage joins the page once it is warm.
  useEffect(() => stage.current?.resize(size.width, size.height, viewport.dpr), [size, viewport.dpr]);

  // Priority 1 hands the whole frame to the stage.
  useFrame((_, dt) => {
    const s = stage.current;
    if (!s) return;
    film.lenis?.raf(performance.now());
    const screen = film.screen();
    // A resized window changes how long the film is. Stay in the same scene.
    if (tall.current && !film.away && screen !== tall.current) {
      film.lenis?.resize();
      film.to(film.t);
    }
    tall.current = film.away ? 0 : screen;
    if (!film.away) film.t = s.input.t = Math.min(at.end, Math.max(0, scrollY / screen));
    s.input.pack = film.pack;
    s.input.peel = film.peel;
    // On the shop page there is nothing to see, so nothing is drawn.
    const hidden = film.pack === null && film.away;
    const drew = !hidden && s.frame(Math.min(dt, 0.05));
    if (!film.away) film.listeners.forEach((f) => f(film.t));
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

export default function Film(props: Props) {
  const [take, setTake] = useState(0);
  return (
    <div className="film" aria-hidden="true">
      <Canvas key={take} shadows="percentage" dpr={[1, phone() ? 1.5 : 1.75]} flat linear gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}>
        <Projector {...props} onReset={() => setTake((n) => n + 1)} />
      </Canvas>
    </div>
  );
}
