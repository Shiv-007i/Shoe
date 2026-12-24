import { Component, ReactNode, Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { burst, drain } from './Bubble';
import { Intro } from './Intro';
import { CastRail } from './Lineup';
import { Mark, Wordmark } from './Mark';
import { Scenes } from './Scenes';
import { Tapes } from './Tapes';
import { film } from './clock';
import { MODELS, ModelId } from './models';
import { Page, href, read } from './route';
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
/** Posters are pasted over each other as you scroll, so their place is counted, not measured. */
const posterY = (shoe: ModelId) => {
  const wall = document.querySelector<HTMLElement>('.wall')!;
  return wall.offsetTop + MODELS.findIndex((m) => m.id === shoe) * (wall.firstElementChild as HTMLElement).offsetHeight;
};
/** Whether the address already says so. During a transition it is ahead of what is on screen. */
const here = (p: Page) => read().name === p.name && (!p.shoe || read().shoe === p.shoe);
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
  const [page, setPage] = useState(read);
  const [opened, setOpened] = useState(false);
  if (!opened && film.away !== (page.name === 'shop')) film.away = page.name === 'shop';
  const { bag, panel } = useStore();
  const wipe = useRef<HTMLDivElement>(null);
  const shopButton = useRef<HTMLButtonElement>(null);
  const busy = useRef(false);
  /** Explore has asked the browser to go back, and it has not happened yet. */
  const leaving = useRef(false);
  /** How far down the film the visitor was when they left it. */
  const left = useRef({ y: 0, t: 0 });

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
  const inShop = page.name === 'shop';
  useEffect(() => void document.documentElement.classList.toggle('ready', ready), [ready]);
  useEffect(() => {
    document.title = inShop ? 'The OFFSTEP shop: treat your feet' : 'OFFSTEP: Move different';
    document.documentElement.classList.toggle('in-shop-page', inShop);
  }, [inShop]);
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

  /** Swaps the page behind the paint, and puts each page back where it was left. */
  const show = (p: Page) => {
    if (!film.away) left.current = { y: scrollY, t: film.t };
    film.away = p.name === 'shop';
    flushSync(() => setPage(p));
    film.lenis?.resize();
    // The window may have changed size since, so the film is found again by its time.
    let y = p.name === 'shop' ? 0 : flat ? left.current.y : film.y(left.current.t);
    if (p.shoe) y = posterY(p.shoe);
    if (film.lenis) film.lenis.scrollTo(y, { immediate: true, force: true });
    scrollTo(0, y);
  };
  /** The bubble plays both ways, whether a button, the Back key or a link started it. */
  const travel = (p: Page, land?: () => void) =>
    only(async () => {
      const go = () => {
        show(p);
        land?.();
        const el = document.getElementById(p.name === 'shop' ? (p.shoe ? `shop-${p.shoe}` : 'shop') : 'draw');
        if (p.name === 'shop' && el) focus(el);
      };
      if (flat || (p.name === 'shop') === film.away) return go();
      if (p.name === 'shop')
        return burst(shopButton.current!, () => {
          go();
          requestAnimationFrame(() => document.querySelector('.shop-top')?.classList.add('built'));
        });
      const shop = document.getElementById('shop')!;
      const poster = [...shop.querySelectorAll<HTMLElement>('.poster')].filter((e) => e.getBoundingClientRect().top < innerHeight * 0.4).at(-1);
      const color = poster && shop.querySelector('.end-2d')!.getBoundingClientRect().top > innerHeight * 0.5 ? getComputedStyle(poster).backgroundColor : SHOP;
      shop.classList.add('fold');
      await new Promise((f) => setTimeout(f, 300));
      await drain(shopButton.current!, color, go);
    });
  const moves = useRef(travel);
  moves.current = travel;
  useEffect(() => {
    history.scrollRestoration = 'manual';
    // A link can open the shop straight on one shoe.
    if (page.shoe) scrollTo(0, posterY(page.shoe));
    const f = () => {
      leaving.current = false;
      set({ panel: null });
      void moves.current(read());
    };
    addEventListener('popstate', f);
    return () => removeEventListener('popstate', f);
  }, []);

  const toShop = useCallback((shoe?: ModelId) => {
    const p: Page = { name: 'shop', shoe };
    if (film.away && !shoe && here(p)) return void (film.lenis ? film.lenis.scrollTo(0, { duration: 0.9 }) : scrollTo(0, 0));
    // A second click while the bubble is still growing.
    if (here(p)) return;
    history.pushState({ inside: true }, '', href(p));
    void moves.current(p);
  }, []);
  const toFilm = useCallback(
    (id: string, t: number) => {
      const land = () => {
        const target = document.getElementById(id)!;
        if (flat) target.scrollIntoView();
        else film.to(t);
        focus(target);
      };
      if (!here({ name: 'film' })) {
        history.pushState({ inside: true }, '', href({ name: 'film' }));
        return void moves.current({ name: 'film' }, land);
      }
      if (flat) return land();
      void only(async () => {
        const el = wipe.current!;
        const move = (from: string, to: string) =>
          el.animate({ transform: [`translateX(${from}) skewX(-20deg)`, `translateX(${to}) skewX(-20deg)`] }, { duration: 380, easing: 'cubic-bezier(.6,0,.3,1)', fill: 'forwards' }).finished;
        await move('130%', '0%');
        // This jump may have taken the place of the one that was going to close the shop.
        if (film.away) show({ name: 'film' });
        land();
        await new Promise((f) => setTimeout(f, 90));
        await move('0%', '-130%');
      });
    },
    [flat],
  );
  /** Back to the film where it was left: the same thing the browser's Back button does. */
  const explore = () => {
    // A second click on the way out would go back twice, or restart the story.
    if (leaving.current || (busy.current && here({ name: 'film' }))) return;
    if (here({ name: 'film' })) return toFilm('draw', 0);
    if (history.state?.inside) {
      leaving.current = true;
      return history.back();
    }
    history.pushState({ inside: true }, '', href({ name: 'film' }));
    void moves.current({ name: 'film' });
  };

  const n = count(bag);
  return (
    <>
      <a className="skip" href="#/shop" onClick={(e) => (e.preventDefault(), toShop())}>
        Skip to the shop
      </a>
      <header className={`top ${inShop ? 'in-shop' : ''}`}>
        <button className="logo" onClick={() => toFilm('draw', 0)} aria-label="OFFSTEP, back to the start">
          <Mark />
          <Wordmark />
        </button>
        <nav aria-label="Main">
          <button aria-current={!inShop} onClick={explore}>
            Explore
          </button>
          <button className="nav-far" onClick={() => toFilm('buy', at.buyHold + 0.25)}>Try one on</button>
          <button className="to-shop" ref={shopButton} aria-current={inShop} onClick={() => toShop()}>
            <i aria-hidden="true" /> Shop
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
                if (steady || opened) film.stage?.open();
              }}
              onFail={() => setFlat(true)}
            />
          </Suspense>
        </Safety>
      )}
      <Scenes flat={flat} toFilm={toFilm} toShop={toShop} />
      {inShop && <Shop flat={flat} see={() => toFilm('buy', at.buyHold + 0.25)} />}
      {!flat && !inShop && <CastRail toFilm={toFilm} />}
      {!flat && <Tapes />}
      {!flat && <div className="wipe" ref={wipe} aria-hidden="true" />}
      {!flat && !steady && !inShop && !opened && (
        <Intro
          ready={ready}
          onDone={() => film.stage?.open()}
          onGone={() => setOpened(true)}
        />
      )}
      {(flat || steady) && <div className={`loader ${ready ? 'gone' : ''}`} aria-hidden={ready} role="status">Loading</div>}
      <Bag toShop={toShop} />
      <SizeGuide />
      <Checkout />
    </>
  );
}
