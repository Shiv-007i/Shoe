import { useEffect, useRef } from 'react';
import { film } from './clock';
import { at } from './stage/story';

/** Printed tape that tears across the screen while one scene hands over to the next. */
const RUNS = [
  { from: at.apart - 0.05, to: at.apartHold - 0.1, a: 'LEFT / RIGHT / LEFT / OFF / ', b: 'TAKE IT APART / ' },
  { from: at.sole - 0.05, to: at.soleHold - 0.05, a: 'LOOK UNDERNEATH / ', b: 'STAMP / STAMP / STAMP / ' },
  { from: at.buy - 0.05, to: at.buyHold - 0.05, a: 'YOUR SIZE / YOUR SIDE / ', b: 'MOVE DIFFERENT / ' },
];

export function Tapes() {
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  useEffect(() => {
    const f = (t: number) =>
      RUNS.forEach((r, i) => {
        const el = refs.current[i];
        if (!el) return;
        const k = (t - r.from) / (r.to - r.from);
        const on = k > 0 && k < 1;
        el.style.display = on ? 'block' : 'none';
        if (!on) return;
        const [a, b] = el.children as unknown as HTMLElement[];
        a.style.transform = `translate3d(${104 - k * 390}vw,0,0) rotate(-7deg)`;
        b.style.transform = `translate3d(${-284 + k * 390}vw,0,0) rotate(5deg)`;
      });
    film.listeners.add(f);
    return () => void film.listeners.delete(f);
  }, []);
  return (
    <div className="tapes" aria-hidden="true">
      {RUNS.map((r, i) => (
        <div key={r.a} ref={(e) => void (refs.current[i] = e)}>
          {/* Just long enough to cross the screen: longer strips cost graphics memory for nothing. */}
          <p>{r.a.repeat(Math.ceil(64 / r.a.length))}</p>
          <p>{r.b.repeat(Math.ceil(118 / r.b.length))}</p>
        </div>
      ))}
    </div>
  );
}
