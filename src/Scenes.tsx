import { ReactNode, useEffect, useRef, useState } from 'react';
import { film } from './clock';
import { MODELS, wayOf } from './models';
import { Models } from './shop/Models';
import { Product } from './shop/Product';
import { Sticker } from './shop/Sticker';
import { Ways } from './shop/Ways';
import { NOTES } from './stage/notes';
import { at } from './stage/story';
import { set, useStore } from './store';

interface SceneProps {
  id: string;
  /** Pinned from `from` to `to`; its words are up between `on` and `off`. */
  from: number;
  to: number;
  on?: number;
  off?: number;
  flat: boolean;
  still?: string;
  className?: string;
  world?: string;
  children: ReactNode;
}

function Scene({ id, from, to, on = from, off = to, flat, still, className = '', world, children }: SceneProps) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (flat) return;
    const f = (t: number) => ref.current?.classList.toggle('on', t >= on && t <= off);
    f(film.t);
    film.listeners.add(f);
    return () => void film.listeners.delete(f);
  }, [flat, on, off]);
  return (
    <section
      ref={ref}
      id={id}
      className={`scene ${className} ${flat ? 'on' : ''}`}
      style={flat ? { background: world } : { top: `${from * 100}lvh`, height: `${(to - from + 1) * 100}lvh` }}
    >
      <div className="pin">
        {flat && still && <img className="still" src={still} alt="" loading="lazy" />}
        {children}
      </div>
    </section>
  );
}

const MATERIALS = [
  { t: at.mesh, name: 'Mesh', note: 'the part that breathes', text: 'Open cells over the toes, where a foot runs hot. The gaps close up where the shoe has to hold on.' },
  { t: at.suede, name: 'Suede', note: 'the part you will stroke', text: 'The loud panel. Soft enough to change shade when you run a thumb across it, stitched down on both edges.' },
  { t: at.foam, name: 'Foam', note: 'the part you stand on', text: 'Carved, not poured flat. Two windows go straight through the heel, so you can see daylight under your foot.' },
  { t: at.tpu, name: 'TPU', note: 'the part that gives it away', text: 'One lime blade ties the sole to the upper. It is the only thing on the shoe that shines.' },
];

const PARTS = [
  ['Laces and tongue', 'tied by hand, badly, on purpose'],
  ['Panels', 'cut sharp, sewn twice'],
  ['Upper', 'one piece, no toe seam'],
  ['Midsole', 'mind the windows'],
  ['Outsole', 'it bites'],
];

