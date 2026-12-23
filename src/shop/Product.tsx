import { useState } from 'react';
import { PRICE, SIZES, WAYS, addToBag, set, useStore } from '../store';
import { Ways } from './Ways';
import { rupees } from './money';

export function Product() {
  const { way, size } = useStore();
  const [ask, setAsk] = useState(false);
  const w = WAYS.find((x) => x.id === way)!;
  const go = (then: (size: number) => void) => () => {
    if (size === null) {
      setAsk(true);
      document.querySelector<HTMLInputElement>('.sizes input')?.focus();
    } else then(size);
  };
  return (
    <div className="product">
      <h2 tabIndex={-1}>SHIFT-01</h2>
      <p className="price">
        {rupees(PRICE)} <span>{w.name}, {w.look.toLowerCase()}</span>
      </p>
      <Ways name="buy-way" />
      <fieldset className="sizes" aria-describedby={ask && size === null ? 'size-ask' : undefined}>
        <legend>
          Size <small>UK</small>
        </legend>
        {SIZES.map((s) => (
          <label key={s}>
            <input type="radio" name="size" checked={size === s} onChange={() => set({ size: s })} />
            <span>{s}</span>
          </label>
        ))}
      </fieldset>
      <div className="size-help">
        <button className="text-button" onClick={() => set({ panel: 'sizes' })}>Which size am I?</button>
        <p id="size-ask" className="ask" role="alert">{ask && size === null ? 'Pick a size first.' : ''}</p>
      </div>
      <div className="buttons">
        <button className="button" onClick={go((s) => addToBag(way, s))}>Add to bag</button>
        <button className="button hot" onClick={go((s) => set({ order: [{ way, size: s, qty: 1 }], panel: 'checkout' }))}>Buy now</button>
      </div>
      <p className="small">A demo shop. You won’t be charged, and it never asks for a card.</p>
    </div>
  );
}
