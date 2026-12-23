import { modelOf, wayOf } from '../models';
import { set, useStore } from '../store';
import { Buy } from './Buy';
import { Models } from './Models';
import { Ways } from './Ways';
import { rupees } from './money';

export function Product() {
  const { model, way } = useStore();
  const m = modelOf(model);
  const w = wayOf(model, way);
  return (
    <div className="product">
      <Models name="buy-model" />
      <h2 tabIndex={-1}>{m.code}</h2>
      <p className="price">
        {rupees(m.price)} <span>{w.name}, {w.look.toLowerCase()}</span>
      </p>
      <Ways name="buy-way" model={model} way={way} onPick={(id) => set({ way: id })} />
      <Buy id="buy" model={model} way={way} />
      <p className="small">A demo shop. You won’t be charged, and it never asks for a card.</p>
    </div>
  );
}
