import { useEffect, useState } from 'react';
import { Rail } from './Rail';
import { Scene } from './Scenes';
import { film } from './clock';
import { MODELS, ModelId, modelOf, wayOf } from './models';
import { Sticker } from './shop/Sticker';
import { Ways } from './shop/Ways';
import { rupees } from './shop/money';
import { CHAPTER, CUT, LINEUP, at, chapterAt } from './stage/story';
import { set, setWay, useStore } from './store';

interface Props {
  flat: boolean;
  toFilm: (id: string, t: number) => void;
  toShop: (shoe?: ModelId) => void;
}

/** The two ways out of any shoe's scene: get it, or try it on. */
export function Sell({ id, toFilm, toShop }: { id: ModelId } & Omit<Props, 'flat'>) {
  const m = modelOf(id);
  return (
    <div className="buttons">
      <button className="button hot" onClick={() => toShop(id)} aria-label={`Get ${m.code} for ${rupees(m.price)}`}>Get them, {rupees(m.price)}</button>
      <button className="button" onClick={() => (set({ model: id }), toFilm('buy', at.buyHold + 0.25))} aria-label={`Try on ${m.code}`}>Try them on</button>
    </div>
  );
}

/** One chapter per shoe. The stage performs; this is the card that asks for the sale. */
export function Lineup({ flat, toFilm, toShop }: Props) {
  const { ways } = useStore();
  return LINEUP.map((id, i) => {
    const m = modelOf(id);
    const w = wayOf(id, ways[id]);
    const from = chapterAt(i);
    return (
      <Scene key={id} id={`show-${id}`} from={from} to={from + CHAPTER} on={from + CUT - 0.18} off={from + CHAPTER + 0.12} flat={flat} world={flat ? w.world : undefined} className={i % 2 ? 'cast right' : 'cast'}>
        {flat && <Sticker model={id} way={ways[id]} className="solo" />}
        <div className="hype">
          <p className="hand">{m.shout}</p>
          <h2 tabIndex={-1}>{m.pitch}</h2>
          <p>{m.line}</p>
          <div className="row">
            <Ways name={`show-${id}`} model={id} way={ways[id]} onPick={(way) => setWay(id, way)} />
            <p aria-live="polite"><b>{w.name}</b><br />{w.look}</p>
          </div>
          <Sell id={id} toFilm={toFilm} toShop={toShop} />
        </div>
      </Scene>
    );
  });
}

/** Where each shoe performs in the film. SHIFT-01 opens the show. */
const STOPS = [{ id: 'shift' as ModelId, scene: 'real', t: at.real + 0.1 }, ...LINEUP.map((id, i) => ({ id, scene: `show-${id}`, t: chapterAt(i) + CUT + 0.12 }))];
export function CastRail({ toFilm }: Pick<Props, 'toFilm'>) {
  const [now, setNow] = useState(-1);
  useEffect(() => {
    const f = (t: number) => {
      if (t < at.real - 0.4 || t > at.buy + 0.2) return setNow(-1);
      setNow(t < at.line ? 0 : 1 + Math.min(LINEUP.length - 1, Math.floor((t - at.line - 0.3) / CHAPTER)));
    };
    film.listeners.add(f);
    return () => void film.listeners.delete(f);
  }, []);
  return <Rail label="Shoes" now={now} go={(i) => toFilm(STOPS[i].scene, STOPS[i].t)} items={MODELS.map((m) => ({ id: m.id, name: m.code }))} />;
}
