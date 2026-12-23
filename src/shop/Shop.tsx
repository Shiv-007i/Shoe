import { useEffect, useRef, useState } from 'react';
import { film } from '../clock';
import { ColorwayId, MODELS, Model } from '../models';
import { set, setWay, useStore } from '../store';
import { Rail } from '../Rail';
import { Mood } from './Mood';
import { Art } from './Art';
import { Buy } from './Buy';
import { Sticker } from './Sticker';
import { Ways } from './Ways';
import { rupees } from './money';

/** One poster: a place, a name as wide as the wall, a shoe stuck on top, and a ticket to buy it with. */
interface PosterProps {
  m: Model;
  i: number;
  live: boolean;
  flat: boolean;
  see: (m: Model) => void;
  onFocus: (e: React.FocusEvent) => void;
}
function Poster({ m, i, live, flat, see, onFocus }: PosterProps) {
  const way = useStore().ways[m.id];
  const [ground, setGround] = useState(way);
  const [ink, setInk] = useState<{ x: number; y: number } | null>(null);
  const root = useRef<HTMLElement>(null);
  const w = m.ways.find((x) => x.id === way)!;
  const g = m.ways.find((x) => x.id === ground)!;
  const pick = (id: ColorwayId, chip: HTMLElement) => {
    const a = root.current!.getBoundingClientRect();
    const b = chip.getBoundingClientRect();
    setWay(m.id, id);
    // A drop of the new ink spreads out from the chip that was pressed.
    if (flat || matchMedia('(prefers-reduced-motion: reduce)').matches) setGround(id);
    else setInk({ x: b.left + b.width / 2 - a.left, y: b.top + b.height / 2 - a.top });
  };
  const settle = () => {
    setGround(way);
    setInk(null);
  };
  return (
    <section ref={root} onFocus={onFocus} id={`shop-${m.id}`} className={`poster p-${m.id} ${i % 2 ? 'flip' : ''} ${live ? 'live' : ''}`} style={{ background: g.world, color: g.type, zIndex: i + 1 }}>
      {ink && <span key={way} className="ink-drop" style={{ left: ink.x, top: ink.y, background: w.world }} onAnimationEnd={settle} />}
      <Art model={m.id} inks={w.inks} />
      <p className="giant" aria-hidden="true">{m.code.split('-')[0]}</p>
      <div className="stage-2d">
        <div className="act" key={way}>
          <Sticker model={m.id} way={way} />
        </div>
      </div>
      <p className="shout-2d"><span>{m.shout}</span></p>
      <div className="ticket">
        <h3 tabIndex={-1}>{m.code}</h3>
        <p className="price">{rupees(m.price)}</p>
        <p className="why">{m.pitch}</p>
        <p className="line-2d">{m.line}</p>
        <div className="row">
          <Ways name={`shop-${m.id}`} model={m.id} way={way} onPick={pick} />
          <p aria-live="polite"><b>{w.name}</b><br />{w.look}</p>
        </div>
        <Buy id={`shop-${m.id}`} model={m.id} way={way} />
        {!flat && <button className="text-button" onClick={() => see(m)}>Look at it in 3D</button>}
      </div>
    </section>
  );
}

