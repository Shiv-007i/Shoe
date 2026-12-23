import { useRef, useState } from 'react';
import type { ColorwayId, ModelId } from '../models';
import { SIZES, addToBag, set, useStore } from '../store';

/** Size, Add to bag and Buy now. The same controls wherever a shoe is sold. */
export function Buy({ id, model, way }: { id: string; model: ModelId; way: ColorwayId }) {
  const { size } = useStore();
  const [ask, setAsk] = useState(false);
  const box = useRef<HTMLFieldSetElement>(null);
  const go = (then: (size: number) => void) => () => {
    if (size === null) {
      setAsk(true);
      box.current?.querySelector('input')?.focus();
    } else then(size);
  };
  const missing = ask && size === null;
  return (
    <>
      <fieldset className="sizes" ref={box} aria-describedby={missing ? `${id}-ask` : undefined}>
        <legend>
          Size <small>UK</small>
        </legend>
        {SIZES.map((s) => (
          <label key={s}>
            <input type="radio" name={`${id}-size`} checked={size === s} onChange={() => set({ size: s })} />
            <span>{s}</span>
          </label>
        ))}
      </fieldset>
      <div className="size-help">
        <button className="text-button" onClick={() => set({ panel: 'sizes' })}>Which size am I?</button>
        <p id={`${id}-ask`} className="ask" role="alert">{missing ? 'Pick a size first.' : ''}</p>
      </div>
      <div className="buttons">
        <button className="button" onClick={go((s) => addToBag(model, way, s))}>Add to bag</button>
        <button className="button hot" onClick={go((s) => set({ order: [{ model, way, size: s, qty: 1 }], panel: 'checkout' }))}>Buy now</button>
      </div>
    </>
  );
}
