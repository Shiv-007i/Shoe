import { useEffect, useRef } from 'react';
import { MODELS, ModelId, wayOf } from '../models';
import { set, useStore } from '../store';
import { Sticker } from './Sticker';

/** All eight shoes in a strip: swipe it, use the arrows, or the arrow keys. Picking one puts it on the stage. */
export function Reel() {
  const { model, ways } = useStore();
  const strip = useRef<HTMLDivElement>(null);
  const now = MODELS.findIndex((m) => m.id === model);
  const pick = (id: ModelId) => set({ model: id });
  const step = (by: number) => pick(MODELS[(now + by + MODELS.length) % MODELS.length].id);
  // Keep the chosen shoe in the middle of the strip, without moving the page.
  useEffect(() => {
    const el = strip.current!;
    const item = el.children[now] as HTMLElement;
    el.scrollTo({ left: item.offsetLeft - (el.clientWidth - item.offsetWidth) / 2, behavior: 'smooth' });
  }, [now]);
  return (
    <div className="reel">
      <button className="arrow" onClick={() => step(-1)} aria-label="Previous shoe">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16 4 7 12 16 20" /></svg>
      </button>
      <div className="strip" ref={strip} role="radiogroup" aria-label="Shoe">
        {MODELS.map((m) => (
          <label key={m.id} style={{ '--world': wayOf(m.id, ways[m.id]).world } as React.CSSProperties}>
            <input type="radio" name="reel" checked={model === m.id} onChange={() => pick(m.id)} />
            <Sticker model={m.id} way={ways[m.id]} />
            <span>{m.code}</span>
          </label>
        ))}
      </div>
      <button className="arrow" onClick={() => step(1)} aria-label="Next shoe">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4 17 12 8 20" /></svg>
      </button>
    </div>
  );
}
