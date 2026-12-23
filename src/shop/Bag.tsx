import { MAX_QTY, set, setQty, total, useStore, wayName } from '../store';
import { Panel } from './Panel';
import { rupees } from './money';

export function Bag() {
  const { bag, panel } = useStore();
  return (
    <Panel open={panel === 'bag'} label="Bag" className="drawer">
      <h2>Your bag</h2>
      {bag.length === 0 ? (
        <div className="empty">
          <p className="hand big">nothing in here yet</p>
          <button className="button" onClick={() => set({ panel: null })}>Back to the shoe</button>
        </div>
      ) : (
        <>
          <ul className="lines">
            {bag.map((l) => {
              const name = `${wayName(l.way)}, UK ${l.size}`;
              return (
                <li key={l.way + l.size}>
                  <img src={`./stills/thumb-${l.way}.webp`} alt="" width="120" height="90" />
                  <div>
                    <h3>SHIFT-01</h3>
                    <p>{name}</p>
                    <div className="qty">
                      <button onClick={() => setQty(l, l.qty - 1)} aria-label={l.qty === 1 ? `Remove ${name}` : `One less ${name}`}>−</button>
                      <span aria-live="polite">{l.qty}</span>
                      <button onClick={() => setQty(l, l.qty + 1)} disabled={l.qty >= MAX_QTY} aria-label={`One more ${name}`}>+</button>
                      <button className="text-button" onClick={() => setQty(l, 0)} aria-label={`Remove ${name} from the bag`}>Remove</button>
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