/** Handwritten notes tied to the drawn layers with a pencil line that follows them. */
function Notes({ flat }: { flat: boolean }) {
  const lines = useRef<(SVGPathElement | null)[]>([]);
  const items = useRef<(HTMLLIElement | null)[]>([]);
  useEffect(() => {
    if (flat) return;
    const f = (t: number) => {
      const s = film.stage;
      if (!s || t < at.apart || t > at.close + 0.6) return;
      let floor = 72;
      s.anchors.forEach(([x, y], i) => {
        const li = items.current[i];
        const path = lines.current[i];
        if (!li || !path) return;
        const lx = Math.min(innerWidth - li.offsetWidth - 40, innerWidth * 0.76 + (i % 2) * 26);
        // Notes never sit under the menu or on each other.
        const ly = Math.max(floor, y - 10 + (i - 2) * 12);
        floor = ly + li.offsetHeight + 6;
        li.style.transform = `translate(${lx}px, ${ly}px) rotate(${i % 2 ? 1.2 : -1.6}deg)`;
        const tx = lx - 8;
        const ty = ly + 14;
        path.setAttribute('d', `M${tx} ${ty} C${tx - (tx - x) * 0.35} ${ty + 9}, ${x + (tx - x) * 0.4} ${y - 7}, ${x + 6} ${y}`);
      });
    };
    film.listeners.add(f);
    return () => void film.listeners.delete(f);
  }, [flat]);
  return (
    <>
      {!flat && (
        <svg className="leads" aria-hidden="true">
          {NOTES.map((n, i) => (
            <path key={n.group} ref={(e) => void (lines.current[i] = e)} pathLength={1} style={{ transitionDelay: `${i * 90}ms` }} />
          ))}
        </svg>
      )}
      <ul className="notes">
        {PARTS.map(([name, note], i) => (
          <li key={name} ref={(e) => void (items.current[i] = e)} style={{ transitionDelay: `${120 + i * 90}ms` }}>
            <b>{name}</b>
            <span>{note}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Swatches({ flat }: { flat: boolean }) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (flat) return;
    const f = (t: number) => setNow(MATERIALS.reduce((n, m, i) => (t > m.t - 0.35 ? i : n), 0));
    film.listeners.add(f);
    return () => void film.listeners.delete(f);
  }, [flat]);
  return (
    <div className="swatch">
      <h2 tabIndex={-1}>Get closer.</h2>
      <ol>
        {MATERIALS.map((m, i) => (
          <li key={m.name} className={flat || i === now ? 'now' : ''}>
            <h3>{m.name}</h3>
            <p className="hand">{m.note}</p>
            <p>{m.text}</p>
          </li>
        ))}
      </ol>
      {!flat && (
        <div className="ticks" role="group" aria-label="Materials">
          {MATERIALS.map((m, i) => (
            <button key={m.name} aria-current={i === now} onClick={() => film.lenis?.scrollTo(film.y(m.t + 0.2), { duration: 1.1 })}>
              {m.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Scenes({ flat, toFilm, toShop }: { flat: boolean; toFilm: (id: string, t: number) => void; toShop: () => void }) {
  const { model, way } = useStore();
  const w = wayOf(model, way);
  const drag = useRef<number | null>(null);
  const turn = {
    onPointerDown: (e: React.PointerEvent) => {
      drag.current = e.clientX;
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (drag.current === null) return;
      film.stage?.turn((e.clientX - drag.current) * 0.0085);
      drag.current = e.clientX;
    },
    onPointerUp: () => (drag.current = null),
    onPointerCancel: () => (drag.current = null),
  };
  return (
    <main style={flat ? undefined : { height: `${(at.end + 1) * 100}lvh` }}>
      <Scene id="draw" from={0} to={at.cut} off={at.cut + 0.12} flat={flat} still="./stills/draw.webp">
        <h1 className="sr" tabIndex={-1}>OFFSTEP SHIFT-01. Move different.</h1>
        <div className="hello">
          <p className="hand big">SHIFT-01</p>
          <p>It starts as a drawing. Scroll, and it gets real.</p>
          <button className="button dark" onClick={toShop}>Shop all {MODELS.length === 4 ? 'four' : MODELS.length}</button>
        </div>
        {!flat && <p className="hand cue" aria-hidden="true">scroll, don’t blink</p>}
      </Scene>

      <Scene id="real" from={at.cut} to={at.apart} on={at.real - 0.45} off={at.apart + 0.05} flat={flat} still="./stills/real.webp" className="w-orange">
        <div className="shout">
          <h2 tabIndex={-1}><span>Move</span> <span>different.</span></h2>
          <p>Everybody has a rhythm. This is for the people who land half a beat after it, and look better for it.</p>
        </div>
      </Scene>

      <Scene id="apart" from={at.apart} to={at.close} on={at.apartHold - 0.25} off={at.close + 0.02} flat={flat} still="./stills/apart.webp" className="w-split">
        <div className="side">
          <h2 tabIndex={-1}>Five parts. No&nbsp;filler.</h2>
          <p>Left of the slash is what you wear. Right of it is what we argued about.</p>
        </div>
        <Notes flat={flat} />
      </Scene>

      <Scene id="close" from={at.close} to={at.sole} on={at.mesh - 0.3} off={at.sole + 0.1} flat={flat} still="./stills/close.webp" className="w-dark">
        <Swatches flat={flat} />
      </Scene>

      <Scene id="sole" from={at.sole} to={at.colors} on={at.soleHold - 0.25} off={at.colors - 0.02} flat={flat} still="./stills/sole.webp" className="w-lime">
        <div className="side">
          <h2 tabIndex={-1}>Leaves a&nbsp;mark.</h2>
          <p>Every lug is a different shape, so no two steps look the same from behind. Good. Let them follow.</p>
        </div>
      </Scene>

      <Scene id="colors" from={at.colors} to={at.buy} on={at.colorsHold - 0.25} off={at.buy + 0.1} flat={flat} className="w-way" world={flat ? w.world : undefined}>
        <h2 className="sr" tabIndex={-1}>Four shoes, three colorways each</h2>
        {flat && <Sticker model={model} way={way} className="solo" />}
        <div className="turn" {...turn} aria-hidden="true" />
        <div className="picker" style={{ color: w.type }}>
          <Models name="scene-model" />
          <p aria-live="polite">
            <b>{w.name}</b> {w.look}
          </p>
          <Ways large name="scene-way" model={model} way={way} onPick={(id) => set({ way: id })} />
          <button className="button dark" onClick={() => toFilm('buy', at.buyHold + 0.25)}>Get this one</button>
        </div>
      </Scene>

      <Scene id="buy" from={at.buy} to={at.print} on={at.buyHold - 0.35} off={at.print + 0.1} flat={flat} className="w-paper">
        {flat && <Sticker model={model} way={way} className="solo" />}
        <div className="turn half" {...turn} aria-hidden="true" />
        {!flat && <Peel />}
        <Product />
      </Scene>

      <Scene id="print" from={at.print} to={at.end} on={at.printHold - 0.3} off={at.end + 0.4} flat={flat} still="./stills/print.webp" className="w-shop">
        <div className="side">
          <h2 className={flat ? '' : 'sr'} tabIndex={-1}>Now it’s flat.</h2>
          <p>First it was a drawing. Then it was real. Keep going and it’s a poster, and posters are for sale.</p>
          <button className="button dark" onClick={toShop}>Go to the shop</button>
        </div>
      </Scene>
    </main>
  );
}

/** The visitor's own slash. */
function Peel() {
  const [v, setV] = useState(film.peel * 100);
  return (
    <label className="peel">
      <span className="hand">pull the slash</span>
      <input
        type="range"
        min={0}
        max={100}
        value={v}
        aria-label="Slash position: from the real shoe to the drawing"
        aria-valuetext={`${Math.round(v)}% drawn`}
        onChange={(e) => {
          const n = +e.target.value;
          setV(n);
          film.peel = n / 100;
        }}
      />
      <span className="ends" aria-hidden="true"><i>real</i><i>drawn</i></span>
    </label>
  );
}