/** The shop: a page of its own, and completely flat. */
export function Shop({ flat, see, back }: { flat: boolean; see: () => void; back: () => void }) {
  const wall = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLElement>(null);
  const [now, setNow] = useState(-1);
  const { ways } = useStore();
  useEffect(() => {
    let raf = 0;
    const look = () => {
      raf = 0;
      const a = wall.current!.getBoundingClientRect();
      const i = Math.floor((innerHeight * 0.45 - a.top) / innerHeight);
      setNow(a.bottom < 0 ? MODELS.length : Math.max(-1, Math.min(MODELS.length - 1, i)));
    };
    const f = () => void (raf ||= requestAnimationFrame(look));
    look();
    // A visitor who lands here directly sees it built as well. The bubble builds it itself.
    const late = setTimeout(() => top.current?.classList.add('built'), 60);
    addEventListener('scroll', f, { passive: true });
    addEventListener('resize', f);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(late);
      removeEventListener('scroll', f);
      removeEventListener('resize', f);
    };
  }, []);
  /** Posters are pasted over each other, so a poster reached with the keyboard has to be brought to the front. */
  const surface = (i: number) => (e: React.FocusEvent) => {
    if (now === i || !(e.target as HTMLElement).matches(':focus-visible')) return;
    const y = wall.current!.getBoundingClientRect().top + scrollY + i * wall.current!.firstElementChild!.clientHeight;
    if (film.lenis) film.lenis.scrollTo(y, { immediate: true, force: true });
    else scrollTo(0, y);
  };
  const glide = (el: HTMLElement, down = 0) => {
    const y = el.getBoundingClientRect().top + scrollY + down;
    if (film.lenis) film.lenis.scrollTo(y, { duration: 1 });
    else scrollTo(0, y);
  };
  const goto = (i: number) => glide(wall.current!, i * wall.current!.firstElementChild!.clientHeight);
  return (
    <div className="shop" id="shop">
      <header className="shop-top" ref={top}>
        <svg className="shop-rays" viewBox="-800 -450 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          {Array.from({ length: 20 }, (_, i) => <path key={i} d="M0 0 1300 -100V100Z" fill="#ffb800" transform={`rotate(${i * 18})`} />)}
        </svg>
        <h2 tabIndex={-1} aria-label="Treat your feet">
          {['TREAT', 'YOUR', 'FEET'].map((word, n) => (
            <span key={word} aria-hidden="true">
              {[...word].map((c, i) => <i key={i} style={{ '--d': `${0.12 + n * 0.14 + i * 0.045}s` } as React.CSSProperties}>{c}</i>)}
            </span>
          ))}
        </h2>
        <div className="mood">
          <p className="hand">They have carried you everywhere. Say thank you.</p>
          <button className="button dark" onClick={() => glide(document.getElementById('today')!)}>Which pair am I?</button>
          <Sticker model="snap" way={ways.snap} />
        </div>
        <ul className="shelf" tabIndex={0} aria-label="All eight shoes">
          {MODELS.map((m, i) => (
            <li key={m.id} style={{ '--d': `${0.4 + i * 0.09}s` } as React.CSSProperties}>
              <button onClick={() => goto(i)}>
                <Sticker model={m.id} way={ways[m.id]} />
                <b>{m.code}</b>
                <span>{rupees(m.price)}</span>
              </button>
            </li>
          ))}
        </ul>
      </header>
      <Mood flat={flat} take={goto} />
      <div className="ribbon" aria-hidden="true">
        <p>{'EIGHT SHOES / TWO FEET / NO EXCUSES / '.repeat(8)}</p>
      </div>
      <div className="wall" ref={wall}>
        {MODELS.map((m, i) => (
          <Poster key={m.id} m={m} i={i} flat={flat} onFocus={surface(i)} live={now === i || now === i - 1} see={(x) => (set({ model: x.id }), see())} />
        ))}
      </div>
      <Rail label="Posters" now={now >= MODELS.length ? -1 : now} go={goto} items={MODELS.map((m) => ({ id: m.id, name: m.code }))} />
      <footer className="end-2d">
        <h2>Your old pair knows.</h2>
        <div className="end-row">
          <button className="button dark" onClick={() => goto(0)}>Pick a pair</button>
          <button className="button" onClick={back}>{flat ? 'Back to the start' : 'Back into 3D'}</button>
        </div>
        <p className="small">
          OFFSTEP is a made-up brand and this is a demo. Nothing here can be bought and no card is ever asked for. Every shoe is made in code: the 3D ones, and the flat ones printed from them.{' '}
          <a href="https://github.com/Shiv-007i/Shoe">See how</a>
        </p>
      </footer>
    </div>
  );
}
