import { Component, ReactNode, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { burst, drain } from './Bubble';
import { Intro } from './Intro';
import { Mark, Wordmark } from './Mark';
import { Scenes } from './Scenes';
import { Tapes } from './Tapes';
import { film } from './clock';
import { Bag } from './shop/Bag';
import { Checkout } from './shop/Checkout';
import { Shop } from './shop/Shop';
import { SizeGuide } from './shop/SizeGuide';
import { SHOP, at } from './stage/story';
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
/** `?steady` holds every idle movement still and skips the opening. The tests use it. */
const steady = new URLSearchParams(location.search).has('steady');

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
  const [inShop, setInShop] = useState(false);
  const { bag, panel } = useStore();
  const wipe = useRef<HTMLDivElement>(null);
  const shopButton = useRef<HTMLButtonElement>(null);
  const busy = useRef(false);
  /** Where the visitor left the film, so Explore picks up from there. */
  const left = useRef(0);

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
  useEffect(() => {
    const f = () => {
      const shop = document.getElementById('shop')!.getBoundingClientRect().top < innerHeight * 0.5;
      setInShop(shop);
      if (!shop && !busy.current) left.current = Math.min(at.end, scrollY / film.screen());
    };
    f();
    addEventListener('scroll', f, { passive: true });
    return () => removeEventListener('scroll', f);
  }, []);
  // The page behind an open panel stays put.
  useEffect(() => {
    if (panel) film.lenis?.stop();
    else film.lenis?.start();
  }, [panel]);

  /** One transition at a time. A click made during one is remembered and follows it. */
  const queued = useRef<(() => Promise<unknown>) | null>(null);
  const only = async (job: () => Promise<unknown>) => {
    if (busy.current) return void (queued.current = job);
    busy.current = true;
    await job().finally(() => (busy.current = false));
    const next = queued.current;
    queued.current = null;
    if (next) await only(next);
  };
  const focus = (el: HTMLElement) => el.querySelector<HTMLElement>('h1, h2, h3')?.focus({ preventScroll: true });

  const toShop = useCallback(
    () =>
      only(async () => {
        const shop = document.getElementById('shop')!;
        const top = shop.querySelector('.shop-top')!;
        const land = () => {
          const y = shop.getBoundingClientRect().top + scrollY;
          if (film.lenis) film.lenis.scrollTo(y, { immediate: true, force: true });
          else scrollTo(0, y);
          focus(shop);
        };
        if (flat) return land();
        // Already there: just walk back to the entrance.
        if (shop.getBoundingClientRect().top <= 0) return film.lenis?.scrollTo(shop.getBoundingClientRect().top + scrollY, { duration: 0.9 });
        top.classList.remove('built');
        await burst(shopButton.current!, () => {
          land();
          // Now the shop prints itself, one ink at a time.
          requestAnimationFrame(() => top.classList.add('built'));
        });
      }),
    [flat],
  );

  /** Menu links cut straight to a scene. They never fast-forward the story. */
  const toFilm = useCallback(
    (id: string, t: number) =>
      only(async () => {
        const target = document.getElementById(id)!;
        const land = () => {
          if (flat) target.scrollIntoView();
          else film.to(t);
          focus(target);
        };
        if (flat) return land();
        const shop = document.getElementById('shop')!;
        if (shop.getBoundingClientRect().top < innerHeight * 0.5) {
          // The shop folds itself up, then its colour drains back into the button.
          const poster = [...shop.querySelectorAll<HTMLElement>('.poster')].filter((p) => p.getBoundingClientRect().top < innerHeight * 0.4).at(-1);
          const color = poster && shop.querySelector('.end-2d')!.getBoundingClientRect().top > innerHeight * 0.5 ? getComputedStyle(poster).backgroundColor : SHOP;
          shop.classList.add('fold');
          await new Promise((r) => setTimeout(r, 300));
          await drain(shopButton.current!, color, () => {
            land();
            shop.classList.remove('fold');
          });
          return;
        }
        const el = wipe.current!;
        const move = (from: string, to: string) =>
          el.animate({ transform: [`translateX(${from}) skewX(-20deg)`, `translateX(${to}) skewX(-20deg)`] }, { duration: 380, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'forwards' }).finished;
        await move('130%', '0%');
        land();
        await new Promise((r) => setTimeout(r, 90));
        await move('0%', '-130%');
      }),
    [flat],
  );

  const n = count(bag);
  return (
    <>
      <a className="skip" href="#shop" onClick={(e) => (e.preventDefault(), toShop())}>
        Skip to the shop
      </a>
      <header className={`top ${inShop ? 'in-shop' : ''}`}>
        <button className="logo" onClick={() => toFilm('draw', 0)} aria-label="OFFSTEP, back to the start">
          <Mark />
          <Wordmark />
        </button>
        <nav aria-label="Main">
          <button aria-current={!inShop} onClick={() => toFilm('draw', inShop ? left.current : 0)}>
            Explore <sup aria-hidden="true">3D</sup>
          </button>
          <button className="nav-far" onClick={() => toFilm('colors', at.colorsHold + 0.2)}>Try one on</button>
          <button className="to-shop" ref={shopButton} aria-current={inShop} onClick={toShop}>
            <i aria-hidden="true" /> Shop <sup aria-hidden="true">2D</sup>
          </button>
          <button className="bag-button" onClick={() => set({ panel: 'bag' })} aria-label={`Bag, ${n} ${n === 1 ? 'pair' : 'pairs'}`}>
            Bag <b key={n}>{n}</b>
          </button>
        </nav>
      </header>
      {!flat && (
        <Safety onFail={() => setFlat(true)}>
          <Suspense fallback={null}>
            <Film
              steady={steady}
              onReady={() => {
                setReady(true);
                if (steady) film.stage?.open();
              }}
              onFail={() => setFlat(true)}
            />
          </Suspense>
        </Safety>
      )}
      <Scenes flat={flat} toFilm={toFilm} toShop={toShop} />
      <Shop flat={flat} see={() => toFilm('buy', at.buyHold + 0.25)} back={() => toFilm('draw', 0)} />
      {!flat && <Tapes />}
      {!flat && <div className="wipe" ref={wipe} aria-hidden="true" />}
      {!flat && !steady && <Intro ready={ready} onDone={() => film.stage?.open()} />}
      {(flat || steady) && <div className={`loader ${ready ? 'gone' : ''}`} aria-hidden={ready} role="status">Loading</div>}
      <Bag toShop={toShop} />
      <SizeGuide />
      <Checkout />
    </>
  );
}
