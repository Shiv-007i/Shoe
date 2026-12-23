import { Component, ReactNode, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { Mark, Wordmark } from './Mark';
import { Scenes } from './Scenes';
import { film } from './clock';
import { Bag } from './shop/Bag';
import { Checkout } from './shop/Checkout';
import { SizeGuide } from './shop/SizeGuide';
import { at } from './stage/story';
import { count, set, useStore } from './store';

const Film = lazy(() => import('./Film'));

const canFilm = () => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
};

/** If the 3D ever fails, the page carries on as a printed version of itself. */
class Safety extends Component<{ onFail: () => void; children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError = () => ({ failed: true });
  componentDidCatch(e: unknown) {
    console.warn('3D is unavailable, showing the printed version.', e);
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function App() {
  const [flat, setFlat] = useState(() => !canFilm());
  const [ready, setReady] = useState(flat);
  const { bag, panel } = useStore();
  const wipe = useRef<HTMLDivElement>(null);
  const busy = useRef(false);

  useEffect(() => {
    const m = matchMedia('(prefers-reduced-motion: reduce)');
    const f = () => setFlat(!canFilm());
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('flat', flat);
    if (flat) setReady(true);
  }, [flat]);
  // The menu turns to paper while the world behind it is dark.
  useEffect(() => {
    const f = (t: number) => document.documentElement.classList.toggle('night', t > at.close + 0.95 && t < at.sole + 0.4);
    film.listeners.add(f);
    return () => void film.listeners.delete(f);
  }, []);
  // The page behind an open panel stays put.
  useEffect(() => {
    if (panel) film.lenis?.stop();
    else film.lenis?.start();
  }, [panel]);

  /** Menu links cut straight to a scene behind one slash of paint. They never fast-forward the story. */
  const jump = useCallback(
    async (id: string, t: number) => {
      const target = document.getElementById(id)!;
      const land = () => {
        if (flat) target.scrollIntoView();
        else film.to(t);
        target.querySelector<HTMLElement>('h1, h2')?.focus({ preventScroll: true });
      };
      if (flat || !wipe.current) return land();
      if (busy.current) return;
      busy.current = true;
      const el = wipe.current;
      const move = (from: string, to: string, easing: string) =>
        el.animate({ transform: [`translateX(${from}) skewX(-20deg)`, `translateX(${to}) skewX(-20deg)`] }, { duration: 380, easing, fill: 'forwards' }).finished;
      await move('130%', '0%', 'cubic-bezier(.6,0,.3,1)');
      land();
      await new Promise((r) => setTimeout(r, 90));
      await move('0%', '-130%', 'cubic-bezier(.6,0,.3,1)');
      busy.current = false;
    },
    [flat],
  );

  const n = count(bag);
  return (
    <>
      <a className="skip" href="#buy" onClick={(e) => (e.preventDefault(), jump('buy', at.buyHold + 0.25))}>
        Skip to buying the shoe
      </a>
      <header className="top">
        <button className="logo" onClick={() => jump('draw', 0)} aria-label="OFFSTEP, back to the start">
          <Mark />
          <Wordmark />
        </button>
        <nav aria-label="Main">
          <button className="nav-far" onClick={() => jump('apart', at.apartHold + 0.3)}>The parts</button>
          <button className="nav-far" onClick={() => jump('colors', at.colorsHold + 0.2)}>Colorways</button>
          <button onClick={() => jump('buy', at.buyHold + 0.25)}>Buy</button>
          <button className="bag-button" onClick={() => set({ panel: 'bag' })} aria-label={`Bag, ${n} ${n === 1 ? 'pair' : 'pairs'}`}>
            Bag <b key={n}>{n}</b>
          </button>
        </nav>
      </header>
      {!flat && (
        <Safety onFail={() => setFlat(true)}>
          <Suspense fallback={null}>
            <Film onReady={() => setReady(true)} onFail={() => setFlat(true)} />
          </Suspense>
        </Safety>
      )}
      <Scenes flat={flat} jump={jump} />
      {!flat && <div className="wipe" ref={wipe} aria-hidden="true" />}
      <div className={`loader ${ready ? 'gone' : ''}`} aria-hidden={ready} role="status">
        <p>Sharpening the pencil</p>
        <i />
      </div>
      <Bag />
      <SizeGuide />
      <Checkout />
    </>
  );
}
