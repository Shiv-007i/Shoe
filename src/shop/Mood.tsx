import { useEffect, useRef, useState } from 'react';
import { MODELS } from '../models';
import { useStore } from '../store';
import { Sticker } from './Sticker';
import { rupees } from './money';

/** "Today I am…": finish the sentence, and the whole page turns into the shoe that fits. */
export function Mood({ flat, take }: { flat: boolean; take: (i: number) => void }) {
  const { ways } = useStore();
  const [now, setNow] = useState(0);
  const [ground, setGround] = useState(0);
  const [ink, setInk] = useState<{ x: number; y: number } | null>(null);
  const root = useRef<HTMLElement>(null);
  const spin = useRef(0);
  useEffect(() => () => clearTimeout(spin.current), []);
  const m = MODELS[now];
  const look = (i: number) => MODELS[i].ways.find((w) => w.id === ways[MODELS[i].id])!;
  const still = flat || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pick = (i: number) => {
    if (i === now) return;
    // The old colour stays on the wall until the new one has run all over it.
    setGround(now);
    setNow(i);
    if (still) return setGround(i);
    const a = root.current!.getBoundingClientRect();
    const b = root.current!.querySelectorAll('.today-list label')[i].getBoundingClientRect();
    setInk({ x: b.left + Math.min(b.width, 200) / 2 - a.left, y: b.top + b.height / 2 - a.top });
  };
  const latest = useRef(pick);
  latest.current = pick;
  const surprise = () => {
    clearTimeout(spin.current);
    const end = (now + 1 + Math.floor(Math.random() * (MODELS.length - 1))) % MODELS.length;
    if (still) return pick(end);
    let left = 5;
    const step = () => {
      latest.current((end - left + MODELS.length) % MODELS.length);
      if (left--) spin.current = window.setTimeout(step, 90 + (5 - left) * 40);
    };
    step();
  };
  return (
    <section className="today" id="today" ref={root} style={{ background: look(ground).world, color: look(now).type }} aria-labelledby="today-title">
      {ink && <span key={now} className="ink-drop" style={{ left: ink.x, top: ink.y, background: look(now).world }} onAnimationEnd={() => (setGround(now), setInk(null))} />}
      <div className="today-list" role="radiogroup" aria-labelledby="today-title">
        <h2 className="hand" id="today-title">Today I am</h2>
        {MODELS.map((x, i) => (
          <label key={x.id}>
            <input type="radio" name="today" checked={i === now} onChange={() => (clearTimeout(spin.current), pick(i))} />
            <span>{x.mood}</span>
          </label>
        ))}
        <button className="text-button" onClick={surprise}>No idea. Surprise me.</button>
      </div>
      <div className="today-pair" key={m.id}>
        <Sticker model={m.id} way={ways[m.id]} />
        <div className="today-card" aria-live="polite">
          <p className="hand">Then you need</p>
          <h3>{m.code}</h3>
          <p className="why">{m.pitch}</p>
          <button className="button hot" onClick={() => take(now)}>Show me, {rupees(m.price)}</button>
        </div>
      </div>
    </section>
  );
}
