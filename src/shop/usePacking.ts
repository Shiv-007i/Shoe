import { useEffect, useState } from 'react';
import { film } from '../clock';
import { PACK } from '../stage/story';
import { Line, get } from '../store';

/**
 * Runs the packing scene on the 3D stage behind the checkout.
 * Returns how many seconds in it is, or null where there is no stage to play it on.
 */
export function usePacking(on: boolean, first: Line | undefined, onEnd: () => void) {
  const [s, setS] = useState<number | null>(null);
  useEffect(() => {
    const stage = film.stage;
    if (!on || !first) return;
    if (!stage) return onEnd();
    let raf = 0;
    let gone = false;
    let start = 0;
    let shown = -1;
    const root = document.documentElement.classList;
    const tick = (now: number) => {
      start = start || now;
      film.pack = Math.min((now - start) / 1000, PACK.done + 1);
      const step = Math.floor(film.pack * 10);
      if (step !== shown) setS((shown = step) / 10);
      if (film.pack >= PACK.done) onEnd();
      if (film.pack < PACK.done + 1) raf = requestAnimationFrame(tick);
    };
    stage
      .wear(first.model, first.way, true)
      .then(() => {
        if (gone) return;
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
      // Put the visitor's own choice back on the stand.
      void stage.wear(get().model, get().way, true).catch(() => {});
    };
  }, [on]);
  return s;
}
