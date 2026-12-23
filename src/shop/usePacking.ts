import { useEffect, useRef, useState } from 'react';
import { film } from '../clock';
import { LOAD, MOST, packPlan } from '../stage/story';
import type { Line } from '../store';

/**
 * Packs the order on the 3D stage behind the checkout, one box for every pair.
 * `hurry` jumps to the last box landing. Returns how many seconds in it is, or null where there is no stage to play it on.
 */
export function usePacking(on: boolean, lines: Line[], hurry: boolean, onEnd: () => void) {
  const rush = useRef(hurry);
  rush.current = hurry;
  const [s, setS] = useState<number | null>(null);
  useEffect(() => {
    const stage = film.stage;
    if (!on || !lines.length) return;
    if (!stage) return onEnd();
    const parcels = lines.flatMap((l) => Array.from({ length: l.qty }, () => ({ model: l.model, way: l.way }))).slice(0, MOST);
    const { done } = packPlan(parcels.length);
    let raf = 0;
    let gone = false;
    let start = 0;
    let shown = -1;
    const root = document.documentElement.classList;
    const tick = (now: number) => {
      start = start || now;
      if (rush.current) start = Math.min(start, now - (done - 0.5) * 1000);
      film.pack = Math.min((now - start) / 1000, done + 1);
      const step = Math.floor(film.pack * 10);
      if (step !== shown) setS((shown = step) / 10);
      if (film.pack >= done) onEnd();
      if (film.pack < done + 1) raf = requestAnimationFrame(tick);
    };
    // The first boxes wait for their shoes. The others have time to arrive while those are packed.
    const shoes = parcels.map((p) => stage.fetchModel(p.model));
    shoes.slice(LOAD).forEach((p) => p.catch(() => {}));
    Promise.all(shoes.slice(0, LOAD))
      .then(() => {
        if (gone) return;
        stage.pack(parcels);
        film.pack = 0;
        root.add('packing');
        raf = requestAnimationFrame(tick);
      })
      .catch(onEnd);
    return () => {
      gone = true;
      cancelAnimationFrame(raf);
      root.remove('packing');
      film.pack = null;
      setS(null);
    };
  }, [on]);
  return s;
}
