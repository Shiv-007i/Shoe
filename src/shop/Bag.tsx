import { modelOf, wayOf } from '../models';
import { MAX_QTY, keyOf, nameOf, set, setQty, total, useStore } from '../store';
import { Panel } from './Panel';
import { Sticker } from './Sticker';
import { rupees } from './money';

export function Bag({ toShop }: { toShop: () => void }) {
  const { bag, panel } = useStore();
  return (
    <Panel open={panel === 'bag'} label="Bag" className="drawer">
      <h2>Your bag</h2>
      {bag.length === 0 ? (
        <div className="empty">
          <p className="hand big">nothing in here yet</p>
          <button className="button" onClick={() => (set({ panel: null }), toShop())}>Go to the shop</button>
        </div>
      ) : (
        <>
          <ul className="lines">
            {bag.map((l) => {
              const w = wayOf(l.model, l.way);
              return (
                <li key={keyOf(l)}>
                  <div className="thumb" style={{ background: w.world }}>
                    <Sticker model={l.model} way={l.way} />
                  </div>
                  <div>
                    <h3>{modelOf(l.model).code}</h3>
                    <p>{w.name}, UK {l.size}</p>
                    <div className="qty">
                      <button onClick={() => setQty(l, l.qty - 1)} aria-label={l.qty === 1 ? `Remove ${nameOf(l)}` : `One less ${nameOf(l)}`}>−</button>
                      <span aria-live="polite">{l.qty}</span>
                      <button onClick={() => setQty(l, l.qty + 1)} disabled={l.qty >= MAX_QTY} aria-label={`One more ${nameOf(l)}`}>+</button>
                      <button className="text-button" onClick={() => setQty(l, 0)} aria-label={`Remove ${nameOf(l)} from the bag`}>Remove</button>
                    </div>
                  </div>
                  <b>{rupees(total([l]))}</b>
                </li>
              );
            })}
          </ul>
          <p className="sum"><span>Total</span><b>{rupees(total(bag))}</b></p>
          <button className="button hot wide" onClick={() => set({ order: bag, panel: 'checkout' })}>Check out</button>
        </>
      )}
    </Panel>
  );
}
